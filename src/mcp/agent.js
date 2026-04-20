/**
 * AiNewsMCP — remote MCP server for the AI news aggregator.
 * Exposes read tools publicly; generate_summary requires MCP_SECRET (checked via props).
 */

import { McpAgent } from 'agents/mcp';
import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';

import { ALL_TOOLS } from './tools.js';
import { readStoryResource, readSummaryResource } from './resources.js';

export class AiNewsMCP extends McpAgent {
  server = new McpServer({ name: 'ai-news-aggregator', version: '0.1.0' });

  async init() {
    for (const tool of ALL_TOOLS) {
      this.server.tool(
        tool.name,
        tool.description,
        tool.inputSchema,
        async (args) => {
          if (tool.requiresAuth && !this.props?.authenticated) {
            return {
              content: [{ type: 'text', text: `Unauthorized: ${tool.name} requires a valid MCP_SECRET bearer token.` }],
              isError: true,
            };
          }
          try {
            return await tool.handler(args, this.env);
          } catch (err) {
            console.error(`[mcp] tool ${tool.name} failed`, err);
            return {
              content: [{ type: 'text', text: `Error: ${err.message}` }],
              isError: true,
            };
          }
        },
      );
    }

    this.server.resource(
      'story',
      new ResourceTemplate('news://stories/{id}', { list: undefined }),
      async (uri, { id }) => readStoryResource(uri.href, id, this.env),
    );

    this.server.resource(
      'summary',
      new ResourceTemplate('news://summaries/{period_type}/{period_key}', { list: undefined }),
      async (uri, { period_type, period_key }) =>
        readSummaryResource(uri.href, period_type, period_key, this.env),
    );
  }
}
