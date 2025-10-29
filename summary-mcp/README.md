# Summary MCP Server

Podcast summarization agent using ATXP's LLM Gateway (Claude Sonnet 4.5).

## Features

- ✅ Structured summaries (overview, topics, takeaways, quotes)
- ✅ Uses Claude Sonnet 4.5 via ATXP
- ✅ Automatic retry with exponential backoff
- ✅ Local storage (easily swappable to Filestore MCP)
- ✅ Detailed error handling and logging
- ✅ MCP protocol compatible

## Setup

### 1. Install Dependencies
```bash
cd summary-mcp
npm install
```

### 2. Configure Environment

Edit `.env` with your ATXP credentials:
```bash
ATXP_CONNECTION=https://accounts.atxp.ai?connection_token=YOUR_TOKEN&account_id=YOUR_ACCOUNT_ID
LLM_MODEL=anthropic/claude-sonnet-4-5-20250929
STORAGE_PATH=./summaries
```

### 3. Test the Agent

**Prerequisites:** You need a transcript from the transcription agent first.
```bash
# Make sure you've run the transcription agent
cd ../transcription-mcp-python
source venv/bin/activate
python test.py

# Then go back and test summary agent
cd ../summary-mcp
npm test
```

## Usage as MCP Server

### Start the server:
```bash
npm start
```

### Available Tool: `summarize_podcast`

**Input:**
```json
{
  "transcript_text": "Full transcript text...",
  "episode_metadata": {
    "title": "Episode Title",
    "podcast": "Podcast Name",
    "episode_id": "unique_id"
  }
}
```

**Output:**
```json
{
  "success": true,
  "summary_path": "test_ep_001/summary.json",
  "summary": {
    "episode_metadata": {
      "title": "Episode Title",
      "podcast": "Podcast Name",
      "episode_id": "test_ep_001",
      "processed_date": "2025-10-25"
    },
    "overview": "2-3 sentence overview of the episode...",
    "key_topics": [
      "Topic 1",
      "Topic 2",
      "Topic 3"
    ],
    "main_takeaways": [
      "Takeaway 1",
      "Takeaway 2",
      "Takeaway 3"
    ],
    "memorable_quotes": [
      {
        "text": "Quote text",
        "speaker": "Speaker name",
        "context": "Why this quote matters"
      }
    ],
    "word_count": 3073
  },
  "full_path": "/absolute/path/to/summaries/test_ep_001/summary.json"
}
```

## Storage Structure
```
summaries/
├── {episode_id}/
│   └── summary.json       # Structured summary
```

## Error Handling

The agent handles:
- ❌ Missing transcript
- ❌ Invalid metadata
- ❌ LLM API failures (with retries)
- ❌ JSON parsing errors
- ❌ File system errors

All errors return structured responses with:
- `success: false`
- `error`: Error message
- `code`: Error code
- `timestamp`: When error occurred

## Integration with Transcription Agent

The Summary Agent reads transcripts from the Transcription Agent:
```
Workflow:
1. Transcription Agent creates: transcripts/ep_001/transcript.txt
2. Summary Agent reads transcript
3. Summary Agent creates: summaries/ep_001/summary.json
```

## Model Configuration

Currently uses **Claude Sonnet 4.5** (`anthropic/claude-sonnet-4-5-20250929`) via ATXP.

To change model, update `.env`:
```bash
LLM_MODEL=openai/gpt-4o  # or any other ATXP model
```

## Migrating to Filestore MCP

To switch from local storage to Filestore MCP later:

1. Update `utils/storage.js`:
```javascript
// Replace Storage class with Filestore MCP client
import { FilestoreMCP } from '@atxp/filestore-mcp';
export const storage = new FilestoreMCP();
```

2. Keep same interface (`write`, `read`, `exists`)
3. No changes needed in `agent.js` or `index.js`

## Testing
```bash
# Test with existing transcript
npm test

# Test as MCP server (requires MCP client)
npm start
```

## Troubleshooting

**"Cannot find module":**
```bash
npm install
```

**"ATXP_CONNECTION is required":**
- Check `.env` file exists
- Verify ATXP_CONNECTION is set correctly

**"Transcript not found":**
- Run transcription agent first
- Check transcript path in test.js

**LLM fails to return JSON:**
- Agent will use fallback (raw text as overview)
- Check ATXP account has credits
- Verify model name is correct

## Next Steps

After summary works:
1. Build Recommendation MCP Agent (uses summaries for career advice)
2. Build RSS Parser MCP Agent (finds new episodes)
3. Build orchestrator to connect all agents
4. Deploy with ngrok for ATXP integration