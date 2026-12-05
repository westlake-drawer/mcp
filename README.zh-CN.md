# Westlake Drawer MCP

**让你的 AI Agent 接入 Westlake Drawer 资源索引与策划学习路径。**

一个独立的小型 MCP 服务器，只回答「去哪找」，不解释材料本身：西湖大学学生共享的开放课程笔记与工具索引，外加带步骤和理由的策划学习路径。不需要 API key，无遥测；模型始终在你这一侧。

本仓库是原 [Westlake Drawer](https://westlake-drawer.github.io/explore/assistants/) 站点仓库内 `mcp/` 目录的独立化版本。

## 工具

| 工具 | 功能 |
| --- | --- |
| `search_resources` | 字段加权检索：标题、课程、学科、描述、仓库。中英文均可（`"线性代数"`、`"linear algebra"`）。可选 `subject` / `course` / `kind` 过滤。 |
| `get_learning_path` | 按目标返回策划路径，如「数学基础」「quantum mechanics」「AI tools」。步骤有序，每步一行理由。 |
| `get_resource` | 按站点路径（`/notes/math/calculus/`）或标题取单个资源。 |
| `list_majors` | 列出索引覆盖的学科与课程及数量。 |
| `refresh_cache` | 立即从数据源重新拉取数据文件。 |

另外暴露：资源 `westlake-drawer://catalog` 与 `westlake-drawer://paths`（原始数据文件），提示词 `find_resources` / `plan_learning`。

## 安装

需要 Node.js 18.17+。

```bash
npx -y westlake-drawer-mcp
```

在客户端注册：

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

## 数据源与缓存

服务器从 Westlake Drawer 镜像 `https://westlake-drawer.betasdc.duckdns.org`（GitHub Pages 站点的自托管部署）拉取两个公开 JSON 文件：

- `search-index.json` — 资源索引
- `paths.json` — 策划学习路径

每个文件的解析顺序：**远程 → 本地缓存（6 小时 TTL，ETag 协商缓存，stale-while-revalidate）→ 内置快照**。断网或某个文件尚未发布时，服务器照常启动，并在报告中说明每个文件来自哪里。数据文件每次加载后都会校验格式，坏数据到不了工具层。

检查环境：

```bash
npx -y westlake-drawer-mcp doctor
```

## 配置

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `WD_DATA_ORIGIN` | `https://westlake-drawer.betasdc.duckdns.org` | 数据文件来源 |
| `WD_DATA_DIR` | — | 改为从本地目录读取数据文件（离线） |
| `WD_CACHE_DIR` | 各系统用户缓存目录 | 缓存目录 |
| `WD_DATA_TTL` | `21600` | 缓存 TTL（秒），`0` = 每次启动都重新验证 |
| `WD_FETCH_TIMEOUT_MS` | `5000` | 远程拉取超时 |
| `WD_OFFLINE` | — | `1` = 完全不联网 |
| `WD_SITE_ORIGIN` | `https://westlake-drawer.github.io` | 工具输出中资源 URL 的来源 |
| `WD_LOG` | — | `debug` = stderr 详细日志 |

详见 [docs/configuration.md](docs/configuration.md) 与 [docs/data-source.md](docs/data-source.md)。

## 可选：HTTP 模式

除了默认 stdio，还可以暴露无状态 Streamable HTTP 端点（供远程 Agent 使用）：

```bash
npx -y westlake-drawer-mcp --http --port 8787 --token s3cret
# 端点: http://127.0.0.1:8787/mcp
```

## 隐私

只读取上述两个公开数据文件并本地缓存，不向其他任何地方发送数据。无 API key、无遥测、不记录工具调用日志。

## 开发

```bash
npm install
npm run build        # tsc -> dist/
npm test             # 离线单测 + 集成测试
npm run lint         # tsc --noEmit + eslint
npm run doctor       # 构建后：检查配置与数据源健康
```

## 许可

代码：[MIT](LICENSE)。内置数据快照是 Westlake Drawer 的公开站点元数据，见 [DATA_LICENSE.md](DATA_LICENSE.md)。
