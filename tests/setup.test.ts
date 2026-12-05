import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync} from 'node:fs';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {runSetup} from '../src/setup.js';

async function withTempHome(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), 'wdmcp-setup-'));
}

const OPTIONS = {platform: 'linux' as NodeJS.Platform};

test('setup registers into an existing Claude Desktop config, preserving other servers', async () => {
  const home = await withTempHome();
  try {
    const claudeDir = path.join(home, '.config', 'Claude');
    const {mkdirSync, writeFileSync} = await import('node:fs');
    mkdirSync(claudeDir, {recursive: true});
    writeFileSync(
      path.join(claudeDir, 'claude_desktop_config.json'),
      JSON.stringify({mcpServers: {'other-server': {command: 'foo'}}}, null, 2),
      'utf8',
    );

    const report = runSetup({...OPTIONS, home});
    const desktop = report.targets.find((t) => t.id === 'claude-desktop')!;
    assert.equal(desktop.status, 'registered');

    const parsed = JSON.parse(await readFile(path.join(claudeDir, 'claude_desktop_config.json'), 'utf8'));
    assert.equal(parsed.mcpServers['other-server'].command, 'foo'); // untouched
    assert.equal(parsed.mcpServers['westlake-drawer'].command, 'npx');
    assert.deepEqual(parsed.mcpServers['westlake-drawer'].args, ['-y', 'westlake-drawer-mcp']);

    // Backup created.
    assert.ok(existsSync(path.join(claudeDir, 'claude_desktop_config.json.bak-wdkmcp')));
  } finally {
    await rm(home, {recursive: true, force: true});
  }
});

test('setup is idempotent: second run reports already registered', async () => {
  const home = await withTempHome();
  try {
    runSetup({...OPTIONS, home});
    const report = runSetup({...OPTIONS, home});
    for (const target of report.targets.filter((t) => t.status !== 'not-detected')) {
      assert.equal(target.status, 'already');
    }
  } finally {
    await rm(home, {recursive: true, force: true});
  }
});

test('setup appends a TOML section for Codex without breaking existing content', async () => {
  const home = await withTempHome();
  try {
    const {mkdirSync, writeFileSync} = await import('node:fs');
    mkdirSync(path.join(home, '.codex'), {recursive: true});
    writeFileSync(path.join(home, '.codex', 'config.toml'), 'model = "gpt-5"\n', 'utf8');

    const report = runSetup({...OPTIONS, home});
    const codex = report.targets.find((t) => t.id === 'codex')!;
    assert.equal(codex.status, 'registered');

    const toml = await readFile(path.join(home, '.codex', 'config.toml'), 'utf8');
    assert.match(toml, /model = "gpt-5"/);
    assert.match(toml, /\[mcp_servers\.westlake-drawer\]/);
    assert.match(toml, /command = "npx"/);
  } finally {
    await rm(home, {recursive: true, force: true});
  }
});

test('setup uses the OpenCode shape (mcp key, type local, command array)', async () => {
  const home = await withTempHome();
  try {
    const {mkdirSync} = await import('node:fs');
    mkdirSync(path.join(home, '.config', 'opencode'), {recursive: true});

    runSetup({...OPTIONS, home});
    const parsed = JSON.parse(await readFile(path.join(home, '.config', 'opencode', 'opencode.json'), 'utf8'));
    const entry = parsed.mcp['westlake-drawer'];
    assert.equal(entry.type, 'local');
    assert.equal(entry.command, 'npx');
    assert.deepEqual(entry.args, ['-y', 'westlake-drawer-mcp']);
    assert.equal(entry.enabled, true);
  } finally {
    await rm(home, {recursive: true, force: true});
  }
});

test('undetected clients are reported honestly, never created', async () => {
  const home = await withTempHome();
  try {
    const report = runSetup({...OPTIONS, home});
    for (const target of report.targets) {
      assert.equal(target.status, 'not-detected');
      assert.ok(!existsSync(target.file), 'must not create config files for absent clients');
    }
    assert.match(report.manualJson, /mcpServers/);
  } finally {
    await rm(home, {recursive: true, force: true});
  }
});

test('existing entry with different settings is skipped without --force', async () => {
  const home = await withTempHome();
  try {
    const claudeDir = path.join(home, '.config', 'Claude');
    const {mkdirSync, writeFileSync} = await import('node:fs');
    mkdirSync(claudeDir, {recursive: true});
    writeFileSync(
      path.join(claudeDir, 'claude_desktop_config.json'),
      JSON.stringify({mcpServers: {'westlake-drawer': {command: 'something-else'}}}, null, 2),
      'utf8',
    );

    const report = runSetup({...OPTIONS, home});
    const desktop = report.targets.find((t) => t.id === 'claude-desktop')!;
    assert.equal(desktop.status, 'skipped-exists');

    const parsed = JSON.parse(await readFile(path.join(claudeDir, 'claude_desktop_config.json'), 'utf8'));
    assert.equal(parsed.mcpServers['westlake-drawer'].command, 'something-else'); // unchanged

    // --force overwrites.
    const forced = runSetup({...OPTIONS, home, force: true});
    assert.equal(forced.targets.find((t) => t.id === 'claude-desktop')!.status, 'updated');
    const after = JSON.parse(await readFile(path.join(claudeDir, 'claude_desktop_config.json'), 'utf8'));
    assert.equal(after.mcpServers['westlake-drawer'].command, 'npx');
  } finally {
    await rm(home, {recursive: true, force: true});
  }
});

test('dry run writes nothing', async () => {
  const home = await withTempHome();
  try {
    const report = runSetup({...OPTIONS, home, dryRun: true});
    assert.ok(report.targets.every((t) => t.status === 'not-detected'));
    // Even with pre-existing files nothing changes.
    const claudeDir = path.join(home, '.config', 'Claude');
    const {mkdirSync, writeFileSync} = await import('node:fs');
    mkdirSync(claudeDir, {recursive: true});
    const before = '{"mcpServers":{}}';
    writeFileSync(path.join(claudeDir, 'claude_desktop_config.json'), before, 'utf8');
    runSetup({...OPTIONS, home, dryRun: true});
    assert.equal(await readFile(path.join(claudeDir, 'claude_desktop_config.json'), 'utf8'), before);
    assert.ok(!existsSync(`${path.join(claudeDir, 'claude_desktop_config.json')}.bak-wdkmcp`));
  } finally {
    await rm(home, {recursive: true, force: true});
  }
});

test('Windows platform writes the cmd wrapper', async () => {
  const home = await withTempHome();
  try {
    const appData = path.join(home, 'AppData', 'Roaming');
    const {mkdirSync} = await import('node:fs');
    mkdirSync(path.join(appData, 'Claude'), {recursive: true});

    runSetup({platform: 'win32', home, appData});
    const parsed = JSON.parse(
      await readFile(path.join(appData, 'Claude', 'claude_desktop_config.json'), 'utf8'),
    );
    const entry = parsed.mcpServers['westlake-drawer'];
    assert.equal(entry.command, 'cmd');
    assert.deepEqual(entry.args, ['/c', 'npx', '-y', 'westlake-drawer-mcp']);
  } finally {
    await rm(home, {recursive: true, force: true});
  }
});
