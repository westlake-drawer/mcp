import type {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import type {Catalog} from './catalog.js';

export const CATALOG_URI = 'westlake-drawer://catalog';
export const PATHS_URI = 'westlake-drawer://paths';

/** Expose the raw data files as readable MCP resources. */
export function registerResources(server: McpServer, catalog: Catalog): void {
  server.registerResource(
    'catalog',
    CATALOG_URI,
    {
      title: 'Resource catalog',
      description: 'The full Westlake Drawer resource index: every note and tool with title, URL, subject, course and repository.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const {index} = await catalog.get();
      return {
        contents: [{uri: uri.href, mimeType: 'application/json', text: JSON.stringify(index, null, 2)}],
      };
    },
  );

  server.registerResource(
    'paths',
    PATHS_URI,
    {
      title: 'Curated learning paths',
      description: 'Curated learning paths with ordered steps: which resource to read first and why.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const {paths} = await catalog.get();
      return {
        contents: [{uri: uri.href, mimeType: 'application/json', text: JSON.stringify(paths, null, 2)}],
      };
    },
  );
}
