import {existsSync} from 'node:fs';
import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';

/**
 * `setup` command: register the server into detected MCP clients automatically.
 *
 * Safety rules:
 * - writes ONLY the four well-known client config files listed below
 * - every modification creates a `<file>.bak-wdkmcp` backup first
 * - never deletes or rewrites other servers' entries
 * - never prints file contents (config files may hold unrelated data)
 * - makes no network calls
 */

export interface SetupOptions {
  /** Overrides for tests. */
  home?: string;
  appData?: string;
  platform?: NodeJS.Platform;
  dryRun?: boolean;
  force?: boolean;
  log?: (line: string) => void;
}

export interface SetupTarget {
  id: 'claude-desktop' | 'claude-code' | 'codex' | 'opencode';
  label: string;
  file: string;
  status: 'registered' | 'updated' | 'already' | 'skipped-exists' | 'not-detected' | 'error';
  message?: string;
}

export interface SetupReport {
  targets: SetupTarget[];
  /** The generic JSON block for clients we cannot configure automatically. */
  manualJson: string;
}

const SERVER_KEY = 'westlake-drawer';
const NPM_PACKAGE = 'westlake-drawer-mcp';

export const MANUAL_JSON = JSON.stringify(
  {
    mcpServers: {
      [SERVER_KEY]: {command: 'npx', args: ['-y', NPM_PACKAGE]},
    },
  },
  null,
  2,
);

function commandFor(platform: NodeJS.Platform): {command: string; args: string[]} {
  if (platform === 'win32') {
    return {command: 'cmd', args: ['/c', 'npx', '-y', NPM_PACKAGE]};
  }
  return {command: 'npx', args: ['-y', NPM_PACKAGE]};
}

function serverEntry(platform: NodeJS.Platform) {
  const {command, args} = commandFor(platform);
  return {type: 'stdio', command, args};
}

function opencodeEntry(platform: NodeJS.Platform) {
  const {command, args} = commandFor(platform);
  return {type: 'local', command, args, enabled: true};
}

function tomlEntry(platform: NodeJS.Platform): string {
  const {command, args} = commandFor(platform);
  return [
    `[mcp_servers.${SERVER_KEY}]`,
    `command = "${command}"`,
    `args = [${args.map((a) => JSON.stringify(a)).join(', ')}]`,
    '',
  ].join('\n');
}

function resolveTargets(options: SetupOptions): Array<{id: SetupTarget['id']; label: string; file: string; hintDir: string}> {
  const platform = options.platform ?? process.platform;
  const home = options.home ?? os.homedir();
  const appData = options.appData ?? process.env['APPDATA'] ?? path.join(home, 'AppData', 'Roaming');

  const claudeDesktop =
    platform === 'win32'
      ? path.join(appData, 'Claude', 'claude_desktop_config.json')
      : platform === 'darwin'
        ? path.join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json')
        : path.join(home, '.config', 'Claude', 'claude_desktop_config.json');

  return [
    // hintDir: evidence that the client is installed, even when the config
    // file does not exist yet (fresh installs).
    {id: 'claude-desktop', label: 'Claude Desktop', file: claudeDesktop, hintDir: path.dirname(claudeDesktop)},
    {id: 'claude-code', label: 'Claude Code', file: path.join(home, '.claude.json'), hintDir: path.join(home, '.claude')},
    {id: 'codex', label: 'Codex CLI', file: path.join(home, '.codex', 'config.toml'), hintDir: path.join(home, '.codex')},
    {id: 'opencode', label: 'OpenCode', file: path.join(home, '.config', 'opencode', 'opencode.json'), hintDir: path.join(home, '.config', 'opencode')},
  ];
}

function backup(file: string, log: (line: string) => void, dryRun?: boolean): void {
  const backupPath = `${file}.bak-wdkmcp`;
  if (dryRun) {
    log(`    would back up to ${backupPath}`);
    return;
  }
  copyFileSync(file, backupPath);
  log(`    backup: ${backupPath}`);
}

function writeJson(
  target: SetupTarget,
  containerKey: 'mcpServers' | 'mcp',
  entry: unknown,
  options: SetupOptions,
  log: (line: string) => void,
): void {
  const {force, dryRun} = options;
  const file = target.file;
  let parsed: Record<string, unknown> = {};
  if (existsSync(file)) {
    const raw = readFileSync(file, 'utf8').trim();
    if (raw !== '') {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    }
  }
  const container = (parsed[containerKey] ?? {}) as Record<string, unknown>;
  if (container[SERVER_KEY] !== undefined) {
    if (JSON.stringify(container[SERVER_KEY]) === JSON.stringify(entry)) {
      target.status = 'already';
      target.message = 'already registered, nothing to do';
      return;
    }
    if (!force) {
      target.status = 'skipped-exists';
      target.message = 'an entry exists with different settings; rerun with --force to overwrite';
      return;
    }
  }
  const hadKey = container[SERVER_KEY] !== undefined;
  container[SERVER_KEY] = entry;
  parsed[containerKey] = container;

  if (dryRun) {
    target.status = hadKey && force ? 'updated' : 'registered';
    target.message = 'dry run: no files were written';
    log(`    would write ${file}`);
    if (existsSync(file)) backup(file, log, true);
    return;
  }

  if (existsSync(file)) backup(file, log);
  mkdirSync(path.dirname(file), {recursive: true});
  writeFileSync(file, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
  target.status = hadKey && force ? 'updated' : 'registered';
  target.message = `registered into ${file}`;
}

function writeToml(target: SetupTarget, options: SetupOptions, log: (line: string) => void): void {
  const {force, dryRun} = options;
  const file = target.file;
  const sectionHeader = `[mcp_servers.${SERVER_KEY}]`;
  let content = '';
  if (existsSync(file)) {
    content = readFileSync(file, 'utf8');
  }
  if (content.includes(sectionHeader)) {
    if (!force) {
      target.status = 'skipped-exists';
      target.message = 'an entry exists; rerun with --force to overwrite';
      return;
    }
    // Remove the existing section (header up to the next section header or EOF).
    const pattern = new RegExp(`${sectionHeader.replace(/[.[\]]/g, '\\$&')}[\\s\\S]*?(?=\\n\\[|$)`);
    content = content.replace(pattern, '');
  }

  if (dryRun) {
    target.status = 'registered';
    target.message = 'dry run: no files were written';
    log(`    would write ${file}`);
    if (existsSync(file)) backup(file, log, true);
    return;
  }

  if (existsSync(file)) backup(file, log);
  mkdirSync(path.dirname(file), {recursive: true});
  const separator = content.endsWith('\n') || content === '' ? '' : '\n';
  writeFileSync(file, content + separator + tomlEntry(options.platform ?? process.platform), 'utf8');
  target.status = 'registered';
  target.message = `registered into ${file}`;
}

export function runSetup(options: SetupOptions = {}): SetupReport {
  const platform = options.platform ?? process.platform;
  const log = options.log ?? (() => {});
  const targets: SetupTarget[] = [];

  for (const resolved of resolveTargets(options)) {
    const target: SetupTarget = {...resolved, status: 'not-detected'};
    const fileExists = existsSync(resolved.file);
    const clientDirExists = existsSync(resolved.hintDir);
    log(`\n[${resolved.label}] ${resolved.file}`);
    if (!fileExists && !clientDirExists) {
      target.status = 'not-detected';
      target.message = 'client not detected (no config or app directory)';
      targets.push(target);
      continue;
    }

    try {
      switch (target.id) {
        case 'claude-desktop':
          writeJson(target, 'mcpServers', serverEntry(platform), options, log);
          break;
        case 'claude-code':
          writeJson(target, 'mcpServers', serverEntry(platform), options, log);
          break;
        case 'codex':
          writeToml(target, options, log);
          break;
        case 'opencode':
          writeJson(target, 'mcp', opencodeEntry(platform), options, log);
          break;
      }
    } catch (error) {
      target.status = 'error';
      target.message = error instanceof Error ? error.message : String(error);
    }
    targets.push(target);
  }

  return {targets, manualJson: MANUAL_JSON};
}

export function formatSetupReport(report: SetupReport, log: (line: string) => void): void {
  const icons: Record<SetupTarget['status'], string> = {
    registered: '✓',
    updated: '↻',
    already: '✓',
    'skipped-exists': '⚠',
    'not-detected': '–',
    error: '✗',
  };
  log('\n=== Summary ===');
  for (const target of report.targets) {
    log(`${icons[target.status]} ${target.label}: ${target.status}${target.message ? ` - ${target.message}` : ''}`);
  }
  const detected = report.targets.filter((t) => t.status !== 'not-detected');
  if (detected.length === 0) {
    log('\nNo known clients detected. Paste the following JSON into your client\'s MCP settings:');
    log(report.manualJson);
  } else if (report.targets.some((t) => t.status === 'not-detected')) {
    log('\nNot detected here? Paste this JSON into that client\'s MCP settings manually:');
    log(report.manualJson);
  }
  log('\nRestart your clients to load the new server. Verify with: westlake-drawer-mcp doctor (or ask the AI to list subjects).');
}
