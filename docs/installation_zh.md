# 详细安装指南

[← 返回 README](../README_zh.md) · English: [Installation guide](installation.md)

本指南把每种安装方式拆成一步一步。选你用的客户端，照着做就行。

## 目录

1. [准备：安装 Node.js](#1-准备安装-nodejs)
2. [一键：MCPB 双击安装（Claude Desktop）](#2-一键mcpb-双击安装claude-desktop)
3. [一键：setup 自动注册（Claude Code / Codex / OpenCode）](#3-一键setup-自动注册claude-code--codex--opencode)
4. [Claude Desktop 手动配置](#4-claude-desktop-手动配置)
5. [Claude Code（终端）](#5-claude-code终端)
6. [Codex CLI](#6-codex-cli)
7. [OpenCode](#7-opencode)
8. [Zcode / DeepSeek（DSH）/ Workbuddy / 其他 MCP 客户端](#8-zcode--deepseekdsh--workbuddy--其他-mcp-客户端)
9. [验证安装](#9-验证安装)
10. [Windows 专门注意](#10-windows-专门注意)
11. [更新与卸载](#11-更新与卸载)
12. [进阶：远程 HTTP 模式](#12-进阶远程-http-模式)
13. [故障排查](#13-故障排查)

---

## 1. 准备：安装 Node.js

> 走[第 2 节](#2-一键mcpb-双击安装claude-desktop) MCPB 路线的 Claude Desktop 用户**可以跳过本节**——.mcpb 包自带运行环境。

本服务需要 Node.js **18.17 或更新**版本（v20 / v22 / v24 都可以）。Node.js 就像一个普通的免费软件，装一次即可，npm 和 npx 会一并装好（它们是 Node.js 自带的，不用单独装）。

1. 打开 [https://nodejs.org](https://nodejs.org)
2. 下载 **LTS** 版（页面上带绿色标签的那个）
3. 双击安装包，一路「下一步」，不需要改任何选项
4. **关闭所有已打开的终端和 AI 客户端**（重要：它们要重新读取 PATH）
5. 重新打开终端，输入 `node --version`，应显示 `v18.17.0` 或更高

已经装过？版本太旧（低于 18.17）就去 nodejs.org 下载新版覆盖安装。

**不需要**：Python、pip、编译器、Docker——本服务是纯 Node.js 项目，零额外依赖。

## 2. 一键：MCPB 双击安装（Claude Desktop）

最省事的方式：双击一个文件，完成。**不需要 Node.js，不需要改任何配置。**

1. 打开 [github.com/westlake-drawer/mcp/releases](https://github.com/westlake-drawer/mcp/releases)
2. 在最新版本里下载 `westlake-knowledge-mcp-x.y.z.mcpb`（x.y.z 是版本号）
3. **双击**下载的文件。Claude Desktop 会弹出安装确认框，点 **安装**
   - 如果双击没有反应：打开 Claude Desktop → 设置（⚙️）→ **扩展** → **高级设置** → **安装扩展…**，选中刚才下载的文件
4. 安装完成后，新开一个对话，点输入框旁的 🔨/🧩 图标，应能看到 `search_resources` 等 5 个工具

**说明**：

- `.mcpb` 包自带 Node 运行环境（Claude Desktop 内置）和数据快照，断网也能用
- **更新**：下载新版 `.mcpb` 再双击安装一次即可，配置会保留
- **卸载**：Claude Desktop → 设置 → 扩展 → 找到 Westlake Knowledge MCP → 卸载
- 该方式仅适用于 Claude Desktop（macOS / Windows）。其他客户端请用[第 3 节](#3-一键setup-自动注册claude-code--codex--opencode)或后面的手动方式

## 3. 一键：setup 自动注册（Claude Code / Codex / OpenCode）

一条命令，自动把你机器上**检测到的**客户端全部配置好：

```bash
npx -y westlake-drawer-mcp setup
```

**它做什么**：

1. 逐个检测四类客户端（按客户端目录判断，装过就能检测到，哪怕从没配置过 MCP）：
   - Claude Desktop（`claude_desktop_config.json`）
   - Claude Code（`~/.claude.json`）
   - Codex CLI（`~/.codex/config.toml`）
   - OpenCode（`~/.config/opencode/opencode.json`）
2. 对每个检测到的客户端，把 `westlake-drawer` 服务写进它的配置
3. **写之前自动备份**：原文件复制为 `原文件名.bak-wdkmcp`，想回滚改回来就行
4. 打印总结报告，每个客户端一行：`✓ 已注册` / `✓ 本来就有` / `⚠ 已有条目但设置不同（跳过）` / `– 未检测到`

**三个有用的开关**：

```bash
npx -y westlake-drawer-mcp setup --dry-run   # 预览模式：只打印会改什么，不实际写入
npx -y westlake-drawer-mcp setup --force     # 覆盖已存在但设置不同的条目
npx -y westlake-drawer-mcp setup --dry-run --force   # 预览覆盖效果
```

**安全边界**（这条命令的承诺）：

- 只写上面列出的四个配置文件，别的一个字节都不碰
- 绝不删除、绝不改写你已有的其他 MCP 服务条目
- 不联网、不上报任何数据、不打印配置文件内容

**DeepSeek / Zcode / Workbuddy 等客户端**：它们的配置路径没有公开约定，setup 检测不到，会在报告末尾给出一段 JSON 让你手动粘贴（见[第 8 节](#8-zcode--deepseekdsh--workbuddy--其他-mcp-客户端)）。

## 4. Claude Desktop 手动配置

> 上面第 2 节的双击安装更简单，本节是手动兜底。

1. 打开 Claude Desktop
2. 点左下角 **设置**（⚙️）→ **开发者**
3. 点 **编辑配置** —— 会弹出一个文件夹窗口
4. 在这个文件夹里找到 `claude_desktop_config.json`，用记事本（或 VS Code）打开
5. 粘贴以下内容：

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

   **如果文件里已经有别的 MCP 服务**（`"mcpServers": {` 里面不是空的），只把 `"westlake-drawer": { ... }` 那一块合并进去，注意逗号：

   ```json
   {
     "mcpServers": {
       "已有的服务名": { "..." : "..." },
       "westlake-drawer": {
         "command": "npx",
         "args": ["-y", "westlake-drawer-mcp"]
       }
     }
   }
   ```

6. 保存文件
7. **完全退出 Claude**：Windows 右下角托盘图标右键 → 退出；macOS Dock 图标右键 → 退出（⌘Q）
8. 重新打开 Claude，新对话里点输入框旁的 🔨/🧩 图标，应能看到 `westlake-drawer` 的工具

**Windows 上如果报「找不到 npx」**：把配置改成 cmd 包装（见[第 10 节](#10-windows-专门注意)）。

## 5. Claude Code（终端）

一条命令，全局生效（任何项目里都能用）：

```bash
claude mcp add --scope user westlake-drawer -- npx -y westlake-drawer-mcp
```

想只在当前项目生效，把 `--scope user` 去掉。

验证：`claude mcp list` 应列出 `westlake-drawer`。

也可以手动编辑配置文件（等效）：`~/.claude.json`（Windows: `C:\Users\你\.claude.json`），在 `mcpServers` 里加：

```json
"westlake-drawer": {
  "type": "stdio",
  "command": "npx",
  "args": ["-y", "westlake-drawer-mcp"]
}
```

## 6. Codex CLI

方式一（推荐），终端一条命令：

```bash
codex mcp add westlake-drawer -- npx -y westlake-drawer-mcp
```

方式二，手动编辑 `~/.codex/config.toml`（Windows: `C:\Users\你\.codex\config.toml`），加一段：

```toml
[mcp_servers.westlake-drawer]
command = "npx"
args = ["-y", "westlake-drawer-mcp"]
```

Windows 上若 npx 报错，改用：

```toml
[mcp_servers.westlake-drawer]
command = "cmd"
args = ["/c", "npx", "-y", "westlake-drawer-mcp"]
```

## 7. OpenCode

编辑 `opencode.json`：

- 全局配置：`~/.config/opencode/opencode.json`（Windows: `C:\Users\你\.config\opencode\opencode.json`）
- 或仅当前项目：项目根目录新建 `opencode.json`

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

注意 OpenCode 用的是 `mcp` 键和 `type: "local"` + 命令**数组**的写法，与其他客户端不同。

## 8. Zcode / DeepSeek（DSH）/ Workbuddy / 其他 MCP 客户端

这些客户端都用同一个标准格式（`mcpServers`）。找到客户端设置里的 **MCP / MCP Servers / 工具** 相关入口：

- 有「编辑 JSON」或「添加自定义 MCP 服务器」入口的，粘贴：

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

- 有的客户端要你填表单（Name / Command / Args），按这个填：
  - **Name**：`westlake-drawer`
  - **Command**：`npx`
  - **Args**：`-y westlake-drawer-mcp`（有的要拆成 `-y` 和 `westlake-drawer-mcp` 两行）

保存后重启客户端生效。

## 9. 验证安装

**方法一（最简单）**：对 AI 说

> 列出 Westlake Drawer 上有哪些学科

AI 应调用 `list_majors` 并列出 Mathematics（数学）、Physics（物理）、Chemistry（化学）等。

**方法二（终端）**：

```bash
npx -y westlake-drawer-mcp doctor
```

会打印配置摘要和数据源健康状态（`search-index.json` 应为 `[ok]`；`paths.json` 若显示 `[warn] 404` 属正常——该文件在站点侧尚未发布，服务会自动用内置数据，不影响使用）。

## 10. Windows 专门注意

Windows 上 `npx` 实际是 `npx.cmd`，个别客户端直接拉不起来。现象是客户端里这个 MCP 一直显示连接失败/超时。解决办法——用 cmd 包装：

JSON 类客户端（Claude Desktop、DeepSeek、Zcode、Workbuddy…）：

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

TOML 类客户端（Codex）：

```toml
[mcp_servers.westlake-drawer]
command = "cmd"
args = ["/c", "npx", "-y", "westlake-drawer-mcp"]
```

数组类客户端（OpenCode）：`["cmd", "/c", "npx", "-y", "westlake-drawer-mcp"]`。

> 提示：`setup` 命令在 Windows 上写入配置时会**自动**使用 cmd 包装，无需手动处理。

## 11. 更新与卸载

**更新**（npx 用户）：

```bash
npx -y westlake-drawer-mcp@latest
```

日常用 `npx -y westlake-drawer-mcp` 也会自动检查并使用最新版；想固定版本就把包名写成 `westlake-drawer-mcp@0.2.1`。

**MCPB 用户**：下载新版 `.mcpb` 双击重装即可。

**卸载**：

- 手动配置的：把客户端配置里 `westlake-drawer` 那一块删掉、重启客户端
- MCPB 安装的：Claude Desktop → 设置 → 扩展 → 卸载
- 本地缓存（数据文件缓存）不想要了就删缓存目录：
  - Windows: `%LOCALAPPDATA%\westlake-drawer-mcp\cache`
  - macOS: `~/Library/Caches/westlake-drawer-mcp`
  - Linux: `~/.cache/westlake-drawer-mcp`

全局安装过的话再执行 `npm uninstall -g westlake-drawer-mcp`。

**setup 改坏了配置想回滚？** 每个被修改的配置文件旁边都有 `.bak-wdkmcp` 备份，把备份复制回原文件名即可。

## 12. 进阶：远程 HTTP 模式

默认的 stdio 模式只在你自己机器上运行。如果你想让**多台设备或远程 Agent** 共用同一个实例，可以起 HTTP 服务：

```bash
npx -y westlake-drawer-mcp --http --port 8787 --token 我的秘密token
```

- 端点：`http://127.0.0.1:8787/mcp`（Streamable HTTP）
- `--token` 必填的安全规则：绑定到 `127.0.0.1`/`localhost` 以外的地址（例如 `--host 0.0.0.0`）时，**不带 token 会拒绝启动**——这是防止把无鉴权的服务暴露到公网
- 支持 Streamable HTTP 的客户端把 URL 指向 `http://主机:8787/mcp`，Header 加 `Authorization: Bearer 我的秘密token`

## 13. 故障排查

| 现象 | 原因与解法 |
| --- | --- |
| `'npx' 不是内部或外部命令` | Node.js 没装或 PATH 未刷新。重开终端；GUI 客户端要整个重启 |
| 提示 Node 版本不支持 | 升级 Node.js 到 18.17+（覆盖安装即可） |
| Claude Desktop 看不到工具 | JSON 逗号错误 / 没有完全退出重启 / Windows 需要 cmd 包装。或者干脆改用第 2 节的 MCPB 安装，绕开全部配置问题 |
| 双击 `.mcpb` 没反应 | Claude Desktop 版本太旧（升级到最新版），或用 设置 → 扩展 → 安装扩展 手动选文件 |
| 首次调用卡 5–10 秒 | 正常：首次运行在联网拉数据并建立缓存，之后秒回 |
| 日志里出现 `HTTP 404 for .../paths.json` | 正常：站点侧尚未发布该文件，自动使用内置快照 |
| 完全断网还能用吗 | 能：内置快照兜底；也可设 `WD_OFFLINE=1` 明确禁网 |
| 想看详细日志 | 启动前设环境变量 `WD_LOG=debug`，日志走 stderr，不污染协议 |
| 修改配置后没生效 | 绝大多数客户端要**完全重启**才重新加载 MCP 配置 |

还有问题？去 [github.com/westlake-drawer/mcp/issues](https://github.com/westlake-drawer/mcp/issues) 提一个 issue，附上 `doctor` 的输出。
