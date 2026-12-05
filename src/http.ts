import {createServer as createHttpServer, type IncomingMessage, type Server} from 'node:http';
import {webcrypto} from 'node:crypto';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type {Catalog} from './catalog.js';
import {createServer} from './server.js';

// Node 18 does not expose WebCrypto on globalThis, but the MCP SDK's HTTP
// transport relies on it (crypto.randomUUID). Polyfill it; this is a no-op
// on Node 20+ where globalThis.crypto already exists.
const globalWithCrypto = globalThis as typeof globalThis & {crypto?: unknown};
if (globalWithCrypto.crypto === undefined) {
  globalWithCrypto.crypto = webcrypto;
}

export interface HttpServerOptions {
  catalog: Catalog;
  siteOrigin: string;
  port: number;
  host: string;
  /** When set, requests must present `Authorization: Bearer <token>`. */
  token?: string;
}

export interface RunningHttpServer {
  port: number;
  close(): Promise<void>;
}

const MAX_BODY_BYTES = 1024 * 1024;

/**
 * Stateless Streamable HTTP mode: each POST /mcp request is handled by a
 * fresh server+transport pair, so the endpoint scales horizontally and
 * needs no session affinity.
 */
export async function startHttpServer(options: HttpServerOptions): Promise<RunningHttpServer> {
  const {catalog, siteOrigin, port, host, token} = options;

  // Safety guard: never expose an unauthenticated MCP endpoint beyond the
  // loopback interface. Binding 0.0.0.0 without a token is almost always a
  // mistake; require an explicit bearer token instead.
  if (!isLoopbackHost(host) && !token) {
    throw new Error(
      `refusing to bind ${host} without authentication: pass --token <secret> ` +
        `to expose the endpoint beyond your machine, or use 127.0.0.1 for local use`,
    );
  }


  const httpServer: Server = createHttpServer((request, response) => {
    const url = request.url ?? '/';
    if (url.split('?')[0] !== '/mcp') {
      response.writeHead(404, {'content-type': 'application/json'});
      response.end(JSON.stringify({error: 'not found; POST JSON-RPC to /mcp'}));
      return;
    }
    if (token && !isAuthorized(request, token)) {
      response.writeHead(401, {'content-type': 'application/json'});
      response.end(JSON.stringify({error: 'unauthorized: missing or invalid bearer token'}));
      return;
    }
    if (request.method !== 'POST') {
      response.writeHead(405, {'content-type': 'application/json', allow: 'POST'});
      response.end(JSON.stringify({error: 'method not allowed; this endpoint is stateless and accepts POST only'}));
      return;
    }

    readBody(request)
      .then(async (body) => {
        const parsed = JSON.parse(body);
        // Stateless: a new server+transport per request.
        const mcpServer = createServer({catalog, siteOrigin});
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
          enableJsonResponse: true,
        });
        response.on('close', () => {
          void transport.close();
          void mcpServer.close();
        });
        await mcpServer.connect(transport);
        await transport.handleRequest(request, response, parsed);
      })
      .catch((error) => {
        if (!response.headersSent) {
          response.writeHead(400, {'content-type': 'application/json'});
          response.end(JSON.stringify({error: `bad request: ${error instanceof Error ? error.message : String(error)}`}));
        }
      });
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, host, () => resolve());
  });

  const address = httpServer.address();
  const boundPort = typeof address === 'object' && address !== null ? address.port : port;

  return {
    port: boundPort,
    close: () =>
      new Promise<void>((resolve, reject) => {
        httpServer.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

function isAuthorized(request: IncomingMessage, token: string): boolean {
  const header = request.headers.authorization;
  return typeof header === 'string' && header === `Bearer ${token}`;
}

function isLoopbackHost(host: string): boolean {
  const normalized = host.toLowerCase().replace(/^\[|\]$/g, '');
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1';
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('request body too large'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}
