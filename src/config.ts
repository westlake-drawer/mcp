import path from 'node:path';
import os from 'node:os';

/** Where the data files live. The mirror serves the same build as GitHub Pages. */
export const DEFAULT_DATA_ORIGIN = 'https://westlake-drawer.betasdc.duckdns.org';

/** Public site origin used to build absolute resource URLs in tool output. */
export const DEFAULT_SITE_ORIGIN = 'https://westlake-drawer.github.io';

/** Default TTL for cached data files: 6 hours. */
export const DEFAULT_TTL_SECONDS = 6 * 60 * 60;

/** Default remote fetch timeout. */
export const DEFAULT_FETCH_TIMEOUT_MS = 5_000;

export interface ResolvedConfig {
  origin: string;
  siteOrigin: string;
  dataDir?: string;
  cacheDir: string;
  ttlSeconds: number;
  offline: boolean;
  fetchTimeoutMs: number;
  debug: boolean;
}

function env(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() !== '' ? value.trim() : undefined;
}

/** Platform-appropriate default cache directory. */
export function defaultCacheDir(): string {
  if (process.platform === 'win32') {
    const localAppData = env('LOCALAPPDATA') ?? path.join(os.homedir(), 'AppData', 'Local');
    return path.join(localAppData, 'westlake-drawer-mcp', 'cache');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Caches', 'westlake-drawer-mcp');
  }
  const xdg = env('XDG_CACHE_HOME') ?? path.join(os.homedir(), '.cache');
  return path.join(xdg, 'westlake-drawer-mcp');
}

export function loadConfig(overrides: Partial<ResolvedConfig> = {}): ResolvedConfig {
  const ttlRaw = env('WD_DATA_TTL');
  const ttl = ttlRaw !== undefined ? Math.max(0, Number(ttlRaw) || 0) : DEFAULT_TTL_SECONDS;
  const timeoutRaw = env('WD_FETCH_TIMEOUT_MS');

  return {
    origin: overrides.origin ?? env('WD_DATA_ORIGIN') ?? DEFAULT_DATA_ORIGIN,
    siteOrigin: overrides.siteOrigin ?? env('WD_SITE_ORIGIN') ?? DEFAULT_SITE_ORIGIN,
    dataDir: overrides.dataDir ?? env('WD_DATA_DIR'),
    cacheDir: overrides.cacheDir ?? env('WD_CACHE_DIR') ?? defaultCacheDir(),
    ttlSeconds: overrides.ttlSeconds ?? ttl,
    offline: overrides.offline ?? env('WD_OFFLINE') === '1',
    fetchTimeoutMs: overrides.fetchTimeoutMs ?? (timeoutRaw ? Math.max(0, Number(timeoutRaw) || 0) : DEFAULT_FETCH_TIMEOUT_MS),
    debug: overrides.debug ?? env('WD_LOG') === 'debug',
  };
}
