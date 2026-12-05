# Changelog

## 0.2.0 — 2026-12-05

First standalone release. The MCP server moves out of the
`westlake-drawer/westlake-drawer.github.io` site repository into its own
package: `westlake-drawer-mcp`.

### Added

- Standalone npm package with `npx -y westlake-drawer-mcp` entry point and
  `westlake-drawer-mcp` bin.
- Data source layer: remote fetch from the Westlake Drawer mirror
  (`westlake-drawer.betasdc.duckdns.org`) with local cache, ETag/304
  revalidation, stale-while-revalidate, offline mode (`WD_OFFLINE`,
  `WD_DATA_DIR`), and a bundled snapshot as last-resort fallback.
- Schema validation for both data files after every load.
- Optional stateless Streamable HTTP mode (`--http`) with optional bearer
  token.
- `doctor` command: prints effective configuration and probes the data source.
- MCP resources (`westlake-drawer://catalog`, `westlake-drawer://paths`) and
  prompts (`find_resources`, `plan_learning`).
- `refresh_cache` tool for forcing a data refresh.
- Server instructions + per-tool descriptions and `title`s.
- Offline test suite (30 tests): search ranking, catalog fallbacks, in-memory
  MCP client↔server integration, HTTP transport.
- GitHub Actions CI (Node 18/20/24) and a release workflow skeleton.

### Fixed

- Streamable HTTP mode works on Node 18 (the SDK's HTTP transport needs
  `globalThis.crypto`, which Node 18 does not expose; a webcrypto polyfill is
  installed when missing).

### Changed

- **Search quality**: field-weighted scoring (title > course > subject >
  description > repo/path), whole-word > substring > prefix tiers, CJK
  character-bigram matching for Chinese queries, AND semantics with OR
  fallback, optional subject/course/kind filters, locale-aware descriptions,
  and a `score` field on results. The original scored every field equally with
  plain substring matching.
- `get_learning_path` matches on English and Chinese keywords, boosts full
  title matches, and resolves step titles from the index (as before).
- Protocol layer now uses the official TypeScript SDK (`@modelcontextprotocol/sdk`)
  instead of a hand-rolled JSON-RPC loop, with proper capability negotiation,
  resources, and prompts.
- Tool results keep the original tool names and argument compatibility
  (`search_resources`, `get_learning_path`, `get_resource`, `list_majors`),
  adding only optional filter parameters.

### Removed

- The need to clone the whole site repository: data now comes from the origin
  (cache + bundled snapshot make it work offline too).
