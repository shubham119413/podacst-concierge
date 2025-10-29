#!/usr/bin/env python3
"""
Transcription MCP Server
Exposes Whisper transcription as an MCP tool
"""

import os
import sys
import json
import asyncio
import logging
from typing import Any
from dotenv import load_dotenv

from mcp.server import Server
from mcp.server.stdio import stdio_server
from mcp.types import (
    Tool,
    TextContent,
    CallToolResult,
)

from agent import TranscriptionAgent, TranscriptionError

# Load environment variables
load_dotenv()

# Set up logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    stream=sys.stderr  # MCP uses stdout for protocol, stderr for logs
)
logger = logging.getLogger(__name__)

# Initialize transcription agent
WHISPER_MODEL = os.getenv("WHISPER_MODEL", "base")
DEVICE = os.getenv("DEVICE", "auto")
STORAGE_PATH = os.getenv("STORAGE_PATH", "./transcripts")

logger.info("🚀 Initializing Transcription MCP Server...")
logger.info(f"   Model: {WHISPER_MODEL}")
logger.info(f"   Device: {DEVICE}")
logger.info(f"   Storage: {STORAGE_PATH}")

agent = TranscriptionAgent(
    model_size=WHISPER_MODEL,
    device=DEVICE,
    storage_path=STORAGE_PATH
)

logger.info("✅ Transcription Agent ready")

# Create MCP server
app = Server("transcription-agent")


@app.list_tools()
async def list_tools() -> list[Tool]:
    """List available tools"""
    logger.info("📋 Client requested tool list")
    
    return [
        Tool(
            name="transcribe_audio",
            description=(
                "Transcribe audio file using Whisper. Supports local files "
                "and URLs. Returns transcript text and saves to storage."
            ),
            inputSchema={
                "type": "object",
                "properties": {
                    "audio_source": {
                        "type": "string",
                        "description": (
                            "Path to audio file or URL. Supports: mp3, wav, "
                            "m4a, flac, ogg, and more."
                        )
                    },
                    "episode_id": {
                        "type": "string",
                        "description": (
                            "Unique identifier for this episode "
                            "(alphanumeric, dashes, underscores only)"
                        ),
                        "pattern": "^[a-zA-Z0-9_-]+$"
                    },
                    "language": {
                        "type": "string",
                        "description": (
                            "ISO 639-1 language code (e.g., 'en', 'es'). "
                            "Default: 'en'"
                        ),
                        "default": "en",
                        "pattern": "^[a-z]{2}$"
                    }
                },
                "required": ["audio_source", "episode_id"]
            }
        )
    ]


@app.call_tool()
async def call_tool(name: str, arguments: Any) -> CallToolResult:
    """Handle tool execution"""
    
    logger.info(f"\n⚡ Tool called: {name}")
    logger.info(f"   Arguments: {json.dumps(arguments, indent=2)}")
    
    if name != "transcribe_audio":
        error_msg = f"Unknown tool: {name}"
        logger.error(f"❌ {error_msg}")
        return CallToolResult(
            content=[TextContent(
                type="text",
                text=json.dumps({
                    "success": False,
                    "error": error_msg,
                    "code": "UNKNOWN_TOOL"
                }, indent=2)
            )],
            isError=True
        )
    
    try:
        # Extract parameters
        audio_source = arguments.get("audio_source")
        episode_id = arguments.get("episode_id")
        language = arguments.get("language", "en")
        
        # Execute transcription
        result = agent.transcribe(
            audio_source=audio_source,
            episode_id=episode_id,
            language=language
        )
        
        logger.info("✅ Tool execution successful")
        
        return CallToolResult(
            content=[TextContent(
                type="text",
                text=json.dumps(result, indent=2)
            )],
            isError=False
        )
        
    except TranscriptionError as e:
        logger.error(f"❌ Transcription error: {e.message}")
        
        return CallToolResult(
            content=[TextContent(
                type="text",
                text=json.dumps(e.to_dict(), indent=2)
            )],
            isError=True
        )
        
    except Exception as e:
        logger.error(f"❌ Unexpected error: {e}")
        
        error_response = {
            "success": False,
            "error": str(e),
            "code": "INTERNAL_ERROR"
        }
        
        return CallToolResult(
            content=[TextContent(
                type="text",
                text=json.dumps(error_response, indent=2)
            )],
            isError=True
        )


async def main():
    """Run the MCP server"""
    logger.info("✅ Transcription MCP Server ready")
    logger.info("   Listening for requests via stdio...\n")
    
    async with stdio_server() as (read_stream, write_stream):
        await app.run(
            read_stream,
            write_stream,
            app.create_initialization_options()
        )


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("\n👋 Server stopped by user")
    except Exception as e:
        logger.error(f"💥 Server error: {e}")
        sys.exit(1)