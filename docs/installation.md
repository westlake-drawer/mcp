# Installation guide

[← Back to README](../README.md) · 简体中文：[详细安装指南](installation_zh.md)

Step-by-step instructions for every supported client. Pick yours and follow along.

## Contents

1. [Prerequisite: install Node.js](#1-prerequisite-install-nodejs)
2. [One-click: MCPB double-click install (Claude Desktop)](#2-one-click-mcpb-double-click-install-claude-desktop)
3. [One command: setup auto-registration (Claude Code / Codex / OpenCode)](#3-one-command-setup-auto-registration-claude-code--codex--opencode)
4. [Claude Desktop manual setup](#4-claude-desktop-manual-setup)
5. [Claude Code (terminal)](#5-claude-code-terminal)
6. [Codex CLI](#6-codex-cli)
7. [OpenCode](#7-opencode)
8. [Zcode / DeepSeek (DSH) / Workbuddy / other MCP clients](#8-zcode--deepseek-dsh--workbuddy--other-mcp-clients)
9. [Verify the installation](#9-verify-the-installation)
10. [Windows notes](#10-windows-notes)
11. [Update & uninstall](#11-update--uninstall)
12. [Advanced: remote HTTP mode](#12-advanced-remote-http-mode)
13. [Troubleshooting](#13-troubleshooting)

---

## 1. Prerequisite: install Node.js

> Claude Desktop users taking the [MCPB route (section 2)](#2-one-click-mcpb-double-click-install-claude-desktop) can **skip this section** — the .mcpb bundle ships its own runtime.

The server needs Node.js **18.17 or newer** (v20 / v22 / v24 all work). Node.js is a free, ordinary desktop application — install it once. npm and npx come bundled with it automatically.

1. Open [https://nodejs.org](https://nodejs.org)
2. Download the **LTS** version
3. Run the installer, keep clicking Next — no options need changing
4. **Close all open terminals and AI clients** (important: they must re-read PATH)
5. Reopen a terminal, run `node --version` — you should see `v18.17.0` or newer

Already installed but older than 18.17? Download the current LTS from nodejs.org and install over it.

**Not needed**: Python, pip, compilers, Docker — this is a pure Node.js project with zero extra dependencies.

## 2. One-click: MCPB double-click install (Claude Desktop)

The easiest route: double-click one file, done. **No Node.js, no config editing.**

1. Open [github.com/westlake-drawer/mcp/releases](https://github.com/westlake-drawer/mcp/releases)
2. Download `westlake-knowledge-mcp-x.y.z.mcpb` from the latest release (x.y.z is the version)
3. **Double-click** the file. Claude Desktop shows an install dialog — click **Install**
   - If double-clicking does nothing: open Claude Desktop → Settings → **Extensions** → **Advanced settings** → **Install extension…** and pick the downloaded file
4. Open a new conversation; the tools icon near the input box should list the 5 tools (`search_resources`, …)

**Notes**:

- The `.mcpb` bundle carries its own runtime (Claude Desktop's built-in Node) and a data snapshot, so it works offline
- **Update**: download the new `.mcpb` and double-click it again; your settings are preserved
- **Uninstall**: Claude Desktop → Settings → Extensions → Westlake Knowledge MCP → Uninstall
- This route only covers Claude Desktop (macOS / Windows). Other clients: use [section 3](#3-one-command-setup-auto-registration-claude-code--codex--opencode) or the manual sections below

## 3. One command: setup auto-registration (Claude Code / Codex / OpenCode)

One command configures every client **detected** on your machine:

```bash
npx -y westlake-drawer-mcp setup
```

**What it does**:

1. Detects four client types (by their app directories, so freshly installed clients without any MCP config are still found):
   - Claude Desktop (`claude_desktop_config.json`)
   - Claude Code (`~/.claude.json`)
   - Codex CLI (`~/.codex/config.toml`)
   - OpenCode (`~/.config/opencode/opencode.json`)
2. Writes the `westlake-drawer` server into each detected client's config
3. **Backs up before writing**: the original file is copied to `<file>.bak-wdkmcp` — restore it to roll back
4. Prints a summary, one line per client: `✓ registered` / `✓ already registered` / `⚠ existing entry differs (skipped)` / `– not detected`

**Three useful flags**:

```bash
npx -y westlake-drawer-mcp setup --dry-run   # preview: print what would change, write nothing
npx -y westlake-drawer-mcp setup --force     # overwrite existing entries with different settings
npx -y westlake-drawer-mcp setup --dry-run --force   # preview the overwrite
```

**Safety promises**:

- Writes ONLY the four config files listed above — nothing else is touched
- Never deletes or rewrites your other MCP servers' entries
- No network access, no telemetry, never prints config file contents

**DeepSeek / Zcode / Workbuddy etc.**: their config paths have no public convention, so setup cannot configure them; it prints a JSON block for manual pasting (see [section 8](#8-zcode--deepseek-dsh--workbuddy--other-mcp-clients)).

## 4. Claude Desktop manual setup

> The double-click install in [section 2](#2-one-click-mcpb-double-click-install-claude-desktop) is easier; this is the manual fallback.

1. Open Claude Desktop
2. Click **Settings** (⚙️) → **Developer**
3. Click **Edit Config** — a folder window opens
4. Open `claude_desktop_config.json` in a text editor
5. Paste:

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

   **If the file already contains other MCP servers**, merge only the `"westlake-drawer": { ... }` block inside the existing `"mcpServers"`, watching the commas.

6. Save the file
7. **Fully quit Claude**: Windows — tray icon right-click → Quit; macOS — Dock icon right-click → Quit (⌘Q)
8. Reopen Claude; in a new conversation, the tools icon near the input box should list the `westlake-drawer` tools

**If Windows reports "npx not found"**: wrap the command with cmd (see [section 10](#10-windows-notes)).

## 5. Claude Code (terminal)

One command, available in every project (user scope):

```bash
claude mcp add --scope user westlake-drawer -- npx -y westlake-drawer-mcp
```

Drop `--scope user` to enable it only for the current project.

Verify with `claude mcp list`.

Manual equivalent — edit `~/.claude.json` (Windows: `C:\Users\you\.claude.json`), inside `mcpServers`:

```json
"westlake-drawer": {
  "type": "stdio",
  "command": "npx",
  "args": ["-y", "westlake-drawer-mcp"]
}
```

## 6. Codex CLI

Option 1 (recommended), one terminal command:

```bash
codex mcp add westlake-drawer -- npx -y westlake-drawer-mcp
```

Option 2, edit `~/.codex/config.toml` (Windows: `C:\Users\you\.codex\config.toml`):

```toml
[mcp_servers.westlake-drawer]
command = "npx"
args = ["-y", "westlake-drawer-mcp"]
```

On Windows, if npx fails, use the cmd wrapper:

```toml
[mcp_servers.westlake-drawer]
command = "cmd"
args = ["/c", "npx", "-y", "westlake-drawer-mcp"]
```

## 7. OpenCode

Edit `opencode.json`:

- Global: `~/.config/opencode/opencode.json` (Windows: `C:\Users\you\.config\opencode\opencode.json`)
- Or per project: `opencode.json` in the project root

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "westlake-drawer": {
      "type": "local",
      "command": ["npx", "-y", "westlake-drawer-mcp"],
      "enabled": true
    }
  }
}
```

Note OpenCode uses the `mcp` key with `type: "local"` and the command as an **array** — a different shape from other clients.

## 8. Zcode / DeepSeek (DSH) / Workbuddy / other MCP clients

These clients all understand the same standard shape (`mcpServers`). Find the **MCP / MCP Servers / Tools** section in the client's settings:

- If there is an "edit JSON" or "add custom MCP server" entry, paste:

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

- If the client shows a form (Name / Command / Args), fill in:
  - **Name**: `westlake-drawer`
  - **Command**: `npx`
  - **Args**: `-y westlake-drawer-mcp` (some clients want `-y` and `westlake-drawer-mcp` on separate lines)

Save and restart the client.

## 9. Verify the installation

**Method 1 (simplest)** — ask the AI:

> List the subjects on Westlake Drawer

It should call `list_majors` and return Mathematics, Physics, Chemistry, …

**Method 2 (terminal)**:

```bash
npx -y westlake-drawer-mcp doctor
```

This prints the effective configuration and data-source health (`search-index.json` should be `[ok]`; a `[warn] 404` on `paths.json` is expected — that file is not published on the origin yet and the server falls back to its bundled copy).

## 10. Windows notes

On Windows, `npx` is actually `npx.cmd`; some clients fail to spawn it directly (the MCP shows as connecting forever / timing out). Fix — wrap with cmd:

JSON-style clients (Claude Desktop, DeepSeek, Zcode, Workbuddy…):

```json
{
  "mcpServers": {
    "westlake-drawer": {
      "command": "cmd",
      "args": ["/c", "npx", "-y", "westlake-drawer-mcp"]
    }
  }
}
```

TOML-style clients (Codex):

```toml
[mcp_servers.westlake-drawer]
command = "cmd"
args = ["/c", "npx", "-y", "westlake-drawer-mcp"]
```

Array-style clients (OpenCode): `["cmd", "/c", "npx", "-y", "westlake-drawer-mcp"]`.

> Tip: `setup` writes the cmd wrapper automatically on Windows.

## 11. Update & uninstall

**Update** (npx users):

```bash
npx -y westlake-drawer-mcp@latest
```

Plain `npx -y westlake-drawer-mcp` also picks up the latest version automatically; pin a version by writing `westlake-drawer-mcp@0.2.1`.

**MCPB users**: download the new `.mcpb` and double-click it again.

**Uninstall**:

- Manual setups: delete the `westlake-drawer` block from your client's config and restart it
- MCPB installs: Claude Desktop → Settings → Extensions → Uninstall
- To also drop the local data cache, delete:
  - Windows: `%LOCALAPPDATA%\westlake-drawer-mcp\cache`
  - macOS: `~/Library/Caches/westlake-drawer-mcp`
  - Linux: `~/.cache/westlake-drawer-mcp`

If you installed globally, also run `npm uninstall -g westlake-drawer-mcp`.

**Need to roll back a `setup` change?** Every modified config file has a `.bak-wdkmcp` backup next to it — copy it back over the original.

## 12. Advanced: remote HTTP mode

The default stdio mode runs on your own machine. To share one instance across devices or remote agents, start the HTTP endpoint:

```bash
npx -y westlake-drawer-mcp --http --port 8787 --token my-secret-token
```

- Endpoint: `http://127.0.0.1:8787/mcp` (Streamable HTTP)
- Safety rule: binding to anything beyond `127.0.0.1`/`localhost` (e.g. `--host 0.0.0.0`) **refuses to start without a token** — this prevents accidentally exposing an unauthenticated endpoint
- Clients that support Streamable HTTP point at `http://host:8787/mcp` with header `Authorization: Bearer my-secret-token`

## 13. Troubleshooting

| Symptom | Cause & fix |
| --- | --- |
| `'npx' is not recognized` | Node.js missing or PATH not refreshed. Reopen the terminal; restart GUI clients entirely |
| Unsupported Node version warning | Upgrade to Node.js 18.17+ (install over the old one) |
| No tools in Claude Desktop | JSON comma error / not fully restarted / Windows needs the cmd wrapper. Or switch to the MCPB install (section 2) and skip config files entirely |
| Double-clicking `.mcpb` does nothing | Claude Desktop too old (update it), or use Settings → Extensions → Install extension and pick the file manually |
| First call takes 5–10 s | Normal: the first run fetches data and builds the cache; afterwards it is instant |
| Logs show `HTTP 404 for .../paths.json` | Expected: that file is not published on the origin yet; the bundled snapshot is used |
| Does it work fully offline? | Yes: a bundled snapshot is the last-resort fallback; set `WD_OFFLINE=1` to forbid all network access |
| Want verbose logs | Set `WD_LOG=debug` before launch; logs go to stderr, never into the protocol |
| Config changes not taking effect | Most clients only reload MCP configs after a **full restart** |

Still stuck? Open an issue at [github.com/westlake-drawer/mcp/issues](https://github.com/westlake-drawer/mcp/issues) with the `doctor` output attached.
