import type {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {z} from 'zod';

/** Built-in prompt templates: light, opinionated working modes for agents. */
export function registerPrompts(server: McpServer): void {
  server.registerPrompt(
    'find_resources',
    {
      title: 'Find resources on Westlake Drawer',
      description: 'Search the Westlake Drawer index and present the best matches with links.',
      argsSchema: {topic: z.string().describe('Subject, course, or tool to look for')},
    },
    ({topic}) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: [
              `Find Westlake Drawer resources about: ${topic}`,
              '',
              'Use the search_resources tool with a few alternative keyword choices (English and Chinese both work).',
              'Present up to 5 results as a list: title, link, and the one-line description from the index.',
              'This server only answers where to look - do not explain the material itself, and do not suggest resources that are not in the index.',
            ].join('\n'),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    'plan_learning',
    {
      title: 'Plan a learning route',
      description: 'Turn a learning goal into an ordered plan using curated paths and the resource index.',
      argsSchema: {goal: z.string().describe('What the learner wants to achieve')},
    },
    ({goal}) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: [
              `Plan a learning route for: ${goal}`,
              '',
              'First call get_learning_path with this goal. If a curated path matches, present its steps in order with the "why" of each step.',
              'If no curated path matches, use search_resources to find sensible starting points and order them yourself, saying clearly that the order is your suggestion.',
              'Keep every step as a link into the index. Do not explain the material itself.',
            ].join('\n'),
          },
        },
      ],
    }),
  );
}
