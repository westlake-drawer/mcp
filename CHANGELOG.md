# Changelog

## 0.2.2 — Unreleased

Stability and retrieval-accuracy round: no new features, no new dependencies.

### Fixed

- **`search_resources.total` now counts matches before `limit`.** The search
  engine applied `limit` internally, so a query with 20 matches limited to 8
  reported `total: 8`. It now returns the pre-limit match count, as
  [docs/tools.md](docs/tools.md) always promised.
- **Ranking tiers actually separate now.** The intended whole-word >
  word-prefix > inside-word-substring ordering was broken: the substring
  branch ran first and swallowed every prefix hit, so "chem" scored the same
  as an accidental interior match. Tiers are now whole-word (×1.0),
  word-prefix (×0.6), inside-word substring (×0.5), with tests asserting the
  gaps.
- **Queries without usable terms match nothing.** `"   "` or `"!!!"` used to
  return the first entries with zero scores. They now return `total: 0`, an
  empty `results`, and a `hint` suggesting what to try; a zero-match query
  with real terms gets the same treatment.
- **Chinese bigrams are computed inside contiguous CJK runs.** Previously all
  CJK characters in a field were pooled, so characters separated by spaces or
  latin text paired up into accidental grams ("量子 物理" produced "子物理").
  Single-character Chinese queries, which bigrams cannot represent at all,
  now fall back to containment instead of silently returning nothing.
- **`doctor` judges data health the same way the server does.** It probed the
  origin with HEAD (which proves nothing about JSON validity) and checked
  `WD_DATA_DIR` files with a bare `JSON.parse`. It now loads data through the
  exact same Catalog pipeline as the server — GET plus full schema
  validation — skips remote probes in `WD_OFFLINE=1` mode, and reports
  **Healthy / Degraded / Failed** (exit 1 only on Failed) instead of "All
  good" next to warnings.
- **`refresh_cache` no longer claims success when it fell back.** It always
  reported `refreshed: true`, even when a file came from the bundled
  snapshot. The response now carries `status: "ok" | "degraded"` plus a
  `hint` naming the fallback (`refreshed` stays for compatibility).
- MCPB manifest runtime minimum aligned with the package `engines` field
  (`>=18.0.0` → `>=18.17`).

### Tests

- 52 offline tests (up from 39): schema rejections for malformed, empty, and
  type-broken data files; loading failure when remote, cache, and bundled
  snapshots are all invalid; health-classification unit tests; ranking-tier
  separation; bigram segmentation; single-CJK-character queries; empty-query
  rejection; pre-limit `total`; and honest URL fallback for learning-path
  steps missing from the index.

## 0.2.1 — 2026-12-05

### Changed

- **Product renamed to Westlake Knowledge MCP** (brand: Westlake Knowledge). The
  GitHub repository (`westlake-drawer/mcp`), npm package (`westlake-drawer-mcp`),
  server key (`westlake-drawer`), and MCP Registry name
  (`io.github.westlake-drawer/mcp`) are unchanged — existing setups keep working.

### Added

- **One-click install for Claude Desktop**: a `.mcpb` bundle (MCP Bundle spec 0.3)
  is built by `npm run mcpb` and attached to GitHub Releases. Users double-click
  the file and hit Install — no Node.js, no JSON editing. The bundle carries a
  self-contained server build and an offline data snapshot, and is smoke-tested
  during the build.
- **`setup` command**: `npx -y westlake-drawer-mcp setup` auto-registers the
  server into detected clients (Claude Desktop, Claude Code, Codex, OpenCode).
  Every modified file is backed up (`*.bak-wdkmcp`), other entries are never
  touched, existing entries are skipped unless `--force` is given, and
  `--dry-run` previews everything. On Windows the cmd-wrapper form is written
  automatically. Undetected clients get a manual-paste JSON in the report.
- Detailed installation guides for every supported client (Claude Desktop,
  Claude Code, Codex, OpenCode, Zcode, DeepSeek/DSH, Workbuddy, generic MCP
  clients), with Windows cmd-wrapper instructions: [docs/installation.md](docs/installation.md) /
  [docs/installation_zh.md](docs/installation_zh.md).
- Bilingual README cross-links (English ↔ 简体中文).

### Fixed

- **Security**: HTTP mode now refuses to bind a non-loopback address
  (e.g. `--host 0.0.0.0`) without `--token`; an unauthenticated endpoint can no
  longer be exposed beyond the local machine by accident.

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
