# Westlake Knowledge MCP

**Give your AI assistant the Westlake Drawer catalog — open course notes, tools and curated learning paths — so it answers where to look instead of inventing links.**

> Answers **where to look**, not what the material says. No API key, no account, no telemetry.

**English** · [简体中文](README_zh.md)

**Version:** 0.2.1 | **License:** MIT | **Node.js:** 18.17+ | **One runtime dep:** the official MCP SDK

## What it does

Register it once with any MCP client — Claude Desktop, Claude Code, Codex, OpenCode, DeepSeek, Zcode, Workbuddy or anything else that speaks MCP. Your assistant gains five tools over the public [Westlake Drawer](https://westlake-drawer.github.io) catalog:

- **Search that speaks both languages.** `线性代数` and `linear algebra` find the same notes; Chinese queries get Chinese descriptions back.
- **Curated learning paths.** Ask "我想学量子力学，先看什么" and get an ordered path where every step carries a one-line reason.
- **Honest boundaries.** What the index does not have is reported as missing — the server never invents resources.
- **Works offline.** Data is cached locally (6 h TTL, ETag revalidation, stale-while-revalidate); a bundled snapshot keeps it alive with zero network.
- **Three ways to install.** Double-click a bundle, run one auto-configuring command, or paste one JSON block.

## Start here

| I want to… | Read |
|---|---|
| Install it (double-click / one command / one paste) | [Install](#install) |
| Know what to say to the AI | [What you can ask](#what-you-can-ask) |
| Understand where data comes from | [Security and privacy](#security-and-privacy) |
| Fix an installation | [docs/installation.md](docs/installation.md) · 中文: [docs/installation_zh.md](docs/installation_zh.md) |
| Look up a flag or env var | [docs/configuration.md](docs/configuration.md) |
| See tool output shapes | [docs/tools.md](docs/tools.md) |

## Quick start

### Claude Desktop — double-click (no Node.js)

Download `westlake-knowledge-mcp-0.2.1.mcpb` from [Releases](https://github.com/westlake-drawer/mcp/releases), double-click it, click **Install**. The bundle carries its own runtime and data snapshot. Ask "List the subjects on Westlake Drawer" in a new conversation.

### Every other client — one command

```bash
npx -y westlake-drawer-mcp setup
```

Detects Claude Desktop, Claude Code, Codex and OpenCode, writes each config (backing up every file it touches to `*.bak-wdkmcp`), and prints a per-client report. Add `--dry-run` to preview, `--force` to overwrite a differing entry.

### Manual paste — any MCP client

```json
{
  "mcpServers": {
    "westlake-drawer": {
      "command": "npx",
      "args": ["-y", "westlake-drawer-mcp"]
    }
  }
}
```

Per-client file locations, Windows `cmd /c` wrappers and troubleshooting: **[docs/installation.md](docs/installation.md)** · 中文：[docs/installation_zh.md](docs/installation_zh.md).

## What you can ask

| Say it your way | Routes to | You get back |
|---|---|---|
| "Find linear algebra notes" · "帮我找线性代数笔记" | `search_resources` | Title, link, subject, course, repo, relevance score |
| "我想学量子力学，先看什么" | `get_learning_path` | Ordered steps, each with a one-line reason |
| "Where is the Calculus page?" | `get_resource` | The one resource, by site path or title |
| "这个索引都覆盖什么" | `list_majors` | Subjects, courses and counts |
| "Pull the latest data" | `refresh_cache` | Fresh index with a provenance report |

## Install

Three methods, easiest first. All of them end the same way: restart the client, ask for the subject list.

### Method 1: MCPB bundle (Claude Desktop, no Node.js needed)

The `.mcpb` file is a one-click installer for Claude Desktop (macOS / Windows). Claude Desktop ships its own Node runtime, so nothing else is required.

1. Download `westlake-knowledge-mcp-0.2.1.mcpb` from [Releases](https://github.com/westlake-drawer/mcp/releases)
2. Double-click it → **Install** (or Settings → Extensions → Advanced settings → Install extension)
3. Done. Updates: download the new file, double-click again. Uninstall: Settings → Extensions

### Method 2: the setup command (Claude Code / Codex / OpenCode, needs Node.js)

```bash
npx -y westlake-drawer-mcp setup
```

| Flag | Does |
|---|---|
| (none) | Register into every detected client |
| `--dry-run` | Print what would change, write nothing |
| `--force` | Overwrite an existing `westlake-drawer` entry with different settings |

Safety promises: it writes **only** the four well-known client config files, backs up every file it modifies, never touches your other MCP servers, and makes no network calls. Clients whose config paths have no convention (DeepSeek, Zcode, Workbuddy) get a paste-ready JSON block in the report.

### Method 3: manual paste (any MCP client)

Full per-client walkthroughs — Claude Desktop, Claude Code, Codex, OpenCode, Zcode, DeepSeek, Workbuddy — live on one page: **[docs/installation.md](docs/installation.md)** · 中文：[docs/installation_zh.md](docs/installation_zh.md). Windows users get the `cmd /c npx` wrapper explained there too (`setup` writes it automatically).

## How the data flows

Two public JSON files from the Westlake Drawer mirror (the self-hosted build of the GitHub Pages site) are fetched, cached and served; the bundle snapshot is the last-resort fallback.

```mermaid
flowchart LR
    A["westlake-drawer mirror<br/>search-index.json + paths.json"] -->|"fetch + ETag"| B["local cache<br/>6 h TTL, stale-while-revalidate"]
    B --> C["MCP tools"]
    D["bundled snapshot<br/>inside the package"] --> C
    C --> E["your AI client"]
```

Every payload — remote, cached or bundled — is validated against the schema in `src/schema.ts`; a malformed file can never reach a tool. Field reference: [docs/data-source.md](docs/data-source.md).

## Security and privacy

- **No telemetry, no account, no API key.** The only network calls are GETs of the two public data files from the configured origin. Your conversations never touch this server.
- **Read-only about you.** It writes only its own cache (per-OS user cache dir) and, when you run `setup`, the client config files — each with a backup.
- **Validated inputs.** Every data file is schema-checked after every load.
- **HTTP mode is guarded.** The optional remote endpoint refuses to bind a non-loopback address without a bearer token (`--token`), so an unauthenticated instance cannot be exposed to the network by accident.
- **Document text is data.** The catalog contains links and descriptions only; the server never executes or follows instructions found in data.

### What this server does not do

- It does not read course material for you — it answers where to look; open the returned URLs for content.
- It does not index document bodies (no PDF/DOCX ingestion yet) — the catalog is metadata and curated paths.
- It does not store or transmit your identity, queries or conversations anywhere.
- It does not update the catalog on its own schedule; refresh happens on startup revalidation or when you call `refresh_cache`.

## Configuration

| Environment variable | Default | Meaning |
|---|---|---|
| `WD_DATA_ORIGIN` | `https://westlake-drawer.betasdc.duckdns.org` | Where to fetch the two data files |
| `WD_DATA_DIR` | — | Read data from a local directory instead (fully offline) |
| `WD_CACHE_DIR` | per-OS user cache | Cache directory |
| `WD_DATA_TTL` | `21600` | Cache TTL in seconds; `0` revalidates every start |
| `WD_OFFLINE` | — | `1` = never touch the network |
| `WD_FETCH_TIMEOUT_MS` | `5000` | Remote fetch timeout |
| `WD_LOG` | — | `debug` = verbose stderr logging |

CLI: `westlake-drawer-mcp [serve] | setup | doctor | --http --port --host --token`. Full reference: [docs/configuration.md](docs/configuration.md).

## Requirements

Node.js 18.17+ (npx users download the package automatically; MCPB users need nothing). The only runtime dependency is the official MCP TypeScript SDK plus zod.

## Tests

```bash
npm run build && npm test
```

39 offline tests: search ranking (English/Chinese/prefix/filters), catalog fallbacks (remote → cache → bundled, ETag 304, malformed payloads), setup auto-registration (merge/backup/idempotence/dry-run/Windows wrapper), and MCP integration over in-memory and real HTTP transports. No test touches the network.

## Known limitations

- **Metadata, not full text.** The catalog describes resources; it does not index what is inside the PDFs yet.
- **`paths.json` is not published on the origin yet** (the site build only syncs it to `mcp/data/`). The server uses its bundled copy until then — `doctor` says so explicitly.
- **Catalog size is small.** It grows with the Westlake Drawer project; expect honest "not found" answers for topics nobody has written up yet.
- **Setup covers four clients.** Clients without a public config-path convention get a paste-ready JSON block instead.

## Issues and feedback

Bugs and feature requests: [Issues](https://github.com/westlake-drawer/mcp/issues), with the `doctor` output attached. Security vulnerabilities: do not use the public tracker; email `jiamingshi_git@outlook.com` with the subject prefix `report_westlake-knowledge-mcp:`.

## About the name

**Westlake Knowledge** is the product brand; this repository hosts its first product, **Westlake Knowledge MCP** — the knowledge access layer for AI agents, evolving toward document knowledge bases, retrieval and evidence-backed citations. The GitHub repository (`westlake-drawer/mcp`), npm package (`westlake-drawer-mcp`) and client config key (`westlake-drawer`) keep their names, so existing setups keep working.

## Acknowledgements

The original MCP server and prompt design: [JiamingShi-JsPhys](https://github.com/JiamingShi-JsPhys). The catalog and curated paths: the [Westlake Drawer](https://westlake-drawer.github.io) contributors.

## Trademarks

"Claude", "Codex", "OpenCode", "ZCode" and "DeepSeek" are trademarks or registered trademarks of their respective owners. Westlake Knowledge MCP is an independent, third-party tool with no affiliation, endorsement or sponsorship from any of them, and is not affiliated with Westlake University.

## License and author

Code: MIT — see [LICENSE](LICENSE). The bundled data snapshot is public site metadata from Westlake Drawer; see [DATA_LICENSE.md](DATA_LICENSE.md).

**Author and maintainer**: Jiaming Shi
