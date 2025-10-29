/**
 * ATXP LLM Gateway client
 */

import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

if (!process.env.ATXP_CONNECTION) {
  throw new Error('ATXP_CONNECTION environment variable is required');
}

const openai = new OpenAI({
  apiKey: process.env.ATXP_CONNECTION,
  baseURL: 'https://llm.atxp.ai/v1'
});

/**
 * Call LLM for chat completion
 */
export async function callLLM(prompt, options = {}) {
  const {
    model = process.env.LLM_MODEL || 'anthropic/claude-sonnet-4-5-20250929',
    temperature = 0.7,
    maxTokens = 4000,
    maxRetries = 3
  } = options;

  console.log(`🤖 Calling LLM...`);
  console.log(`   Model: ${model}`);

  let lastError;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`   Attempt ${attempt}/${maxRetries}...`);

      const response = await openai.chat.completions.create({
        model: model,
        messages: [
          {
            role: 'system',
            content: 'You are an expert career advisor who provides actionable, personalized guidance based on podcast content. Focus on concrete, implementable advice.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: temperature,
        max_tokens: maxTokens
      });

      const content = response.choices[0].message.content;
      console.log(`✅ LLM response received (${content.length} chars)`);

      return content;

    } catch (error) {
      lastError = error;
      console.error(`   ❌ Attempt ${attempt} failed: ${error.message}`);

      if (attempt < maxRetries) {
        const delay = 1000 * attempt;
        console.log(`   ⏳ Retrying in ${delay}ms...`);
        await sleep(delay);
      }
    }
  }

  throw new Error(`LLM call failed after ${maxRetries} attempts: ${lastError.message}`);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export default { callLLM };