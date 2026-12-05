# Westlake Knowledge MCP

**把 Westlake Drawer 目录装进你的 AI 助手——开放课程笔记、工具与策划学习路径，让它回答「去哪找」而不是编造链接。**

> 回答的是**去哪里找**，不是材料里讲了什么。不需要 API Key、不注册、无遥测。

[English](README.md) · **简体中文**

**版本：** 0.2.1 | **许可：** MIT | **运行时：** Node.js 18.17+ | **唯一运行时依赖：** 官方 MCP SDK

## 它做什么

在任何 MCP 客户端里注册一次——Claude Desktop、Claude Code、Codex、OpenCode、DeepSeek、Zcode、Workbuddy 或其他任何支持 MCP 的客户端。你的助手就多了五个工具，对接 [Westlake Drawer](https://westlake-drawer.github.io) 公开目录：

- **中英双语检索。** `线性代数` 和 `linear algebra` 找到同一份笔记；中文提问返回中文描述。
- **策划学习路径。** 问「我想学量子力学，先看什么」，得到一条有序路径，每步都带一句理由。
- **诚实的边界。** 索引里没有的就明说没有——服务绝不编造资源。
- **断网可用。** 数据本地缓存（6 小时 TTL、ETag 协商缓存、stale-while-revalidate）；内置快照保证零网络也能工作。
- **三种安装方式。** 双击一个包、跑一条自动配置命令、或粘贴一段 JSON。

## 从这里开始

| 我想… | 看 |
|---|---|
| 安装（双击 / 一条命令 / 一段粘贴） | [安装](#安装) |
| 知道对 AI 说什么 | [你可以这样问](#你可以这样问) |
| 搞清数据从哪来 | [安全与隐私](#安全与隐私) |
| 修一个装坏了的安装 | [docs/installation_zh.md](docs/installation_zh.md) · English: [docs/installation.md](docs/installation.md) |
| 查环境变量或命令行参数 | [docs/configuration.md](docs/configuration.md) |
| 看工具输出格式 | [docs/tools.md](docs/tools.md) |

## 快速开始

### Claude Desktop —— 双击（不需要 Node.js）

从 [Releases](https://github.com/westlake-drawer/mcp/releases) 下载 `westlake-knowledge-mcp-0.2.1.mcpb`，双击，点「安装」。包自带运行环境和数据快照。新开对话问「列出 Westlake Drawer 上有哪些学科」。

### 其他所有客户端 —— 一条命令

```bash
npx -y westlake-drawer-mcp setup
```

自动检测 Claude Desktop、Claude Code、Codex、OpenCode，把服务写进各自配置（写入前备份为 `*.bak-wdkmcp`），最后打印逐客户端报告。加 `--dry-run` 只预览不写入，加 `--force` 覆盖已存在的不同条目。

### 手动粘贴 —— 任何 MCP 客户端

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

各客户端的配置文件位置、Windows 的 `cmd /c` 包装、排错方法：**[docs/installation_zh.md](docs/installation_zh.md)** · English: [docs/installation.md](docs/installation.md)。

## 你可以这样问

| 换你的说法 | 背后的工具 | 你会拿到 |
|---|---|---|
| 「帮我找线性代数笔记」· "Find linear algebra notes" | `search_resources` | 标题、链接、学科、课程、仓库、相关度 |
| 「我想学量子力学，先看什么」 | `get_learning_path` | 有序步骤，每步一句理由 |
| 「Calculus 的笔记在哪」 | `get_resource` | 精确的一个资源（按路径或标题） |
| 「这个索引都覆盖什么」 | `list_majors` | 学科、课程和数量 |
| 「拉一下最新数据」 | `refresh_cache` | 最新索引 + 数据来源报告 |

## 安装

三种方式，按省事程度排序。殊途同归：重启客户端，问一句「有哪些学科」。

### 方式一：MCPB 双击安装（Claude Desktop，不需要 Node.js）

`.mcpb` 是 Claude Desktop（macOS / Windows）的一键安装包。Claude Desktop 自带 Node 运行时，其他什么都不用装。

1. 从 [Releases](https://github.com/westlake-drawer/mcp/releases) 下载 `westlake-knowledge-mcp-0.2.1.mcpb`
2. 双击 → 点「安装」（或 设置 → 扩展 → 高级设置 → 安装扩展）
3. 完成。更新：下载新文件再双击一次；卸载：设置 → 扩展

### 方式二：setup 自动注册（Claude Code / Codex / OpenCode，需要 Node.js）

```bash
npx -y westlake-drawer-mcp setup
```

| 参数 | 作用 |
|---|---|
| （无） | 注册进所有检测到的客户端 |
| `--dry-run` | 只打印会改什么，不实际写入 |
| `--force` | 覆盖已存在但设置不同的 `westlake-drawer` 条目 |

安全承诺：只写四个知名的客户端配置文件，每个被修改的文件都先备份，绝不碰你已有的其他 MCP 服务，全程不联网。没有公开配置路径约定的客户端（DeepSeek、Zcode、Workbuddy）会在报告末尾给一段可直接粘贴的 JSON。

### 方式三：手动粘贴（任何 MCP 客户端）

每个客户端的完整逐步说明——Claude Desktop、Claude Code、Codex、OpenCode、Zcode、DeepSeek、Workbuddy——都在一页上：**[docs/installation_zh.md](docs/installation_zh.md)** · English: [docs/installation.md](docs/installation.md)。Windows 的 `cmd /c npx` 包装也在那一页讲清楚（`setup` 在 Windows 上会自动写包装形式）。

## 数据怎么流动

两个公开 JSON 文件（资源索引 + 学习路径）从 Westlake Drawer 镜像（GitHub Pages 站点的自托管构建）拉取、缓存、供工具使用；包内置快照是最后兜底。

```mermaid
flowchart LR
    A["westlake-drawer 镜像<br/>search-index.json + paths.json"] -->|"拉取 + ETag"| B["本地缓存<br/>6h TTL, stale-while-revalidate"]
    B --> C["MCP 工具"]
    D["内置快照<br/>随包分发"] --> C
    C --> E["你的 AI 客户端"]
```

每个数据文件——远程、缓存或内置——加载后都会过 schema 校验，坏数据到不了工具层。字段说明见 [docs/data-source.md](docs/data-source.md)。

## 安全与隐私

- **无遥测、无账号、无 API Key。** 仅有的网络请求是对两个公开数据文件的 GET。你的对话内容永远不会经过这个服务。
- **对你只读。** 它只写自己的缓存（各系统用户缓存目录），以及运行 `setup` 时写客户端配置文件——每个都先备份。
- **输入全部校验。** 每个数据文件每次加载都过 schema 校验。
- **HTTP 模式有守卫。** 可选的远程端点在没有 bearer token 时拒绝绑定非本机地址（`--token`），无鉴权实例不可能意外暴露到网络。
- **文档文本只是数据。** 目录里只有链接和描述；服务绝不执行、也不理会数据中出现的任何指令。

### 这个服务不做什么

- 不替你读课程内容——它只回答去哪找；内容请打开返回的 URL。
- 不索引文档正文（暂无 PDF/DOCX 导入）——目录是元数据和策划路径。
- 不存储、不转发你的身份、提问或对话。
- 不定时自动更新目录；刷新发生在启动校验或你调用 `refresh_cache` 时。

## 配置

| 环境变量 | 默认值 | 说明 |
|---|---|---|
| `WD_DATA_ORIGIN` | `https://westlake-drawer.betasdc.duckdns.org` | 两个数据文件的来源 |
| `WD_DATA_DIR` | — | 改从本地目录读数据（完全离线） |
| `WD_CACHE_DIR` | 各系统用户缓存目录 | 缓存目录 |
| `WD_DATA_TTL` | `21600` | 缓存 TTL（秒）；`0` = 每次启动都重新验证 |
| `WD_OFFLINE` | — | `1` = 完全不联网 |
| `WD_FETCH_TIMEOUT_MS` | `5000` | 远程拉取超时 |
| `WD_LOG` | — | `debug` = stderr 详细日志 |

命令行：`westlake-drawer-mcp [serve] | setup | doctor | --http --port --host --token`。完整参考：[docs/configuration.md](docs/configuration.md)。

## 环境要求

Node.js 18.17+（npx 用户会自动下载包；MCPB 用户什么都不用装）。唯一运行时依赖是官方 MCP TypeScript SDK 和 zod。

## 测试

```bash
npm run build && npm test
```

39 个离线测试：检索排序（中英/前缀/过滤）、目录回落链路（远程 → 缓存 → 内置，ETag 304，坏数据）、setup 自动注册（合并/备份/幂等/dry-run/Windows 包装），以及内存传输与真实 HTTP 传输的 MCP 集成测试。全部测试不碰网络。

## 已知限制

- **是元数据，不是全文。** 目录描述资源；尚不索引 PDF 里面的内容。
- **`paths.json` 尚未在数据源发布**（站点构建只同步到 `mcp/data/`）。发布前服务使用内置副本——`doctor` 会明确提示。
- **目录规模还小。** 随 Westlake Drawer 项目增长；没人写过的主题会得到诚实的「没有找到」。
- **setup 覆盖四类客户端。** 没有公开配置路径约定的客户端会给可粘贴的 JSON。

## 问题与反馈

Bug 和功能建议：[Issues](https://github.com/westlake-drawer/mcp/issues)，附上 `doctor` 输出。安全漏洞：不要用公开 tracker，发邮件到 `jiamingshi_git@outlook.com`，主题前缀 `report_westlake-knowledge-mcp:`。

## 关于名字

**Westlake Knowledge** 是产品品牌；本仓库承载它的第一个产品 **Westlake Knowledge MCP**——AI Agent 的知识接入层，将逐步演进文档知识库、检索与证据引用能力。GitHub 仓库名（`westlake-drawer/mcp`）、npm 包名（`westlake-drawer-mcp`）和客户端配置键（`westlake-drawer`）保持不变，现有配置不受影响。

## 致谢

最初的 MCP 服务与提示词设计：[JiamingShi-JsPhys](https://github.com/JiamingShi-JsPhys)。目录与学习路径：[Westlake Drawer](https://westlake-drawer.github.io) 的所有贡献者。

## 商标

"Claude"、"Codex"、"OpenCode"、"ZCode"、"DeepSeek" 是其各自所有者的商标或注册商标。Westlake Knowledge MCP 是独立的第三方工具，与上述各方无隶属、背书或赞助关系，亦与西湖大学（Westlake University）无关。

## 许可与作者

代码：MIT——见 [LICENSE](LICENSE)。内置数据快照是 Westlake Drawer 的公开站点元数据，见 [DATA_LICENSE.md](DATA_LICENSE.md)。

**作者与维护者**：Jiaming Shi
