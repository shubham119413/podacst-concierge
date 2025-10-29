# Career Podcast Agent (Monorepo)

A full workflow that turns podcast episodes into actionable, PM‑focused career advice.

This project is built as a set of Model Context Protocol (MCP) servers and a Next.js UI. It uses ATXP’s payment‑gated services for both LLM access and Filestore storage, so each MCP tool call (e.g., summarization, recommendation, filestore read/write/delete) may perform a small on‑chain micropayment during execution.

- Frontend: `podcast-career-agent` (Next.js)
- Agents (MCP):
  - `rss-parser-mcp` — fetch episodes from RSS
  - `summary-mcp` — generate ~500‑word narrative summary + highlights
  - `recommendation-mcp` — PM‑focused recommendations with sharp relevance
  - `transcription-mcp-python` — Whisper transcription (local)

## What it does
1. Add a podcast (RSS) in the dashboard
2. Load episodes and process one
3. Pipeline: Transcription → Summary → Recommendation
4. Dashboard shows relevance, actions, strategic moves, quotes
5. “Read summary” modal shows a ~500‑word narrative summary

## Storage
- Dual‑write for Node agents (Filestore MCP + local). Reads are Filestore‑first (or local‑first in dev, configurable).
- Sensitive/local data is ignored by Git via `.gitignore`.

## Quick start
- Install deps in each package: `npm install`
- Set envs:
  - Frontend: `podcast-career-agent/.env.local` (see `.env.example`)
  - MCPs: `*.env` (see each `.env.example`)
- Run frontend: `cd podcast-career-agent && npm run dev`

## Re‑evaluate recommendations
Use `POST /api/reevaluate` with `{ "episode_id": "..." }` to refresh recommendations using the saved summary (no retranscription).

## Security
- Do not commit `.env*`, local `data/*.json`, transcripts, summaries, recommendations, or media. See `.gitignore` and `*.env.example`.

## Per‑agent cheat sheets
- `rss-parser-mcp`
  - Input: `{ rss_url, podcast_id, last_checked? }`
  - Output: `{ success, podcast_name, episodes: [...] }`
  - Cache: `rss-cache/<podcast_id>/feed_cache.json` (dual‑write optional)

- `summary-mcp`
  - Input: `{ transcript_text, episode_metadata }`
  - Output: `summaries/<episode_id>/summary.json` with `narrative_summary`

- `recommendation-mcp`
  - Input: `{ summary, career_preference, user_id }`
  - Output: `recommendations/<episode_id>/recommendations_<user>.json`
  - Relevance is PM‑focused; see `agent.js` prompt

- `transcription-mcp-python`
  - Input: audio URL / path, `episode_id`
  - Output: `transcripts/<episode_id>/transcript.txt`

## Notes
- You can toggle Filestore behavior and verification in env.
- RSS checks only recent (last 30d or since last seen) to stay fast.
