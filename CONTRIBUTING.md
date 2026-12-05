# Contributing

Thanks for helping improve Westlake Drawer MCP!

## Setup

```bash
npm install
npm run build
npm test
```

Tests are fully offline — they never touch the network. If your change needs
network behavior, inject a fake `fetchImpl` (see `tests/catalog.test.ts`).

## Ground rules

- Keep the dependency surface minimal: the only runtime dependencies should be
  the MCP SDK and zod.
- All MCP protocol output goes to stdout; logs go to stderr.
- Every data payload (remote, cached, bundled) must pass schema validation
  before it reaches a tool.
- The server answers **where to look**, not what the material says — don't add
  tools that fetch or explain content.
- Update `CHANGELOG.md` for user-visible changes.
- Run `npm run lint` before opening a PR.
