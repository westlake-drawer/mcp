# Data source

The server reads two public JSON files. Both follow the format produced by the
[Westlake Drawer site](https://github.com/westlake-drawer/notes-index) build.

| File | Content |
| --- | --- |
| `search-index.json` | `{generatedAt, entries: [...]}` — every note and tool page with `title`, `url`, `subject`, `course`, `kind`, `group`, `repo`, `description`, `descriptionZh` |
| `paths.json` | `{paths: [...]}` — curated learning paths with `id`, `title`, `titleZh`, `keywords` (English + Chinese), `summary`, and ordered `steps: [{url, why}]` |

## Default origin

```
https://westlake-drawer.betasdc.duckdns.org
```

This is the self-hosted deployment of the GitHub Pages site and serves the same
build output. The server fetches:

- `{origin}/search-index.json`
- `{origin}/paths.json`

Override with `WD_DATA_ORIGIN`, or point `WD_DATA_DIR` at a local directory
containing the two files to run fully offline.

## Current publication status (2026-12-05)

| File | Status |
| --- | --- |
| `search-index.json` | ✅ live at the origin (built into the site from `static/`) |
| `paths.json` | ✅ live at the origin (the site build copies it to `static/`) |

## Resolution order and caching

Per file:

1. **`WD_DATA_DIR` mode** — read from the local directory, no network, no cache.
2. **Fresh cache** (age < `WD_DATA_TTL`, default 6 h) — served immediately; no network.
3. **Stale cache** — served immediately while a background refresh revalidates
   (stale-while-revalidate). Startup is never blocked by the network.
4. **No cache** — blocking fetch (timeout `WD_FETCH_TIMEOUT_MS`), then cache, then bundled.
5. **Bundled snapshot** — the `data/` directory shipped with the package.

Conditional requests: the stored `ETag` is sent as `If-None-Match`; a `304`
response refreshes the cache timestamp without re-downloading the body.
Serve-side caching headers on the origin are respected.

Every payload (remote, cached, or bundled) is validated against the schema in
`src/schema.ts`; an invalid file is treated as a failed fetch and the next
fallback is used.

## Serving the files yourself

Any static file server works. The origin currently runs nginx, which already
provides `ETag` / `Last-Modified`. If you deploy fresh, make sure JSON is
served as `application/json` and allow cross-origin GETs if browsers (not just
servers) will read it:

```nginx
location ~ ^/(search-index|paths)\.json$ {
    types { } default_type application/json;
    add_header Access-Control-Allow-Origin *;
}
```

The MCP server itself only needs plain GET access — no CORS required.
