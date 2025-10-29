# Recommendation MCP Server

Career recommendation agent using ATXP's LLM Gateway (Claude Sonnet 4.5).

## Features

- ✅ Personalized career recommendations based on podcast content
- ✅ Day-to-day actionable items (low effort, high impact)
- ✅ Two-year strategic moves with timeline
- ✅ Relevance scoring (1-10)
- ✅ Skills to develop
- ✅ Uses Claude Sonnet 4.5 via ATXP
- ✅ Automatic retry with exponential backoff
- ✅ Local storage (easily swappable to Filestore MCP)
- ✅ MCP protocol compatible

## Setup

### 1. Install Dependencies
```bash
cd recommendation-mcp
npm install
```

### 2. Configure Environment

Edit `.env` with your ATXP credentials:
```bash
ATXP_CONNECTION=https://accounts.atxp.ai?connection_token=YOUR_TOKEN&account_id=YOUR_ACCOUNT_ID
LLM_MODEL=anthropic/claude-sonnet-4-5-20250929
STORAGE_PATH=./recommendations
```

### 3. Test the Agent

**Prerequisites:** You need a summary from the summary agent first.
```bash
# Make sure you've run the summary agent
cd ../summary-mcp
npm test

# Then go back and test recommendation agent
cd ../recommendation-mcp
npm test
```

## Usage as MCP Server

### Start the server:
```bash
npm start
```

### Available Tool: `generate_recommendations`

**Input:**
```json
{
  "summary": {
    "episode_metadata": {
      "title": "Episode Title",
      "podcast": "Podcast Name",
      "episode_id": "ep_123"
    },
    "overview": "Episode overview...",
    "key_topics": ["Topic 1", "Topic 2"],
    "main_takeaways": ["Takeaway 1", "Takeaway 2"]
  },
  "career_preference": {
    "goal": "Become a senior PM at a tech company",
    "current_role": "Product Manager",
    "target_role": "Senior Product Manager"
  },
  "user_id": "user_123"
}
```

**Output:**
```json
{
  "success": true,
  "recommendation_path": "test_ep_001/recommendations_user_123.json",
  "recommendations": {
    "user_id": "user_123",
    "episode_id": "test_ep_001",
    "generated_date": "2025-10-25",
    "career_preference": {
      "goal": "Become a senior PM at a tech company",
      "current_role": "Product Manager",
      "target_role": "Senior Product Manager"
    },
    "relevance": {
      "score": 9,
      "explanation": "Highly relevant to PM career progression..."
    },
    "day_to_day_actions": [
      {
        "action": "Implement red/yellow/green status in updates",
        "why": "Increases stakeholder clarity",
        "effort": "Low",
        "impact": "High",
        "how": "Add status section to your update template"
      }
    ],
    "two_year_strategic_moves": [
      {
        "move": "Become the product process expert",
        "how": [
          "Month 1-3: Document your frameworks",
          "Month 4-6: Present at team all-hands",
          "Month 7-12: Train other PMs",
          "Month 13-24: Publish externally"
        ],
        "why": "Differentiates you in senior PM interviews",
        "career_moat_value": "High - few PMs focus on process"
      }
    ],
    "skills_to_develop": [
      "Facilitation",
      "Process design",
      "Stakeholder management"
    ]
  }
}
```

## Storage Structure
```
recommendations/
├── {episode_id}/
│   └── recommendations_{user_id}.json    # Personalized recommendations
```

## Modifying Recommendation Instructions

**The recommendation prompt is in `agent.js` (line ~70).**

To change how recommendations are generated:

1. Open `agent.js`
2. Find the `generateRecommendations()` function
3. Modify the prompt template string
4. No need to touch `index.js` or MCP server code!

**Example modifications:**
- Add 6-month intermediate goals
- Change day-to-day action format
- Add industry trend analysis
- Include networking recommendations
- Adjust relevance scoring criteria

## Integration Flow
```
1. Transcription Agent → transcript.txt
2. Summary Agent → summary.json (reads transcript)
3. Recommendation Agent → recommendations_{user_id}.json (reads summary)
```

Each agent is independent and can be run separately or chained together.

## Error Handling

The agent handles:
- ❌ Missing summary
- ❌ Invalid career preferences
- ❌ LLM API failures (with retries)
- ❌ JSON parsing errors
- ❌ File system errors

All errors return structured responses with error details.

## Model Configuration

Currently uses **Claude Sonnet 4.5** via ATXP.

To change model, update `.env`:
```bash
LLM_MODEL=openai/gpt-4o  # or any other ATXP model
```

## Testing
```bash
# Test with existing summary
npm test

# Test as MCP server (requires MCP client)
npm start
```

## Troubleshooting

**"Summary not found":**
- Run summary agent first: `cd ../summary-mcp && npm test`
- Check summary path in test.js

**"ATXP_CONNECTION is required":**
- Check `.env` file exists
- Verify ATXP_CONNECTION is set

**LLM fails to return JSON:**
- Agent will use fallback structure
- Check ATXP account has credits
- Verify model name is correct

## Next Steps

1. ✅ Build RSS Parser Agent (finds new episodes)
2. Build orchestrator to connect all agents
3. Add Weekly Digest aggregator
4. Build frontend
5. Deploy with ngrok for ATXP integration