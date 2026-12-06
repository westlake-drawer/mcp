import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Catalog, judgeHealth, type CatalogSnapshot, type FileReport} from '../src/catalog.js';
import {fixtureEntries, fixturePaths, fixtureSnapshotFiles} from './fixtures.js';

async function withTempDir(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), 'wdmcp-test-'));
}

function jsonResponse(body: string, etag?: string): Response {
  const headers: Record<string, string> = {'content-type': 'application/json'};
  if (etag) headers['etag'] = etag;
  return new Response(body, {status: 200, headers});
}

test('dataDir mode serves local files without network', async () => {
  const dir = await withTempDir();
  try {
    const files = fixtureSnapshotFiles();
    await writeFile(path.join(dir, 'search-index.json'), files.index, 'utf8');
    await writeFile(path.join(dir, 'paths.json'), files.paths, 'utf8');

    const catalog = new Catalog({dataDir: dir, quiet: true});
    const snapshot = await catalog.get();
    assert.equal(snapshot.index.entries.length, 4);
    assert.equal(snapshot.paths.paths.length, 2);
    assert.equal(snapshot.reports.index.source, 'dir');
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('remote fetch succeeds and caches; a later catalog falls back to cache', async () => {
  const cacheDir = await withTempDir();
  try {
    const files = fixtureSnapshotFiles();
    let calls = 0;
    const fetchImpl = async (url: string | URL) => {
      calls++;
      return String(url).endsWith('paths.json')
        ? jsonResponse(files.paths, '"paths-1"')
        : jsonResponse(files.index, '"etag-1"');
    };

    const catalog = new Catalog({origin: 'https://fake.example', cacheDir, ttlSeconds: 3600, fetchImpl, quiet: true});
    const snapshot = await catalog.get();
    assert.equal(snapshot.reports.index.source, 'remote');
    assert.equal(snapshot.index.entries.length, 4);
    assert.equal(calls, 2); // one per data file

    // A fresh catalog with a dead network finds the cache.
    const offline = new Catalog({
      origin: 'https://fake.example',
      cacheDir,
      ttlSeconds: 3600,
      fetchImpl: async () => {
        throw new Error('network down');
      },
      bundledDir: path.join(cacheDir, 'no-bundled-here'),
      quiet: true,
    });
    const cached = await offline.get();
    assert.equal(cached.reports.index.source, 'cache');
    assert.equal(cached.index.entries.length, 4);

    // The cache file stores the etag for conditional revalidation.
    const raw = JSON.parse(await readFile(path.join(cacheDir, 'search-index.json.cache.json'), 'utf8'));
    assert.equal(raw.etag, '"etag-1"');
  } finally {
    await rm(cacheDir, {recursive: true, force: true});
  }
});

test('HTTP 304 keeps cached data and refreshes timestamp', async () => {
  const cacheDir = await withTempDir();
  try {
    const files = fixtureSnapshotFiles();
    let phase: 'first' | 'revalidate' = 'first';
    const fetchImpl = async (url: string | URL, init?: RequestInit) => {
      if (!String(url).endsWith('search-index.json')) {
        return jsonResponse(files.paths, '"paths-1"');
      }
      if (phase === 'first') return jsonResponse(files.index, '"etag-1"');
      assert.equal((init?.headers as Record<string, string>)['if-none-match'], '"etag-1"');
      return new Response(null, {status: 304});
    };

    const catalog = new Catalog({origin: 'https://fake.example', cacheDir, ttlSeconds: 0, fetchImpl, quiet: true});
    await catalog.get();

    phase = 'revalidate';
    const refreshed = await catalog.refresh();
    assert.equal(refreshed.reports.index.source, 'remote');
    assert.ok(refreshed.reports.index.fetchedAt !== undefined);
    assert.equal(refreshed.index.entries.length, 4);
  } finally {
    await rm(cacheDir, {recursive: true, force: true});
  }
});

test('network failure with no cache falls back to the bundled snapshot', async () => {
  const bundledDir = await withTempDir();
  try {
    const files = fixtureSnapshotFiles();
    await writeFile(path.join(bundledDir, 'search-index.json'), files.index, 'utf8');
    await writeFile(path.join(bundledDir, 'paths.json'), files.paths, 'utf8');

    const catalog = new Catalog({
      origin: 'https://fake.example',
      cacheDir: '',
      fetchImpl: async () => {
        throw new Error('network down');
      },
      bundledDir,
      quiet: true,
    });
    const snapshot = await catalog.get();
    assert.equal(snapshot.reports.index.source, 'bundled');
    assert.match(snapshot.reports.index.error ?? '', /network down/);
    assert.equal(snapshot.index.entries.length, 4);
  } finally {
    await rm(bundledDir, {recursive: true, force: true});
  }
});

test('offline mode never touches the network', async () => {
  const bundledDir = await withTempDir();
  try {
    const files = fixtureSnapshotFiles();
    await writeFile(path.join(bundledDir, 'search-index.json'), files.index, 'utf8');
    await writeFile(path.join(bundledDir, 'paths.json'), files.paths, 'utf8');

    const catalog = new Catalog({
      origin: 'https://fake.example',
      offline: true,
      cacheDir: '',
      bundledDir,
      fetchImpl: async () => {
        throw new Error('must not be called');
      },
      quiet: true,
    });
    const snapshot = await catalog.get();
    assert.equal(snapshot.reports.index.source, 'bundled');
    assert.equal(snapshot.paths.paths.length, 2);
  } finally {
    await rm(bundledDir, {recursive: true, force: true});
  }
});

test('invalid remote payload is rejected and falls back to bundled', async () => {
  const bundledDir = await withTempDir();
  try {
    await writeFile(path.join(bundledDir, 'search-index.json'), JSON.stringify({entries: [{title: 'x', url: '/x/'}]}), 'utf8');
    await writeFile(path.join(bundledDir, 'paths.json'), JSON.stringify({paths: []}), 'utf8');

    const catalog = new Catalog({
      origin: 'https://fake.example',
      cacheDir: '',
      fetchImpl: async () => jsonResponse('{"entries": [{"title": 42}]}'),
      bundledDir,
      quiet: true,
    });
    const snapshot = await catalog.get();
    assert.equal(snapshot.reports.index.source, 'bundled');
    assert.match(snapshot.reports.index.error ?? '', /entry|entries/);
    assert.equal(snapshot.index.entries.length, 1);
  } finally {
    await rm(bundledDir, {recursive: true, force: true});
  }
});

test('dataDir files that are not JSON fail loudly', async () => {
  const dir = await withTempDir();
  try {
    await writeFile(path.join(dir, 'search-index.json'), '{not json', 'utf8');
    await writeFile(path.join(dir, 'paths.json'), fixtureSnapshotFiles().paths, 'utf8');

    const catalog = new Catalog({dataDir: dir, quiet: true});
    await assert.rejects(catalog.get(), /Unexpected token|JSON/);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('dataDir entries violating the schema are rejected, not served', async () => {
  const dir = await withTempDir();
  try {
    // Each entry needs string "title" and "url"; 42 is neither.
    await writeFile(path.join(dir, 'search-index.json'), '{"entries": [{"title": 42}]}', 'utf8');
    await writeFile(path.join(dir, 'paths.json'), fixtureSnapshotFiles().paths, 'utf8');

    const catalog = new Catalog({dataDir: dir, quiet: true});
    await assert.rejects(catalog.get(), (error: unknown) => {
      assert.equal((error as {name?: string}).name, 'DataFormatError');
      assert.match((error as Error).message, /title/);
      return true;
    });
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('dataDir index with zero entries is rejected by the schema', async () => {
  const dir = await withTempDir();
  try {
    await writeFile(path.join(dir, 'search-index.json'), '{"entries": []}', 'utf8');
    await writeFile(path.join(dir, 'paths.json'), fixtureSnapshotFiles().paths, 'utf8');

    const catalog = new Catalog({dataDir: dir, quiet: true});
    await assert.rejects(catalog.get(), /no entries/);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('when remote, cache, and bundled snapshots are all invalid, loading fails', async () => {
  const bundledDir = await withTempDir();
  try {
    await writeFile(path.join(bundledDir, 'search-index.json'), '{"entries": [{"title": 42}]}', 'utf8');
    await writeFile(path.join(bundledDir, 'paths.json'), '{"paths": [{"id": 1}]}', 'utf8');

    const catalog = new Catalog({
      origin: 'https://fake.example',
      cacheDir: '',
      fetchImpl: async () => jsonResponse('{"entries": "nope"}'),
      bundledDir,
      quiet: true,
    });
    await assert.rejects(catalog.get(), (error: unknown) => {
      assert.equal((error as {name?: string}).name, 'DataFormatError');
      return true;
    });
  } finally {
    await rm(bundledDir, {recursive: true, force: true});
  }
});

test('judgeHealth separates healthy, degraded, and remote-unconfirmed snapshots', async () => {
  const files = fixtureSnapshotFiles();
  const index = JSON.parse(files.index) as {generatedAt?: string};
  const snapshot = (indexReport: FileReport, pathsReport: FileReport): CatalogSnapshot => ({
    index: {...index, entries: fixtureEntries},
    paths: {paths: fixturePaths},
    reports: {index: indexReport, paths: pathsReport},
  });

  // Both files straight from a validated remote read: healthy.
  assert.equal(
    judgeHealth(snapshot({file: 'index', source: 'remote'}, {file: 'paths', source: 'remote'})),
    'healthy',
  );

  // Local dir read with valid schema: healthy.
  assert.equal(judgeHealth(snapshot({file: 'index', source: 'dir'}, {file: 'paths', source: 'dir'})), 'healthy');

  // A file fell back to the bundled snapshot: degraded.
  assert.equal(
    judgeHealth(
      snapshot({file: 'index', source: 'remote'}, {file: 'paths', source: 'bundled', error: 'HTTP 404'}),
    ),
    'degraded',
  );

  // Stale cache: degraded.
  assert.equal(
    judgeHealth(snapshot({file: 'index', source: 'cache', stale: true}, {file: 'paths', source: 'remote'})),
    'degraded',
  );

  // Fresh cache but the origin could not be confirmed this run: degraded.
  assert.equal(
    judgeHealth(
      snapshot({file: 'index', source: 'cache'}, {file: 'paths', source: 'cache'}),
      'fetch failed',
    ),
    'degraded',
  );
});
