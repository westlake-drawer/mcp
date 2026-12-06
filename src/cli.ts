#!/usr/bin/env node
/**
 * Westlake Knowledge MCP (package: westlake-drawer-mcp) - command line entry.
 *
 *   westlake-drawer-mcp              Run the MCP server on stdio (default).
 *   westlake-drawer-mcp --http       Run a stateless Streamable HTTP endpoint at /mcp.
 *   westlake-drawer-mcp doctor       Check configuration and data source health.
 *   westlake-drawer-mcp --version    Print the version.
 *
 * All protocol output goes to stdout; logs go to stderr.
 */
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {Catalog, judgeHealth, type CatalogHealth} from './catalog.js';
import {DEFAULT_DATA_ORIGIN, loadConfig, type ResolvedConfig} from './config.js';
import {startHttpServer} from './http.js';
import {formatSetupReport, runSetup} from './setup.js';
import {createServer} from './server.js';
import {getVersion} from './version.js';

interface CliArgs {
  mode: 'stdio' | 'http' | 'doctor' | 'setup';
  http: boolean;
  port: number;
  host: string;
  token?: string;
  dryRun: boolean;
  force: boolean;
  help: boolean;
  version: boolean;
}

const HELP = `Westlake Knowledge MCP (package: westlake-drawer-mcp) v${getVersion()}

Give your AI agent knowledge tools: the Westlake Drawer resource index and
curated learning paths. It answers WHERE TO LOOK, not what the material says.

Usage:
  westlake-drawer-mcp [serve]        Run on stdio (default; what MCP clients launch).
  westlake-drawer-mcp setup          Auto-register into detected MCP clients
                                     (Claude Desktop, Claude Code, Codex, OpenCode).
  westlake-drawer-mcp --http         Serve stateless Streamable HTTP at /mcp.
  westlake-drawer-mcp doctor         Check configuration and data source health.

Options:
  --dry-run       setup: show what would be written, change nothing
  --force         setup: overwrite existing entries with different settings
  --port <n>      HTTP port (default 8787)
  --host <addr>   HTTP bind address (default 127.0.0.1; non-loopback requires --token)
  --token <t>     Require 'Authorization: Bearer <t>' in HTTP mode
  --version       Print version
  --help          This help

Environment:
  WD_DATA_ORIGIN       Data source origin (default ${DEFAULT_DATA_ORIGIN})
  WD_DATA_DIR          Serve data files from a local directory instead (offline)
  WD_CACHE_DIR         Cache directory (default: per-OS user cache)
  WD_DATA_TTL          Cache TTL in seconds (default 21600; 0 = revalidate every start)
  WD_FETCH_TIMEOUT_MS  Remote fetch timeout (default 5000)
  WD_OFFLINE=1         Never touch the network (cache/bundled data only)
  WD_SITE_ORIGIN       Origin used for resource URLs in tool output
  WD_LOG=debug         Verbose stderr logging
`;

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    mode: 'stdio',
    http: false,
    port: 8787,
    host: '127.0.0.1',
    dryRun: false,
    force: false,
    help: false,
    version: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    switch (arg) {
      case '--http':
        args.http = true;
        break;
      case '--dry-run':
        args.dryRun = true;
        break;
      case '--force':
        args.force = true;
        break;
      case '--port': {
        const value = Number(argv[++i]);
        if (Number.isInteger(value) && value > 0 && value < 65536) args.port = value;
        break;
      }
      case '--host':
        args.host = argv[++i] ?? args.host;
        break;
      case '--token':
        args.token = argv[++i];
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      case '--version':
      case '-v':
        args.version = true;
        break;
      case 'serve':
        break;
      case 'doctor':
        args.mode = 'doctor';
        break;
      case 'setup':
        args.mode = 'setup';
        break;
      default:
        throw new Error(`unknown argument: ${arg} (see --help)`);
    }
  }
  if (args.http) args.mode = 'http';
  return args;
}

async function runStdio(config: ResolvedConfig): Promise<void> {
  const catalog = new Catalog(config);
  const server = createServer({catalog, siteOrigin: config.siteOrigin});
  const transport = new StdioServerTransport();
  await server.connect(transport);
  log(config, `westlake-drawer-mcp v${getVersion()} on stdio; data origin: ${config.dataDir ?? config.origin}`);
}

async function runHttp(config: ResolvedConfig, args: CliArgs): Promise<void> {
  const catalog = new Catalog(config);
  const running = await startHttpServer({
    catalog,
    siteOrigin: config.siteOrigin,
    port: args.port,
    host: args.host,
    token: args.token ?? process.env['WD_HTTP_TOKEN'],
  });
  process.stderr.write(
    `westlake-drawer-mcp v${getVersion()} on http://${args.host}:${running.port}/mcp (stateless; data origin: ${
      config.dataDir ?? config.origin
    })${args.token || process.env['WD_HTTP_TOKEN'] ? ' [token required]' : ''}\n`,
  );
  const shutdown = () => {
    void running.close().finally(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

async function runDoctor(config: ResolvedConfig): Promise<void> {
  process.stdout.write(`Westlake Knowledge MCP v${getVersion()} doctor\n\n`);
  process.stdout.write(`data origin : ${config.dataDir ? `(local dir) ${config.dataDir}` : config.origin}\n`);
  process.stdout.write(`cache dir   : ${config.cacheDir}\n`);
  process.stdout.write(`ttl         : ${config.ttlSeconds}s\n`);
  process.stdout.write(`offline     : ${config.offline}\n\n`);

  // Use the exact same Catalog loading and schema validation as the server,
  // so what doctor reports is what the tools would actually serve.
  const catalog = new Catalog({...config, quiet: true});

  // In remote mode, force a GET + validate against the origin first and
  // record how it went (HEAD would not prove the JSON is usable).
  let remoteNote: string | undefined;
  if (!config.offline && !config.dataDir) {
    try {
      await catalog.refresh();
    } catch (error) {
      remoteNote = error instanceof Error ? error.message : String(error);
      process.stdout.write(`[warn] origin check failed: ${remoteNote}\n`);
    }
  }

  const slotDegraded = (report: {source: string; stale?: boolean; error?: string}) =>
    report.source === 'bundled' || report.stale === true || report.error !== undefined;

  let health: CatalogHealth;
  try {
    const snapshot = await catalog.get();
    const lines: Array<[string, string, {source: string; stale?: boolean; error?: string}, string]> = [
      [
        'search-index.json',
        `${snapshot.index.entries.length} entries${snapshot.index.generatedAt ? `, generated ${snapshot.index.generatedAt}` : ''}`,
        snapshot.reports.index,
        snapshot.index.entries.length === 0 ? 'index is empty' : '',
      ],
      [
        'paths.json',
        `${snapshot.paths.paths.length} paths`,
        snapshot.reports.paths,
        snapshot.paths.paths.length === 0 ? 'no curated paths' : '',
      ],
    ];
    for (const [file, detail, report, emptyNote] of lines) {
      const prefix = slotDegraded(report) ? '[warn]' : '[ok]';
      const stale = report.stale ? ', stale' : '';
      const extra = report.error ? ` (${report.error})` : '';
      const empty = emptyNote ? ` [warn] ${emptyNote}` : '';
      process.stdout.write(`${prefix} ${file}: source=${report.source}${stale}, ${detail}${extra}${empty}\n`);
    }
    health = judgeHealth(snapshot, remoteNote);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stdout.write(`[fail] catalog data unusable: ${message}\n`);
    health = 'failed';
  }

  const verdict: Record<CatalogHealth, string> = {
    healthy: 'Healthy: data files loaded and schema-validated; the server can start.',
    degraded: 'Degraded: the server will start, but it is not serving confirmed-current data (cache or bundled snapshot).',
    failed: 'Failed: no usable data. Check the data origin (or WD_DATA_DIR contents) and your network, then try again.',
  };
  process.stdout.write(`\n${verdict[health]}\n`);
  process.exit(health === 'failed' ? 1 : 0);
}

function log(config: ResolvedConfig, message: string): void {
  if (config.debug) {
    process.stderr.write(`[westlake-drawer-mcp] ${message}\n`);
  }
}

async function runSetupCommand(args: CliArgs): Promise<void> {
  if (args.dryRun) {
    process.stdout.write('Dry run - nothing will be written.\n');
  }
  const report = runSetup({dryRun: args.dryRun, force: args.force, log: (line) => process.stdout.write(`${line}\n`)});
  formatSetupReport(report, (line) => process.stdout.write(`${line}\n`));
}

async function main(): Promise<void> {
  let args: CliArgs;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(2);
  }
  if (args.help) {
    process.stdout.write(HELP);
    return;
  }
  if (args.version) {
    process.stdout.write(`Westlake Knowledge MCP v${getVersion()} (package: westlake-drawer-mcp)\n`);
    return;
  }

  const config = loadConfig();
  if (args.mode === 'doctor') return runDoctor(config);
  if (args.mode === 'http') return runHttp(config, args);
  if (args.mode === 'setup') return runSetupCommand(args);
  return runStdio(config);
}

main().catch((error) => {
  process.stderr.write(`fatal: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
  process.exit(1);
});
