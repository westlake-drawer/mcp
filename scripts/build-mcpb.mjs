#!/usr/bin/env node
/**
 * Build the Claude Desktop MCPB bundle (one-click install for Claude Desktop).
 *
 * Layout produced:
 *   build/mcpb/manifest.json        MCPB manifest (spec 0.3)
 *   build/mcpb/server/index.js      esbuild single-file server bundle (CJS)
 *   build/mcpb/data/*.json          bundled fallback snapshots
 *   dist/westlake-knowledge-mcp.mcpb
 */
import {build} from 'esbuild';
import {copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const stage = path.join(root, 'build', 'mcpb');
const out = path.join(root, 'dist', `westlake-knowledge-mcp-${pkg.version}.mcpb`);

rmSync(stage, {recursive: true, force: true});
mkdirSync(path.join(stage, 'server'), {recursive: true});
mkdirSync(path.join(stage, 'data'), {recursive: true});
mkdirSync(path.dirname(out), {recursive: true});

// Single-file CJS bundle: no node_modules needed inside the .mcpb.
// The .cjs extension pins CommonJS regardless of any nearby package.json.
await build({
  entryPoints: [path.join(root, 'src', 'cli.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  outfile: path.join(stage, 'server', 'index.cjs'),
  minify: false,
  sourcemap: false,
  legalComments: 'inline',
  define: {__WD_VERSION__: JSON.stringify(pkg.version)},
  logLevel: 'warning',
});

cpSync(path.join(root, 'data'), path.join(stage, 'data'), {recursive: true});

const manifest = {
  manifest_version: '0.3',
  name: 'westlake-knowledge-mcp',
  display_name: 'Westlake Knowledge MCP',
  version: pkg.version,
  description: 'Knowledge tools for AI agents: the Westlake Drawer resource index and curated learning paths. Answers where to look, not what the material says.',
  long_description: [
    'Westlake Knowledge MCP gives Claude a set of knowledge tools:',
    '',
    '- search_resources: search open course notes and tools (English and Chinese queries both work)',
    '- get_learning_path: curated learning paths with ordered steps and reasons',
    '- get_resource: look up one resource by site path or title',
    '- list_majors: subjects and courses in the index',
    '- refresh_cache: re-fetch the latest data right now',
    '',
    'It answers WHERE TO LOOK, not what the material says. No API key, no telemetry.',
    'Data comes from the public Westlake Drawer catalog and is cached locally;',
    'a bundled snapshot keeps it working offline.',
  ].join('\n'),
  author: {name: 'Westlake Drawer contributors'},
  repository: {type: 'git', url: 'https://github.com/westlake-drawer/mcp.git'},
  homepage: 'https://westlake-drawer.github.io/explore/assistants/',
  documentation: 'https://github.com/westlake-drawer/mcp#readme',
  support: 'https://github.com/westlake-drawer/mcp/issues',
  license: 'MIT',
  // The server connects to the public Westlake Drawer catalog; disclose it.
  privacy_policies: ['https://westlake-drawer.github.io/legal/privacy'],
  server: {
    type: 'node',
    entry_point: 'server/index.cjs',
    mcp_config: {
      command: 'node',
      args: ['${__dirname}/server/index.cjs'],
    },
  },
  tools: [
    {name: 'search_resources', description: 'Search course notes and tools in the Westlake Drawer catalog (English and Chinese)'},
    {name: 'get_learning_path', description: 'Get a curated learning path for a goal, with ordered steps'},
    {name: 'get_resource', description: 'Look up one resource by site path or title'},
    {name: 'list_majors', description: 'List subjects and courses in the index'},
    {name: 'refresh_cache', description: 'Re-fetch the catalog data now'},
  ],
  keywords: ['education', 'knowledge', 'learning', 'westlake', 'notes'],
  compatibility: {
    platforms: ['darwin', 'win32', 'linux'],
    runtimes: {node: '>=18.0.0'},
  },
};
writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

// Pack with the official CLI (validates the manifest).
execFileSync(process.execPath, [
  path.join(root, 'node_modules', '@anthropic-ai', 'mcpb', 'dist', 'cli', 'cli.js'),
  'pack',
  stage,
  out,
], {stdio: 'inherit'});

// Smoke-test the bundled server offline: initialize + a tools/call against the
// bundled snapshot (WD_OFFLINE=1 keeps it deterministic). Fails the build otherwise.
const {spawn} = await import('node:child_process');
const smoke = spawn(process.execPath, [path.join(stage, 'server', 'index.cjs')], {
  env: {...process.env, WD_OFFLINE: '1'},
  stdio: ['pipe', 'pipe', 'pipe'],
});
const smokeResult = await new Promise((resolve, reject) => {
  let buffer = '';
  const timer = setTimeout(() => reject(new Error('bundle smoke test timed out')), 15_000);
  smoke.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        continue;
      }
      if (message.id === 1) {
        const name = message.result?.serverInfo?.name;
        const version = message.result?.serverInfo?.version;
        if (name !== 'westlake-drawer-mcp' || version !== pkg.version) {
          clearTimeout(timer);
          reject(new Error(`unexpected serverInfo: ${name}@${version}`));
          smoke.kill();
          return;
        }
        smoke.stdin.write(`${JSON.stringify({jsonrpc: '2.0', method: 'notifications/initialized'})}\n`);
        smoke.stdin.write(
          `${JSON.stringify({jsonrpc: '2.0', id: 2, method: 'tools/call', params: {name: 'search_resources', arguments: {query: 'calculus'}}})}\n`,
        );
      }
      if (message.id === 2) {
        clearTimeout(timer);
        const payload = JSON.parse(message.result?.content?.[0]?.text ?? '{}');
        if (message.result?.isError || !payload.results?.length) {
          reject(new Error(`bundle search failed: ${message.result?.content?.[0]?.text ?? 'no results'}`));
        } else {
          resolve({title: payload.results[0].title, url: payload.results[0].url});
        }
        smoke.kill();
        return;
      }
    }
  });
  smoke.stderr.on('data', () => {});
  smoke.on('exit', (code) => {
    clearTimeout(timer);
    reject(new Error(`bundle exited early (code ${code})`));
  });
  smoke.stdin.write(
    `${JSON.stringify({jsonrpc: '2.0', id: 1, method: 'initialize', params: {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 'mcpb-smoke', version: '0'}}})}\n`,
  );
});
console.log(`Bundle smoke passed: "${smokeResult.title}" -> ${smokeResult.url}`);

console.log(`MCPB written: ${out}`);
