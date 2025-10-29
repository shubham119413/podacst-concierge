/**
 * Summary Agent - Core Logic
 * Generates structured summaries from podcast transcripts
 */

import { callLLM } from './utils/atxp.js';
import { storage } from './utils/storage.js';

/**
 * Main summary agent function
 */
export async function summaryAgent(params) {
  // Validate inputs
  validateInputs(params);

  const { transcript_text, episode_metadata } = params;
  const { title, podcast, episode_id, publish_date } = episode_metadata;

  console.log(`\n🎯 Summary Agent: Processing "${title}"`);
  console.log(`   Podcast: ${podcast}`);
  console.log(`   Episode ID: ${episode_id}`);
  console.log(`   Transcript length: ${transcript_text.length} chars`);

  try {
    // Generate summary with LLM
    const summary = await generateSummary(transcript_text, episode_metadata);

    // Parse the LLM response
    const parsedSummary = parseSummaryResponse(summary);

    // Prepare final output
    const result = {
      episode_metadata: {
        title,
        podcast,
        episode_id,
        publish_date: publish_date || null,
        processed_date: new Date().toISOString().split('T')[0]
      },
      narrative_summary: parsedSummary.narrative_summary,
      overview: parsedSummary.overview,
      key_topics: parsedSummary.key_topics,
      main_takeaways: parsedSummary.main_takeaways,
      memorable_quotes: parsedSummary.memorable_quotes,
      word_count: transcript_text.split(/\s+/).length
    };

    // Save to storage
    const summaryPath = `${episode_id}/summary.json`;
    await storage.write(summaryPath, JSON.stringify(result, null, 2));

    console.log(`✅ Summary complete!`);
    console.log(`   Saved to: ${summaryPath}`);

    return {
      success: true,
      summary_path: summaryPath,
      summary: result,
      full_path: storage.getFullPath(summaryPath)
    };

  } catch (error) {
    console.error(`❌ Summary failed: ${error.message}`);

    throw {
      success: false,
      error: error.message,
      code: error.code || 'SUMMARY_ERROR',
      episode_id: episode_metadata.episode_id,
      timestamp: new Date().toISOString()
    };
  }
}

/**
 * Generate summary using LLM
 */
async function generateSummary(transcript, metadata) {
  const prompt = `
You are a precise podcast summarizer.

Task A — Narrative summary (chronological, ~500 words):
Write a single cohesive narrative that captures what was discussed in the episode from beginning to end. Focus on the sequence of topics, key arguments, examples, and any inflection points. Use neutral tone, no bullet points. Target 400–600 words.

Task B — Structured highlights:
Also produce a brief structured view (overview, key topics, main takeaways, memorable quotes) for quick scanning.

Metadata:
Title: ${metadata.title}
Podcast: ${metadata.podcast}

Transcript:
${transcript}

Return ONLY valid JSON with this EXACT structure:
{
  "narrative_summary": "~500 word chronological summary as a single multi-sentence paragraph (can include multiple paragraphs)",
  "overview": "2-3 sentence overview of the main discussion",
  "key_topics": [
    "Topic 1",
    "Topic 2",
    "Topic 3",
    "Topic 4",
    "Topic 5"
  ],
  "main_takeaways": [
    "Concrete takeaway 1",
    "Concrete takeaway 2",
    "Concrete takeaway 3"
  ],
  "memorable_quotes": [
    {
      "text": "Quote text here",
      "speaker": "Speaker name if known, or 'Host' or 'Guest'",
      "context": "Brief context for why this quote is memorable"
    }
  ]
}

IMPORTANT:
- Return ONLY valid JSON, no markdown code fences or extra text.
- Narrative summary should be chronological and approx. 400–600 words.
- Overview should be 2–3 complete sentences.
- Include 5–7 key topics and 3–5 main takeaways where possible.
- Quotes can be an empty array if none stand out.
`;

  return await callLLM(prompt, { maxTokens: 3000 });
}

/**
 * Parse LLM summary response
 */
function parseSummaryResponse(response) {
  try {
    // Remove markdown code blocks if present
    let cleaned = response.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/```\n?/g, '');
    }

    const parsed = JSON.parse(cleaned);

    // Validate structure
    if (!parsed.narrative_summary || !parsed.overview || !Array.isArray(parsed.key_topics) || !Array.isArray(parsed.main_takeaways)) {
      throw new Error('Invalid summary structure');
    }

    return {
      narrative_summary: parsed.narrative_summary,
      overview: parsed.overview,
      key_topics: parsed.key_topics || [],
      main_takeaways: parsed.main_takeaways || [],
      memorable_quotes: parsed.memorable_quotes || []
    };

  } catch (error) {
    console.error('Failed to parse LLM response as JSON, using fallback');
    
    // Fallback: return the raw text as overview
    return {
      narrative_summary: response.substring(0, 1200),
      overview: response.substring(0, 500),
      key_topics: [],
      main_takeaways: [],
      memorable_quotes: []
    };
  }
}

/**
 * Validate input parameters
 */
function validateInputs(params) {
  if (!params) {
    throw new Error('Parameters are required');
  }

  if (!params.transcript_text) {
    throw new Error('transcript_text is required');
  }

  if (!params.episode_metadata) {
    throw new Error('episode_metadata is required');
  }

  const { title, podcast, episode_id } = params.episode_metadata;

  if (!title || !podcast || !episode_id) {
    throw new Error('episode_metadata must include title, podcast, and episode_id');
  }

  // Validate episode_id format
  if (!/^[a-zA-Z0-9_-]+$/.test(episode_id)) {
    throw new Error('episode_id must contain only alphanumeric characters, dashes, and underscores');
  }
}

export default { summaryAgent };
