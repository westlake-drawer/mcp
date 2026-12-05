# Configuration

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `WD_DATA_ORIGIN` | `https://westlake-drawer.betasdc.duckdns.org` | Origin to fetch `search-index.json` and `paths.json` from |
| `WD_DATA_DIR` | — | Read the data files from this local directory instead of the network |
| `WD_CACHE_DIR` | Windows: `%LOCALAPPDATA%\westlake-drawer-mcp\cache` · macOS: `~/Library/Caches/westlake-drawer-mcp` · Linux: `$XDG_CACHE_HOME/westlake-drawer-mcp` | Cache location |
| `WD_DATA_TTL` | `21600` | Cache TTL in seconds; `0` forces revalidation on every start |
| `WD_FETCH_TIMEOUT_MS` | `5000` | Timeout for remote fetches |
| `WD_OFFLINE` | — | `1` disables all network access (cache/bundled only) |
| `WD_SITE_ORIGIN` | `https://westlake-drawer.github.io` | Origin used when building absolute resource URLs in tool output |
| `WD_LOG` | — | `debug` enables verbose stderr logging |
| `WD_HTTP_TOKEN` | — | Default bearer token for `--http` mode when `--token` is not given |

## CLI

```
westlake-drawer-mcp [serve]        Run on stdio (default; what MCP clients launch)
westlake-drawer-mcp --http         Serve stateless Streamable HTTP at /mcp
westlake-drawer-mcp doctor         Check configuration and data source health
  --port <n>      HTTP port (default 8787)
  --host <addr>   HTTP bind address (default 127.0.0.1)
  --token <t>     Require 'Authorization: Bearer <t>' in HTTP mode
  --version       Print version
  --help          Show help
```

Stdio rule: all MCP protocol output goes to stdout; every log line goes to
stderr. Nothing is written to stdout except JSON-RPC messages.

## Client configuration

### Claude Code

```bash
claude mcp add westlake-drawer -- npx -y westlake-drawer-mcp
```

### Codex CLI

```bash
codex mcp add westlake-drawer -- npx -y westlake-drawer-mcp
```

### Generic JSON (`mcpServers`)

```json
{
  "mcpServers": {
    "westlake-drawer": {
      "command": "npx",
      "args": ["-y", "westlake-drawer-mcp"],
      "env": {
        "WD_DATA_TTL": "21600"
      }
    }
  }
}
```

### Remote (HTTP mode)

Run once on a server you control:

```bash
westlake-drawer-mcp --http --host 0.0.0.0 --port 8787 --token <secret>
```

Then point a client that supports Streamable HTTP at `http://<host>:8787/mcp`
with `Authorization: Bearer <secret>`.

### Fully offline

```bash
WD_OFFLINE=1 npx -y westlake-drawer-mcp
# or serve your own copy of the two files:
WD_DATA_DIR=/path/to/data npx -y westlake-drawer-mcp
```

## Health check

```bash
npx -y westlake-drawer-mcp doctor
```

prints the effective configuration, probes both data files at the origin
(HTTP status + ETag), and notes that `paths.json` currently falls back to the
bundled snapshot until it is published on the site.
