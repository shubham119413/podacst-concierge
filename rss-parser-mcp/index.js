#!/usr/bin/env node
/**
 * RSS Parser MCP Server
 * Exposes RSS parsing as an MCP tool
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { rssParserAgent } from './agent.js';
import dotenv from 'dotenv';

dotenv.config();

const server = new Server(
  {
    name: 'rss-parser-agent',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

console.error('🚀 RSS Parser MCP Server starting...');

/**
 * List available tools
 */
server.setRequestHandler('tools/list', async () => {
  console.error('📋 Client requested tool list');
  
  return {
    tools: [
      {
        name: 'parse_rss_feed',
        description: 'Parse podcast RSS feed and extract episodes. Returns list of episodes with audio URLs, titles, and metadata. Can filter for new episodes since last check.',
        inputSchema: {
          type: 'object',
          properties: {
            rss_url: {
              type: 'string',
              description: 'RSS feed URL (e.g., https://feeds.simplecast.com/podcast-name)',
              format: 'uri'
            },
            podcast_id: {
              type: 'string',
              description: 'Unique identifier for this podcast (alphanumeric, dashes, underscores only)',
              pattern: '^[a-zA-Z0-9_-]+$'
            },
            last_checked: {
              type: 'string',
              description: 'ISO 8601 date string of last check (optional). Only returns episodes newer than this date.',
              format: 'date-time'
            }
          },
          required: ['rss_url', 'podcast_id']
        }
      }
    ]
  };
});

/**
 * Handle tool execution
 */
server.setRequestHandler('tools/call', async (request) => {
  const { name, arguments: args } = request.params;

  console.error(`\n⚡ Tool called: ${name}`);

  if (name !== 'parse_rss_feed') {
    throw new Error(`Unknown tool: ${name}`);
  }

  try {
    const result = await rssParserAgent(args);

    console.error(`✅ Tool execution successful`);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2)
        }
      ],
      isError: false
    };

  } catch (error) {
    console.error(`❌ Tool execution failed: ${error.message}`);

    const errorResponse = typeof error === 'object' && error.success === false
      ? error
      : {
          success: false,
          error: error.message,
          code: error.code || 'UNKNOWN_ERROR',
          timestamp: new Date().toISOString()
        };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(errorResponse, null, 2)
        }
      ],
      isError: true
    };
  }
});

/**
 * Start the server
 */
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  console.error('✅ RSS Parser MCP Server ready');
  console.error('   Listening for requests via stdio...\n');
}

main().catch((error) => {
  console.error('💥 Server failed to start:', error);
  process.exit(1);
});