import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {z} from 'zod';
import type {Catalog} from './catalog.js';
import {getLearningPath, getResource, listMajors, refreshCache, searchResources} from './tools.js';
import {getVersion} from './version.js';
import {registerPrompts} from './prompts.js';
import {registerResources} from './resources.js';

export const SERVER_NAME = 'westlake-drawer-mcp';

export interface ServerContext {
  catalog: Catalog;
  siteOrigin: string;
}

export function createServer(context: ServerContext): McpServer {
  const {catalog, siteOrigin} = context;
  const server = new McpServer(
    {name: SERVER_NAME, version: getVersion()},
    {
      instructions: [
        'Westlake Knowledge MCP serves the Westlake Drawer catalog: open course notes and tools from Westlake University students.',
        'It answers WHERE TO LOOK, not what the material says: use the tools to find resources, then open the returned URLs for content.',
        'Start with search_resources; use get_learning_path for goal-oriented routes; both English and Chinese queries work.',
        'Do not invent resources that are not in the index.',
      ].join(' '),
    },
  );

  server.registerTool(
    'search_resources',
    {
      title: 'Search resources',
      description:
        'Search course notes and tools indexed on Westlake Drawer. Returns title, URL, subject, course and repository. English and Chinese queries both work.',
      inputSchema: {
        query: z.string().min(1).describe('Course, topic, tool name, or keyword (e.g. "linear algebra", "线性代数", "agent")'),
        subject: z.string().optional().describe('Filter by subject, e.g. "Mathematics"'),
        course: z.string().optional().describe('Filter by course, e.g. "Calculus"'),
        kind: z.string().optional().describe('Filter by kind, e.g. "notes" or "tool"'),
        limit: z.number().int().min(1).max(25).optional().describe('Max results (default 8)'),
      },
    },
    async (args) => text(await catalog.get().then((snapshot) => searchResources(snapshot, siteOrigin, args))),
  );

  server.registerTool(
    'get_learning_path',
    {
      title: 'Get a curated learning path',
      description:
        'Return a curated learning path for a goal such as "mathematics foundation", "analysis", "quantum mechanics", "AI tools". Ordered steps with a one-line reason.',
      inputSchema: {
        goal: z.string().min(1).describe('What the learner wants to do (English or Chinese)'),
      },
    },
    async (args) => text(await catalog.get().then((snapshot) => getLearningPath(snapshot, siteOrigin, args.goal))),
  );

  server.registerTool(
    'get_resource',
    {
      title: 'Get one resource',
      description: 'Look up one resource by site path (e.g. /notes/math/calculus/) or by title.',
      inputSchema: {
        key: z.string().min(1).describe('Site path or resource title'),
      },
    },
    async (args) => text(await catalog.get().then((snapshot) => getResource(snapshot, siteOrigin, args.key))),
  );

  server.registerTool(
    'list_majors',
    {
      title: 'List subjects and courses',
      description: 'List the majors and subjects covered by the index, with resource counts per course.',
      inputSchema: {},
    },
    async () => text(await catalog.get().then(listMajors)),
  );

  server.registerTool(
    'refresh_cache',
    {
      title: 'Refresh cached data',
      description: 'Force a re-fetch of the resource index and learning paths from the data source right now.',
      inputSchema: {},
    },
    async () => text(await catalog.refresh().then((snapshot) => refreshCache(snapshot, siteOrigin))),
  );

  registerResources(server, catalog);
  registerPrompts(server);
  return server;
}

function text(payload: unknown) {
  return {content: [{type: 'text' as const, text: JSON.stringify(payload, null, 2)}]};
}
