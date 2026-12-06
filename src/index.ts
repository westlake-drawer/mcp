/**
 * Westlake Knowledge MCP (package: westlake-drawer-mcp) - library entry.
 *
 * Embedders can reuse the catalog and server factory:
 *
 *   import {Catalog, createServer} from 'westlake-drawer-mcp';
 *   const catalog = new Catalog({origin: 'https://westlake-drawer.betasdc.duckdns.org'});
 *   const server = createServer({catalog, siteOrigin: 'https://westlake-drawer.github.io'});
 */
export {Catalog, type CatalogOptions, type CatalogSnapshot, type FileReport} from './catalog.js';
export {DEFAULT_DATA_ORIGIN, DEFAULT_SITE_ORIGIN, DEFAULT_TTL_SECONDS, loadConfig, type ResolvedConfig} from './config.js';
export {createServer, SERVER_NAME, type ServerContext} from './server.js';
export {searchEntries, searchPaths, normalizeQuery, type ScoredEntry, type SearchFilters, type SearchOutcome} from './search.js';
export * from './schema.js';
export {getVersion} from './version.js';
