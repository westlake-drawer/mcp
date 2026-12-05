import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
import type {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {Catalog} from '../src/catalog.js';
import {createServer} from '../src/server.js';
import {fixtureSnapshotFiles} from './fixtures.js';

async function setup(): Promise<{client: Client; server: McpServer; dir: string}> {
  const dir = await mkdtemp(path.join(tmpdir(), 'wdmcp-tools-'));
  const files = fixtureSnapshotFiles();
  await writeFile(path.join(dir, 'search-index.json'), files.index, 'utf8');
  await writeFile(path.join(dir, 'paths.json'), files.paths, 'utf8');

  const catalog = new Catalog({dataDir: dir, quiet: true});
  const server = createServer({catalog, siteOrigin: 'https://site.test'});
  const client = new Client({name: 'test-client', version: '0.0.0'});
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return {client, server, dir};
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function callJson(client: Client, name: string, args?: Record<string, unknown>): Promise<any> {
  const result = await client.callTool({name, arguments: args ?? {}});
  assert.equal(result.isError ?? false, false, `tool ${name} failed`);
  const text = (result.content as Array<{type: string; text?: string}>)[0]?.text;
  assert.ok(typeof text === 'string', `tool ${name} returned no text content`);
  return JSON.parse(text);
}

test('server exposes the five tools with schemas', async () => {
  const {client, server, dir} = await setup();
  try {
    const {tools} = await client.listTools();
    const names = tools.map((tool) => tool.name).sort();
    assert.deepEqual(names, [
      'get_learning_path',
      'get_resource',
      'list_majors',
      'refresh_cache',
      'search_resources',
    ]);
    const search = tools.find((tool) => tool.name === 'search_resources')!;
    assert.ok(search.inputSchema.properties['query']);
    void server;
  } finally {
    await client.close();
    await server.close();
    await rm(dir, {recursive: true, force: true});
  }
});

test('search_resources returns absolute URLs and scores', async () => {
  const {client, server, dir} = await setup();
  try {
    const output = await callJson(client, 'search_resources', {query: 'calculus'});
    assert.equal(output.results.length, 1);
    assert.equal(output.results[0].url, 'https://site.test/notes/math/calculus/');
    assert.ok(output.results[0].score > 0);
    assert.equal(output.results[0].subject, 'Mathematics');
  } finally {
    await client.close();
    await server.close();
    await rm(dir, {recursive: true, force: true});
  }
});

test('get_learning_path resolves step titles from the index (zh goal)', async () => {
  const {client, server, dir} = await setup();
  try {
    const output = await callJson(client, 'get_learning_path', {goal: '数学基础'});
    assert.equal(output.found, true);
    assert.equal(output.paths[0].id, 'math-foundation');
    assert.equal(output.paths[0].steps[0].title, 'Calculus');
    assert.equal(output.paths[0].steps[0].url, 'https://site.test/notes/math/calculus/');
  } finally {
    await client.close();
    await server.close();
    await rm(dir, {recursive: true, force: true});
  }
});

test('get_learning_path reports not-found honestly', async () => {
  const {client, server, dir} = await setup();
  try {
    const output = await callJson(client, 'get_learning_path', {goal: 'underwater basket weaving'});
    assert.equal(output.found, false);
    assert.match(output.hint, /No curated path matched/);
  } finally {
    await client.close();
    await server.close();
    await rm(dir, {recursive: true, force: true});
  }
});

test('get_resource finds by path and by title, and admits misses', async () => {
  const {client, server, dir} = await setup();
  try {
    const byPath = await callJson(client, 'get_resource', {key: '/notes/math/calculus/'});
    assert.equal(byPath.found, true);
    assert.equal(byPath.resource.title, 'Calculus');

    const byTitle = await callJson(client, 'get_resource', {key: 'linear algebra'});
    assert.equal(byTitle.found, true);
    assert.equal(byTitle.resource.title, 'Linear Algebra');

    const missing = await callJson(client, 'get_resource', {key: '/notes/philosophy/ethics/'});
    assert.equal(missing.found, false);
  } finally {
    await client.close();
    await server.close();
    await rm(dir, {recursive: true, force: true});
  }
});

test('list_majors groups subjects with course counts', async () => {
  const {client, server, dir} = await setup();
  try {
    const output = await callJson(client, 'list_majors');
    assert.equal(output.total, 4);
    const math = output.subjects.find((subject: {name: string}) => subject.name === 'Mathematics');
    assert.ok(math);
    assert.equal(math.count, 2);
  } finally {
    await client.close();
    await server.close();
    await rm(dir, {recursive: true, force: true});
  }
});

test('refresh_cache reports data provenance', async () => {
  const {client, server, dir} = await setup();
  try {
    const output = await callJson(client, 'refresh_cache');
    assert.equal(output.refreshed, true);
    assert.equal(output.index.source, 'dir');
    assert.equal(output.index.entries, 4);
    assert.equal(output.paths.count, 2);
  } finally {
    await client.close();
    await server.close();
    await rm(dir, {recursive: true, force: true});
  }
});

test('resources expose the raw catalog and paths', async () => {
  const {client, server, dir} = await setup();
  try {
    const {resources} = await client.listResources();
    const uris = resources.map((resource) => resource.uri).sort();
    assert.deepEqual(uris, ['westlake-drawer://catalog', 'westlake-drawer://paths']);

    const catalogResource = await client.readResource({uri: 'westlake-drawer://catalog'});
    const parsed = JSON.parse(catalogResource.contents[0]!.text!);
    assert.equal(parsed.entries.length, 4);
  } finally {
    await client.close();
    await server.close();
    await rm(dir, {recursive: true, force: true});
  }
});

test('prompts are listed and render arguments', async () => {
  const {client, server, dir} = await setup();
  try {
    const {prompts} = await client.listPrompts();
    const names = prompts.map((prompt) => prompt.name).sort();
    assert.deepEqual(names, ['find_resources', 'plan_learning']);

    const rendered = await client.getPrompt({name: 'find_resources', arguments: {topic: 'linear algebra'}});
    const text = (rendered.messages[0]!.content as {type: string; text: string}).text;
    assert.match(text, /linear algebra/);
    assert.match(text, /search_resources/);
  } finally {
    await client.close();
    await server.close();
    await rm(dir, {recursive: true, force: true});
  }
});
