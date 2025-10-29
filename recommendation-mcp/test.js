/**
 * Test script for recommendation agent
 * Run with: npm test
 */

import { recommendationAgent } from './agent.js';
import { promises as fs } from 'fs';
import dotenv from 'dotenv';

dotenv.config();

async function runTest() {
  console.log('🧪 Testing Recommendation Agent\n');

  // Read summary from summary agent output
  const summaryPath = '../summary-mcp/summaries/test_ep_001/summary.json';
  
  try {
    // Check if summary exists
    await fs.access(summaryPath);
  } catch {
    console.error('❌ Summary not found!');
    console.error(`   Expected: ${summaryPath}`);
    console.error('\n   Please run the summary agent first:');
    console.error('   cd ../summary-mcp');
    console.error('   npm test\n');
    process.exit(1);
  }

  // Read the summary
  console.log('📖 Reading summary...');
  const summaryJson = await fs.readFile(summaryPath, 'utf-8');
  const summaryData = JSON.parse(summaryJson);
  console.log(`   Episode: ${summaryData.episode_metadata.title}\n`);

  // Test configuration
  const testCase = {
    summary: summaryData,
    career_preference: {
      goal: 'Become a senior PM at a tech company',
      current_role: 'Product Manager',
      target_role: 'Senior Product Manager'
    },
    user_id: 'test_user_001'
  };

  console.log('='.repeat(60));
  console.log('Test: Career Recommendation Generation');
  console.log('='.repeat(60) + '\n');

  try {
    const result = await recommendationAgent(testCase);
    
    console.log('\n✅ TEST PASSED\n');
    console.log('Result:');
    console.log(JSON.stringify(result, null, 2));
    
    // Display recommendations in readable format
    console.log('\n' + '='.repeat(60));
    console.log('💼 CAREER RECOMMENDATIONS');
    console.log('='.repeat(60) + '\n');
    
    const recs = result.recommendations;
    
    console.log(`📊 Relevance: ${recs.relevance.score}/10`);
    console.log(`   ${recs.relevance.explanation}\n`);
    
    console.log('⚡ Day-to-Day Actions:');
    recs.day_to_day_actions.forEach((action, i) => {
      console.log(`\n   ${i + 1}. ${action.action}`);
      console.log(`      Why: ${action.why}`);
      console.log(`      Effort: ${action.effort} | Impact: ${action.impact}`);
      console.log(`      How: ${action.how}`);
    });
    console.log();
    
    console.log('🎯 Two-Year Strategic Moves:');
    recs.two_year_strategic_moves.forEach((move, i) => {
      console.log(`\n   ${i + 1}. ${move.move}`);
      console.log(`      Why: ${move.why}`);
      console.log(`      Career Moat Value: ${move.career_moat_value}`);
      console.log(`      Timeline:`);
      move.how.forEach(step => {
        console.log(`        - ${step}`);
      });
    });
    console.log();
    
    if (recs.skills_to_develop && recs.skills_to_develop.length > 0) {
      console.log('🛠️  Skills to Develop:');
      recs.skills_to_develop.forEach((skill, i) => {
        console.log(`   ${i + 1}. ${skill}`);
      });
      console.log();
    }

  } catch (error) {
    console.log('\n❌ TEST FAILED\n');
    console.error('Error:', error);
  }

  console.log('='.repeat(60));
  console.log('Testing complete!');
  console.log('='.repeat(60) + '\n');
}

runTest().catch(console.error);