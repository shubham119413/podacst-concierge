/**
 * Recommendation Agent - Core Logic
 * Generates personalized career recommendations from podcast summaries
 */

import { callLLM } from './utils/atxp.js';
import { storage } from './utils/storage.js';

/**
 * Main recommendation agent function
 */
export async function recommendationAgent(params) {
  // Validate inputs
  validateInputs(params);

  const { summary, career_preference, user_id } = params;
  const { episode_id } = summary.episode_metadata;

  console.log(`\n🎯 Recommendation Agent: Analyzing for user ${user_id}`);
  console.log(`   Episode: ${summary.episode_metadata.title}`);
  console.log(`   Career Goal: ${career_preference.goal}`);

  try {
    // Generate recommendations with LLM
    const recommendations = await generateRecommendations(summary, career_preference);

    // Parse the LLM response
    const parsedRecs = parseRecommendationResponse(recommendations);

    // Prepare final output
    const result = {
      user_id,
      episode_id,
      generated_date: new Date().toISOString().split('T')[0],
      career_preference: {
        goal: career_preference.goal,
        current_role: career_preference.current_role,
        target_role: career_preference.target_role
      },
      relevance: parsedRecs.relevance,
      day_to_day_actions: parsedRecs.day_to_day_actions,
      two_year_strategic_moves: parsedRecs.two_year_strategic_moves,
      interesting_quotes: parsedRecs.interesting_quotes
    };

    // Save to storage
    const recoPath = `${episode_id}/recommendations_${user_id}.json`;
    await storage.write(recoPath, JSON.stringify(result, null, 2));

    console.log(`✅ Recommendations complete!`);
    console.log(`   Saved to: ${recoPath}`);
    console.log(`   Relevance: ${result.relevance.score}/10`);

    return {
      success: true,
      recommendation_path: recoPath,
      recommendations: result,
      full_path: storage.getFullPath(recoPath)
    };

  } catch (error) {
    console.error(`❌ Recommendation failed: ${error.message}`);

    throw {
      success: false,
      error: error.message,
      code: error.code || 'RECOMMENDATION_ERROR',
      episode_id,
      user_id,
      timestamp: new Date().toISOString()
    };
  }
}

/**
 * Generate recommendations using LLM
 * 
 * ⚠️  IMPORTANT: This is where you can modify the recommendation instructions!
 * Update this prompt to change how recommendations are generated.
 */
async function generateRecommendations(summary, careerPreference) {
  // This prompt can be easily modified to change recommendation format/focus
  const prompt = `
You are a career advisor analyzing podcast content for personalized recommendations.

USER'S CAREER CONTEXT:
- Goal: ${careerPreference.goal}
- Current Role: ${careerPreference.current_role}
- Target Role: ${careerPreference.target_role || 'Not specified'}

PODCAST SUMMARY:
Title: ${summary.episode_metadata.title}
Podcast: ${summary.episode_metadata.podcast}

Overview: ${summary.overview}

Key Topics:
${summary.key_topics.map((topic, i) => `${i + 1}. ${topic}`).join('\n')}

Main Takeaways:
${summary.main_takeaways.map((takeaway, i) => `${i + 1}. ${takeaway}`).join('\n')}

---

Based on this podcast summary and the user's career context, provide career-specific guidance.

Return ONLY valid JSON with this EXACT structure:
{
  "relevance": {
    "score": 8,
    "explanation": "Brief explanation of why this podcast is relevant to their career goal"
  },
  "day_to_day_actions": [
    {
      "action": "Specific action they can take tomorrow",
      "why": "Why this matters for their career",
      "effort": "Low/Medium/High",
      "impact": "Low/Medium/High",
      "how": "Concrete steps to implement this"
    }
  ],
  "two_year_strategic_moves": [
    {
      "move": "Long-term career positioning strategy",
      "how": [
        "Month 1-3: First steps",
        "Month 4-6: Building momentum",
        "Month 7-12: Establishing expertise",
        "Month 13-24: Leveraging position"
      ],
      "why": "How this builds their career moat",
      "career_moat_value": "High/Medium/Low - why this differentiates them"
    }
  ],
  "interesting_quotes": [
    "Short compelling quote or snippet from the episode",
    "Another quote/snippet"
  ]
}

IMPORTANT INSTRUCTIONS:
- Relevance score must be 1-10 and must reflect DIRECT usefulness to the product management function.
- Treat the user's time as scarce: if the discussion is mostly general tech news, industry announcements, or vendor feature updates with no PM practice implications (prioritization, discovery, product strategy, roadmap, experimentation, metrics, stakeholder mgmt, org/process), give a LOW score (\u2264 3).
- If the discussion is largely unrelated to product or tech (e.g., broad business/finance/life topics) give NOT USEFUL (1-2).
- Only score 10 when the content is a game changer for PMs (frameworks, case studies, repeatable tactics directly applicable to PM work this quarter).
- Use this mapping when deciding score (do not include in output): 1-2 Not useful; >2-6 Neutral; >6-9 Useful; 10 Game changer.
- Include 2-3 day-to-day actions (actionable tomorrow, low friction)
- Include 2 strategic moves (bigger career positioning plays over 2 years)
- Day-to-day actions should be LOW EFFORT but MEANINGFUL IMPACT
- Strategic moves should show clear timeline and reasoning
- Include 2-4 interesting quotes/snippets that capture useful insights
- Be concrete and actionable - no vague advice
- Return ONLY valid JSON, no markdown code blocks or extra text
`;

  return await callLLM(prompt, { maxTokens: 3000 });
}

/**
 * Parse LLM recommendation response
 */
function parseRecommendationResponse(response) {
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
    if (!parsed.relevance || !parsed.relevance.score) {
      throw new Error('Missing relevance score');
    }

    if (!Array.isArray(parsed.day_to_day_actions)) {
      throw new Error('day_to_day_actions must be an array');
    }

    if (!Array.isArray(parsed.two_year_strategic_moves)) {
      throw new Error('two_year_strategic_moves must be an array');
    }

    return {
      relevance: {
        score: parsed.relevance.score,
        explanation: parsed.relevance.explanation || ''
      },
      day_to_day_actions: parsed.day_to_day_actions || [],
      two_year_strategic_moves: parsed.two_year_strategic_moves || [],
      interesting_quotes: parsed.interesting_quotes || []
    };

  } catch (error) {
    console.error('Failed to parse LLM response as JSON');
    console.error('Response:', response);
    
    // Fallback: return minimal structure
    return {
      relevance: {
        score: 5,
        explanation: 'Could not parse LLM response'
      },
      day_to_day_actions: [],
      two_year_strategic_moves: [],
      interesting_quotes: []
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

  if (!params.summary) {
    throw new Error('summary is required');
  }

  if (!params.career_preference) {
    throw new Error('career_preference is required');
  }

  if (!params.user_id) {
    throw new Error('user_id is required');
  }

  const { goal, current_role } = params.career_preference;

  if (!goal) {
    throw new Error('career_preference.goal is required');
  }

  if (!current_role) {
    throw new Error('career_preference.current_role is required');
  }

  // Validate user_id format
  if (!/^[a-zA-Z0-9_-]+$/.test(params.user_id)) {
    throw new Error('user_id must contain only alphanumeric characters, dashes, and underscores');
  }
}

export default { recommendationAgent };
