#!/usr/bin/env node
/**
 * Summary MCP Server
 * Exposes summarization as an MCP tool
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { summaryAgent } from './agent.js';
import dotenv from 'dotenv';

dotenv.config();

const server = new Server(
  {
    name: 'summary-agent',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

console.error('🚀 Summary MCP Server starting...');

/**
 * List available tools
 */
server.setRequestHandler('tools/list', async () => {
  console.error('📋 Client requested tool list');
  
  return {
    tools: [
      {
        name: 'summarize_podcast',
        description: 'Generate structured summary from podcast transcript. Returns overview, key topics, takeaways, and quotes.',
        inputSchema: {
          type: 'object',
          properties: {
            transcript_text: {
              type: 'string',
              description: 'Full transcript text to summarize'
            },
            episode_metadata: {
              type: 'object',
              properties: {
                title: {
                  type: 'string',
                  description: 'Episode title'
                },
                podcast: {
                  type: 'string',
                  description: 'Podcast name'
                },
                episode_id: {
                  type: 'string',
                  description: 'Unique episode identifier',
                  pattern: '^[a-zA-Z0-9_-]+$'
                }
              },
              required: ['title', 'podcast', 'episode_id']
            }
          },
          required: ['transcript_text', 'episode_metadata']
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

  if (name !== 'summarize_podcast') {
    throw new Error(`Unknown tool: ${name}`);
  }

  try {
    const result = await summaryAgent(args);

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
  
  console.error('✅ Summary MCP Server ready');
  console.error('   Listening for requests via stdio...\n');
}

main().catch((error) => {
  console.error('💥 Server failed to start:', error);
  process.exit(1);
});