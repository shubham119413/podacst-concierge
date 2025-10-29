# RSS Parser MCP Server

Podcast RSS feed parser using native HTTP fetch.

## Features

- ✅ Parse podcast RSS feeds
- ✅ Extract episode metadata (title, audio URL, description, publish date)
- ✅ Filter new episodes since last check
- ✅ Simple HTTP fetch (no external APIs needed)
- ✅ Automatic retry with exponential backoff
- ✅ Local caching of feed data
- ✅ MCP protocol compatible

## Setup

### 1. Install Dependencies
```bash
cd rss-parser-mcp
npm install
```

### 2. Configure Environment (Optional)

Edit `.env` if you want to change storage path:
```bash
STORAGE_PATH=./rss-cache
```

### 3. Test the Agent
```bash
npm test
```

This will:
1. Parse Lenny's Podcast RSS feed
2. Extract all episodes
3. Filter for episodes from the last 7 days

## Usage as MCP Server

### Start the server:
```bash
npm start
```

### Available Tool: `parse_rss_feed`

**Input:**
```json
{
  "rss_url": "https://feeds.simplecast.com/LXoo8Rc_",
  "podcast_id": "lenny_podcast",
  "last_checked": "2025-10-18T00:00:00Z"
}
```

**Output:**
```json
{
  "success": true,
  "podcast_id": "lenny_podcast",
  "podcast_name": "Lenny's Podcast",
  "podcast_description": "Interviews with world-class product leaders...",
  "total_episodes": 234,
  "new_episodes": 2,
  "episodes": [
    {
      "episode_id": "lenny_podcast_how_to_build_products",
      "title": "How to Build Great Products",
      "description": "In this episode...",
      "audio_url": "https://example.com/episode.mp3",
      "publish_date": "2025-10-20T10:00:00.000Z",
      "duration": "3600",
      "guid": "episode-guid-123"
    }
  ],
  "cache_path": "lenny_podcast/feed_cache.json"
}
```

## Storage Structure
```
rss-cache/
├── {podcast_id}/
│   └── feed_cache.json       # Cached feed data with all episodes
```

## Integration Flow
```
RSS Parser Agent → Episode Metadata
    ↓
Transcription Agent → Transcript
    ↓
Summary Agent → Summary
    ↓
Recommendation Agent → Career Advice
```

## Finding Podcast RSS Feeds

Most podcasts publish RSS feeds. Here's how to find them:

**1. Podcast Website:**
- Look for RSS icon or "Subscribe" button
- Often in footer or subscribe section

**2. Apple Podcasts:**
- Open podcast in iTunes/Apple Podcasts
- Right-click → "Copy Link"
- RSS feed URL is usually visible

**3. Spotify:**
- Spotify doesn't provide public RSS feeds for most shows
- Use third-party tools or contact podcast creator

**4. Google Podcasts:**
- Click "..." menu
- Select "Share" → "Copy RSS feed"

**5. Common RSS Patterns:**
- Simplecast: `https://feeds.simplecast.com/{podcast_id}`
- Libsyn: `https://{podcast}.libsyn.com/rss`
- Buzzsprout: `https://feeds.buzzsprout.com/{podcast_id}.rss`
- Anchor: `https://anchor.fm/s/{podcast_id}/podcast/rss`

## How RSS Monitoring Works

RSS feeds are XML files published by podcast hosts. They contain:
- Podcast metadata (name, description, artwork)
- List of all episodes
- Episode details (title, audio URL, publish date, description)

**No web scraping needed** - RSS feeds are designed to be machine-readable!

To monitor for new episodes:
1. Fetch RSS feed periodically (daily/weekly)
2. Compare with last check timestamp
3. Process only new episodes

This is how all podcast apps work (Apple Podcasts, Overcast, etc.)

## Error Handling

The agent handles:
- ❌ Invalid RSS URLs
- ❌ Network failures (with retries)
- ❌ Invalid RSS format
- ❌ Missing audio URLs
- ❌ Date parsing errors
- ❌ Request timeouts (30 seconds)

## Testing with Different Podcasts

Update `test.js` with your favorite podcast:
```javascript
const testCases = [
  {
    name: 'Your Podcast',
    rss_url: 'https://feeds.example.com/your-podcast',
    podcast_id: 'your_podcast'
  }
];
```

## Monitoring for New Episodes

To check for new episodes regularly:

1. Store `last_checked` timestamp after each check
2. Run parser with `last_checked` parameter
3. Only new episodes will be returned
4. Use in a cron job or scheduled task

**Example:**
```javascript
// Check daily for new episodes
const result = await rssParserAgent({
  rss_url: 'https://feeds.simplecast.com/...',
  podcast_id: 'my_podcast',
  last_checked: '2025-10-20T00:00:00Z'  // Last check date
});

// Process new episodes
if (result.new_episodes > 0) {
  for (const episode of result.episodes) {
    // Send to transcription agent
    await processEpisode(episode);
  }
}
```

## Troubleshooting

**"Cannot find module":**
```bash
npm install
```

**"Invalid RSS format":**
- Verify the RSS URL is correct
- Try opening the URL in a browser
- Check if it returns XML

**No episodes returned:**
- Some RSS feeds have audio in different formats
- Check the `enclosure` tag format in the RSS XML
- The parser looks for common audio file extensions (.mp3, .m4a, .wav)

**Request timeout:**
- Default timeout is 30 seconds
- Some RSS feeds might be slow
- The agent will retry up to 3 times

**Network errors:**
- Check your internet connection
- Verify the RSS URL is accessible
- Some feeds might have geographic restrictions

## Architecture Notes

**Why not use ATXP Crawl MCP?**
- RSS feeds are structured XML (not web pages)
- No scraping needed - just HTTP GET
- Simpler, faster, and free
- No payment friction for users

**When to use web scraping:**
- Finding RSS URLs from podcast websites
- Getting enhanced show notes
- Discovering new podcasts
- Building a podcast directory

For RSS monitoring, simple HTTP fetch is the industry standard approach.

## Next Steps

1. ✅ Parse RSS feeds to find episodes
2. Chain with Transcription Agent (process audio_url)
3. Chain with Summary Agent (analyze transcript)
4. Chain with Recommendation Agent (generate career advice)
5. Build orchestrator to automate the full pipeline
6. Add scheduling for daily/weekly checks