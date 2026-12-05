# Westlake Drawer MCP

**Give your AI agent the Westlake Drawer resource index and curated learning paths.**

A small, standalone MCP server that answers **where to look**, not what the material says: open course notes and tools shared by Westlake University students, plus curated learning paths with ordered steps. No API key, no telemetry; the model stays on your side.

This is the standalone successor of the MCP server that used to live inside the [Westlake Drawer](https://westlake-drawer.github.io/explore/assistants/) site repository.

## Tools

| Tool | What it does |
| --- | --- |
| `search_resources` | Weighted search over the index: title, course, subject, description, repo. English and Chinese queries both work (`"linear algebra"`, `"线性代数"`). Optional `subject` / `course` / `kind` filters. |
| `get_learning_path` | Curated path for a goal such as "mathematics foundation", "quantum mechanics", "AI tools". Ordered steps, each with a one-line reason. |
| `get_resource` | One resource by site path (`/notes/math/calculus/`) or title. |
| `list_majors` | Subjects and courses in the index, with counts. |
| `refresh_cache` | Force a re-fetch of the data files from the source right now. |

Also exposed: resources `westlake-drawer://catalog` and `westlake-drawer://paths` (the raw data files), and prompts `find_resources` / `plan_learning`.

## Install

Needs Node.js 18.17+.

```bash
npx -y westlake-drawer-mcp
```

Register it with your client:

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

<details>
<summary>Claude Code</summary>

```bash
claude mcp add westlake-drawer -- npx -y westlake-drawer-mcp
```
</details>

<details>
<summary>Codex CLI</summary>

```bash
codex mcp add westlake-drawer -- npx -y westlake-drawer-mcp
```
</details>

## Data source and caching

The server fetches two public JSON files from the Westlake Drawer mirror at `https://westlake-drawer.betasdc.duckdns.org` (the self-hosted deployment of the GitHub Pages site):

- `search-index.json` — the resource index
- `paths.json` — the curated learning paths

Resolution order per file: **remote → local cache (6 h TTL, ETag revalidation, stale-while-revalidate) → bundled snapshot**. If the network is down or a file is not published yet, the server still starts with cached or bundled data and says where each file came from. Data files are validated after every load; a malformed payload can never reach the tools.

Check your setup:

```bash
npx -y westlake-drawer-mcp doctor
```

## Configuration

| Environment variable | Default | Meaning |
| --- | --- | --- |
| `WD_DATA_ORIGIN` | `https://westlake-drawer.betasdc.duckdns.org` | Where to fetch the data files |
| `WD_DATA_DIR` | — | Serve data files from a local directory instead (offline) |
| `WD_CACHE_DIR` | per-OS user cache | Cache directory |
| `WD_DATA_TTL` | `21600` | Cache TTL in seconds (`0` = revalidate every start) |
| `WD_FETCH_TIMEOUT_MS` | `5000` | Remote fetch timeout |
| `WD_OFFLINE` | — | `1` = never touch the network |
| `WD_SITE_ORIGIN` | `https://westlake-drawer.github.io` | Origin used for resource URLs in tool output |
| `WD_LOG` | — | `debug` = verbose stderr logging |

See [docs/configuration.md](docs/configuration.md) and [docs/data-source.md](docs/data-source.md).

## Optional: run over HTTP

Besides the default stdio mode, the server can expose a stateless Streamable HTTP endpoint (e.g. for remote agents):

```bash
npx -y westlake-drawer-mcp --http --port 8787 --token s3cret
# endpoint: http://127.0.0.1:8787/mcp
```

## Privacy

It reads only the two public data files described above, caches them locally, and sends nothing anywhere else. No API keys, no telemetry, no logs of tool usage.

## Development

```bash
npm install
npm run build        # tsc -> dist/
npm test             # offline unit + integration tests
npm run lint         # tsc --noEmit + eslint
npm run doctor       # after build: check config and data source health
```

## License

Code: [MIT](LICENSE). The bundled data snapshot is public site metadata from Westlake Drawer; see [DATA_LICENSE.md](DATA_LICENSE.md).
