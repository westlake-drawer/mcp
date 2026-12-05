import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {Catalog} from '../src/catalog.js';
import {startHttpServer} from '../src/http.js';
import {fixtureSnapshotFiles} from './fixtures.js';

async function makeDataDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'wdmcp-http-'));
  const files = fixtureSnapshotFiles();
  await writeFile(path.join(dir, 'search-index.json'), files.index, 'utf8');
  await writeFile(path.join(dir, 'paths.json'), files.paths, 'utf8');
  return dir;
}

test('HTTP mode serves MCP over Streamable HTTP', async () => {
  const dir = await makeDataDir();
  try {
    const catalog = new Catalog({dataDir: dir, quiet: true});
    const running = await startHttpServer({catalog, siteOrigin: 'https://site.test', port: 0, host: '127.0.0.1'});
    try {
      const client = new Client({name: 'test-client', version: '0.0.0'});
      await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${running.port}/mcp`)));

      const {tools} = await client.listTools();
      assert.ok(tools.some((tool) => tool.name === 'search_resources'));

      const result = await client.callTool({name: 'search_resources', arguments: {query: 'chemistry'}});
      const text = (result.content as Array<{type: string; text?: string}>)[0]?.text;
      assert.ok(text);
      const output = JSON.parse(text);
      assert.equal(output.results[0].url, 'https://site.test/notes/chemistry/general-chemistry/');

      await client.close();
    } finally {
      await running.close();
    }
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('HTTP mode enforces bearer tokens when configured', async () => {
  const dir = await makeDataDir();
  try {
    const catalog = new Catalog({dataDir: dir, quiet: true});
    const running = await startHttpServer({
      catalog,
      siteOrigin: 'https://site.test',
      port: 0,
      host: '127.0.0.1',
      token: 's3cret',
    });
    try {
      const response = await fetch(`http://127.0.0.1:${running.port}/mcp`, {
        method: 'POST',
        headers: {'content-type': 'application/json', accept: 'application/json, text/event-stream'},
        body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'initialize', params: {}}),
      });
      assert.equal(response.status, 401);

      const authorized = await fetch(`http://127.0.0.1:${running.port}/mcp`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          authorization: 'Bearer s3cret',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 'raw', version: '0'}},
        }),
      });
      assert.equal(authorized.status, 200);
    } finally {
      await running.close();
    }
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('refuses to bind a public interface without a token', async () => {
  const dir = await makeDataDir();
  try {
    const catalog = new Catalog({dataDir: dir, quiet: true});
    await assert.rejects(
      startHttpServer({catalog, siteOrigin: 'https://site.test', port: 0, host: '0.0.0.0'}),
      /refusing to bind/,
    );
    // Same bind with a token is allowed.
    const running = await startHttpServer({
      catalog,
      siteOrigin: 'https://site.test',
      port: 0,
      host: '0.0.0.0',
      token: 's3cret',
    });
    await running.close();
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('unknown paths return 404 with a hint', async () => {
  const dir = await makeDataDir();
  try {
    const catalog = new Catalog({dataDir: dir, quiet: true});
    const running = await startHttpServer({catalog, siteOrigin: 'https://site.test', port: 0, host: '127.0.0.1'});
    try {
      const response = await fetch(`http://127.0.0.1:${running.port}/other`);
      assert.equal(response.status, 404);
    } finally {
      await running.close();
    }
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});
