#!/usr/bin/env node
/**
 * Recommendation MCP Server
 * Exposes career recommendations as an MCP tool
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { recommendationAgent } from './agent.js';
import dotenv from 'dotenv';

dotenv.config();

const server = new Server(
  {
    name: 'recommendation-agent',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

console.error('🚀 Recommendation MCP Server starting...');

/**
 * List available tools
 */
server.setRequestHandler('tools/list', async () => {
  console.error('📋 Client requested tool list');
  
  return {
    tools: [
      {
        name: 'generate_recommendations',
        description: 'Generate personalized career recommendations based on podcast summary and user career goals. Returns relevance score, day-to-day actions, and 2-year strategic moves.',
        inputSchema: {
          type: 'object',
          properties: {
            summary: {
              type: 'object',
              description: 'Podcast summary object from summary agent',
              properties: {
                episode_metadata: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    podcast: { type: 'string' },
                    episode_id: { type: 'string' }
                  },
                  required: ['title', 'podcast', 'episode_id']
                },
                overview: { type: 'string' },
                key_topics: {
                  type: 'array',
                  items: { type: 'string' }
                },
                main_takeaways: {
                  type: 'array',
                  items: { type: 'string' }
                }
              },
              required: ['episode_metadata', 'overview', 'key_topics', 'main_takeaways']
            },
            career_preference: {
              type: 'object',
              description: 'User career context',
              properties: {
                goal: {
                  type: 'string',
                  description: 'Career goal (e.g., "Become a senior PM at a tech company")'
                },
                current_role: {
                  type: 'string',
                  description: 'Current role (e.g., "Product Manager")'
                },
                target_role: {
                  type: 'string',
                  description: 'Target role (optional)'
                }
              },
              required: ['goal', 'current_role']
            },
            user_id: {
              type: 'string',
              description: 'Unique user identifier',
              pattern: '^[a-zA-Z0-9_-]+$'
            }
          },
          required: ['summary', 'career_preference', 'user_id']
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

  if (name !== 'generate_recommendations') {
    throw new Error(`Unknown tool: ${name}`);
  }

  try {
    const result = await recommendationAgent(args);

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
  
  console.error('✅ Recommendation MCP Server ready');
  console.error('   Listening for requests via stdio...\n');
}

main().catch((error) => {
  console.error('💥 Server failed to start:', error);
  process.exit(1);
});