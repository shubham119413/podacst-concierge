/**
 * Test script for summary agent
 * Run with: npm test
 */

import { summaryAgent } from './agent.js';
import { promises as fs } from 'fs';
import dotenv from 'dotenv';

dotenv.config();

async function runTest() {
  console.log('🧪 Testing Summary Agent\n');

  // Read transcript from transcription agent output
  const transcriptPath = '../transcription-mcp-python/transcripts/test_ep_001/transcript.txt';
  
  try {
    // Check if transcript exists
    await fs.access(transcriptPath);
  } catch {
    console.error('❌ Transcript not found!');
    console.error(`   Expected: ${transcriptPath}`);
    console.error('\n   Please run the transcription agent first:');
    console.error('   cd ../transcription-mcp-python');
    console.error('   source venv/bin/activate');
    console.error('   python test.py\n');
    process.exit(1);
  }

  // Read the transcript
  console.log('📖 Reading transcript...');
  const transcriptText = await fs.readFile(transcriptPath, 'utf-8');
  console.log(`   Length: ${transcriptText.length} characters\n`);

  // Test configuration
  const testCase = {
    transcript_text: transcriptText,
    episode_metadata: {
      title: "PM Interview Practice - Product Design Question",
      podcast: "Test Podcast",
      episode_id: "test_ep_001"
    }
  };

  console.log('='.repeat(60));
  console.log('Test: Podcast Summary Generation');
  console.log('='.repeat(60) + '\n');

  try {
    const result = await summaryAgent(testCase);
    
    console.log('\n✅ TEST PASSED\n');
    console.log('Result:');
    console.log(JSON.stringify(result, null, 2));
    
    // Display summary in readable format
    console.log('\n' + '='.repeat(60));
    console.log('📊 SUMMARY');
    console.log('='.repeat(60) + '\n');
    
    console.log('📝 Overview:');
    console.log(`   ${result.summary.overview}\n`);
    
    console.log('🎯 Key Topics:');
    result.summary.key_topics.forEach((topic, i) => {
      console.log(`   ${i + 1}. ${topic}`);
    });
    console.log();
    
    console.log('💡 Main Takeaways:');
    result.summary.main_takeaways.forEach((takeaway, i) => {
      console.log(`   ${i + 1}. ${takeaway}`);
    });
    console.log();
    
    if (result.summary.memorable_quotes && result.summary.memorable_quotes.length > 0) {
      console.log('💬 Memorable Quotes:');
      result.summary.memorable_quotes.forEach((quote, i) => {
        console.log(`   ${i + 1}. "${quote.text}"`);
        console.log(`      - ${quote.speaker}`);
        console.log(`      Context: ${quote.context}\n`);
      });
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