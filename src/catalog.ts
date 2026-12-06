import {existsSync} from 'node:fs';
import {mkdir, readFile, rename, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import type {ResolvedConfig} from './config.js';
import {
  DataFormatError,
  type PathsFile,
  type SearchIndex,
  type SlotName,
  validatePaths,
  validateSearchIndex,
} from './schema.js';

/**
 * Directory of the running module. In the esbuild CJS bundle import.meta is
 * empty, so fall back to the executed script path (works for stdio usage,
 * which is the only mode that reads the bundled snapshot).
 */
function moduleDir(): string {
  try {
    return path.dirname(fileURLToPath(import.meta.url));
  } catch {
    const script = process.argv[1];
    return script ? path.dirname(path.resolve(script)) : process.cwd();
  }
}

export type FileSource = 'remote' | 'cache' | 'bundled' | 'dir';

export type CatalogHealth = 'healthy' | 'degraded' | 'failed';

/**
 * Judge snapshot health the way the server experiences it: `failed` means no
 * snapshot could be loaded at all (caller handles the thrown case), `degraded`
 * means data is served from the bundled snapshot or a stale cache, and
 * `healthy` means every file came straight from a validated remote/local-dir
 * read (or a fresh, never-failed cache). `remoteNote` is the error from an
 * attempted origin revalidation, if one was tried and failed.
 */
export function judgeHealth(snapshot: CatalogSnapshot, remoteNote?: string): CatalogHealth {
  const degraded = (report: FileReport): boolean =>
    report.source === 'bundled' || report.stale === true || report.error !== undefined;
  if (degraded(snapshot.reports.index) || degraded(snapshot.reports.paths)) return 'degraded';
  if (remoteNote !== undefined) return 'degraded';
  return 'healthy';
}

export interface FileReport {
  file: SlotName;
  source: FileSource;
  /** ISO timestamp of when the payload was fetched or cached. */
  fetchedAt?: string;
  /** True when served from a stale cache while a refresh runs in the background. */
  stale?: boolean;
  /** Last error that forced a fallback (e.g. to the bundled snapshot). */
  error?: string;
}

export interface CatalogSnapshot {
  index: SearchIndex;
  paths: PathsFile;
  reports: {index: FileReport; paths: FileReport};
}

export interface CatalogOptions extends Partial<ResolvedConfig> {
  /** Injectable fetch for tests. */
  fetchImpl?: typeof fetch;
  /** Override bundled snapshot directory (tests). */
  bundledDir?: string;
  /** Silence all stderr logging (tests). */
  quiet?: boolean;
}

interface Slot<T> {
  name: SlotName;
  fileName: string;
  validate: (value: unknown) => T;
  data?: T;
  etag?: string;
  fetchedAtMs?: number;
  report: FileReport;
  inflight?: Promise<void>;
}

interface CachePayload {
  etag?: string;
  fetchedAt: number;
  data: unknown;
}

export class Catalog {
  private readonly origin: string;
  private readonly dataDir?: string;
  private readonly cacheDir: string;
  private readonly ttlSeconds: number;
  private readonly offline: boolean;
  private readonly fetchTimeoutMs: number;
  private readonly debug: boolean;
  private readonly fetchImpl: typeof fetch;
  private readonly bundledDir?: string;
  private readonly quiet: boolean;
  private readonly slots: {index: Slot<SearchIndex>; paths: Slot<PathsFile>};

  constructor(options: CatalogOptions = {}) {
    this.origin = (options.origin ?? 'https://westlake-drawer.betasdc.duckdns.org').replace(/\/+$/, '');
    this.dataDir = options.dataDir;
    this.cacheDir = options.cacheDir ?? '';
    this.ttlSeconds = options.ttlSeconds ?? 6 * 60 * 60;
    this.offline = options.offline ?? false;
    this.fetchTimeoutMs = options.fetchTimeoutMs ?? 5_000;
    this.debug = options.debug ?? false;
    this.quiet = options.quiet ?? false;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.bundledDir = options.bundledDir;

    this.slots = {
      index: {
        name: 'index',
        fileName: 'search-index.json',
        validate: validateSearchIndex,
        report: {file: 'index', source: 'bundled'},
      },
      paths: {
        name: 'paths',
        fileName: 'paths.json',
        validate: validatePaths,
        report: {file: 'paths', source: 'bundled'},
      },
    };
  }

  /** Current data, loading on first use and revalidating stale files in the background. */
  async get(): Promise<CatalogSnapshot> {
    await this.ensureSlot(this.slots.index);
    await this.ensureSlot(this.slots.paths);
    return this.snapshot();
  }

  /** Force revalidation of both files right now (used by refresh_cache and doctor). */
  async refresh(): Promise<CatalogSnapshot> {
    await Promise.all([this.revalidateSlot(this.slots.index), this.revalidateSlot(this.slots.paths)]);
    return this.snapshot();
  }

  urlFor(name: SlotName): string {
    const fileName = name === 'index' ? 'search-index.json' : 'paths.json';
    return `${this.origin}/${fileName}`;
  }

  private snapshot(): CatalogSnapshot {
    const indexSlot = this.slots.index;
    const pathsSlot = this.slots.paths;
    if (!indexSlot.data || !pathsSlot.data) {
      throw new Error('catalog not loaded');
    }
    return {
      index: indexSlot.data,
      paths: pathsSlot.data,
      reports: {index: {...indexSlot.report}, paths: {...pathsSlot.report}},
    };
  }

  private isFresh(slot: Slot<SearchIndex> | Slot<PathsFile>): boolean {
    if (slot.fetchedAtMs === undefined) return false;
    if (this.ttlSeconds === 0) return false;
    return Date.now() - slot.fetchedAtMs < this.ttlSeconds * 1000;
  }

  private async ensureSlot(slot: Slot<SearchIndex> | Slot<PathsFile>): Promise<void> {
    if (this.dataDir) {
      await this.readFromDataDir(slot);
      return;
    }
    if (slot.data && this.isFresh(slot)) return;

    if (!slot.data) {
      // First load: try cache, then remote, then bundled.
      const cached = await this.readCache(slot);
      if (cached && this.isFresh(slot)) {
        slot.report = {file: slot.name, source: 'cache', fetchedAt: iso(slot.fetchedAtMs)};
        return;
      }
      try {
        await this.revalidateSlot(slot);
        return;
      } catch (error) {
        const cachedData = cached ?? (await this.readCache(slot));
        if (cachedData) {
          slot.report = {
            file: slot.name,
            source: 'cache',
            stale: true,
            error: messageOf(error),
            fetchedAt: iso(slot.fetchedAtMs),
          };
          return;
        }
        await this.loadBundled(slot, messageOf(error));
        return;
      }
    }

    // Have data but stale: serve immediately, revalidate in the background.
    slot.report = {...slot.report, stale: true};
    void this.revalidateSlot(slot).catch(() => {
      /* error already recorded on the report */
    });
  }

  private async revalidateSlot(slot: Slot<SearchIndex> | Slot<PathsFile>): Promise<void> {
    slot.inflight ??= this.doRevalidate(slot).finally(() => {
      slot.inflight = undefined;
    });
    return slot.inflight;
  }

  private async doRevalidate(slot: Slot<SearchIndex> | Slot<PathsFile>): Promise<void> {
    if (this.dataDir) {
      await this.readFromDataDir(slot);
      return;
    }
    if (this.offline) {
      if (!slot.data) await this.loadBundled(slot, 'offline mode');
      return;
    }

    const url = this.urlFor(slot.name);
    try {
      const headers: Record<string, string> = {accept: 'application/json'};
      if (slot.etag) headers['if-none-match'] = slot.etag;
      const response = await this.fetchImpl(url, {
        headers,
        signal: this.fetchTimeoutMs > 0 ? AbortSignal.timeout(this.fetchTimeoutMs) : undefined,
      });

      if (response.status === 304 && slot.data) {
        slot.fetchedAtMs = Date.now();
        slot.report = {file: slot.name, source: 'remote', fetchedAt: iso(slot.fetchedAtMs)};
        await this.writeCache(slot);
        return;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`);
      }

      const text = await response.text();
      const parsed = slot.validate(JSON.parse(text));
      slot.data = parsed;
      slot.etag = response.headers.get('etag') ?? undefined;
      slot.fetchedAtMs = Date.now();
      slot.report = {file: slot.name, source: 'remote', fetchedAt: iso(slot.fetchedAtMs)};
      this.log(`fetched ${url} (${slot.etag ? 'etag ' + slot.etag : 'no etag'})`);
      await this.writeCache(slot);
    } catch (error) {
      slot.report.error = messageOf(error);
      throw error;
    }
  }

  private async readFromDataDir(slot: Slot<SearchIndex> | Slot<PathsFile>): Promise<void> {
    const file = path.join(this.dataDir ?? '.', slot.fileName);
    const text = await readFile(file, 'utf8');
    slot.data = slot.validate(JSON.parse(text));
    slot.fetchedAtMs = Date.now();
    slot.report = {file: slot.name, source: 'dir', fetchedAt: iso(slot.fetchedAtMs)};
  }

  private async readCache(slot: Slot<SearchIndex> | Slot<PathsFile>): Promise<boolean> {
    if (!this.cacheDir) return false;
    try {
      const raw = await readFile(path.join(this.cacheDir, `${slot.fileName}.cache.json`), 'utf8');
      const payload = JSON.parse(raw) as CachePayload;
      const data = slot.validate(payload.data);
      slot.data = data;
      slot.etag = payload.etag;
      slot.fetchedAtMs = payload.fetchedAt;
      return true;
    } catch {
      return false;
    }
  }

  private async writeCache(slot: Slot<SearchIndex> | Slot<PathsFile>): Promise<void> {
    if (!this.cacheDir || slot.data === undefined || slot.fetchedAtMs === undefined) return;
    const payload: CachePayload = {etag: slot.etag, fetchedAt: slot.fetchedAtMs, data: slot.data};
    const target = path.join(this.cacheDir, `${slot.fileName}.cache.json`);
    const tmp = `${target}.tmp`;
    try {
      await mkdir(path.dirname(target), {recursive: true});
      await writeFile(tmp, JSON.stringify(payload), 'utf8');
      await rename(tmp, target);
    } catch (error) {
      this.log(`cache write failed: ${messageOf(error)}`);
    }
  }

  private async loadBundled(slot: Slot<SearchIndex> | Slot<PathsFile>, error: string): Promise<void> {
    for (const dir of this.bundledDirCandidates()) {
      const file = path.join(dir, slot.fileName);
      if (!existsSync(file)) continue;
      try {
        const data = slot.validate(JSON.parse(await readFile(file, 'utf8')));
        slot.data = data;
        slot.fetchedAtMs = Date.now();
        slot.report = {file: slot.name, source: 'bundled', error};
        this.log(`using bundled ${slot.fileName} (${error})`);
        return;
      } catch {
        continue;
      }
    }
    throw new DataFormatError(`cannot load ${slot.fileName} from remote, cache, or bundled snapshot: ${error}`);
  }

  private bundledDirCandidates(): string[] {
    if (this.bundledDir) return [this.bundledDir];
    const here = moduleDir();
    // dist/catalog.js -> <pkg>/data ; src/catalog.ts (tsx) -> <repo>/data ; mcpb server/ -> <bundle>/data
    return [path.resolve(here, '..', 'data'), path.resolve(here, '..', '..', 'data')];
  }

  private log(message: string): void {
    if (this.debug && !this.quiet) {
      process.stderr.write(`[westlake-drawer-mcp] ${message}\n`);
    }
  }
}

function iso(ms: number | undefined): string | undefined {
  return ms === undefined ? undefined : new Date(ms).toISOString();
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
