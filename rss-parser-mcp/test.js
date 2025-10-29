/**
 * Test script for RSS parser agent
 * Run with: npm test
 */

import { rssParserAgent } from './agent.js';
import dotenv from 'dotenv';

dotenv.config();

async function runTest() {
  console.log('🧪 Testing RSS Parser Agent\n');

  // Test with popular podcast RSS feeds
  const testCases = [
    {
      name: "Lenny's Podcast",
      rss_url: 'https://api.substack.com/feed/podcast/10845.rss',
      podcast_id: 'lenny_podcast'
    },
    // Add more test cases as needed
    // {
    //   name: 'Your Favorite Podcast',
    //   rss_url: 'https://feeds.example.com/your-podcast',
    //   podcast_id: 'your_podcast'
    // }
  ];

  for (const testCase of testCases) {
    console.log('='.repeat(60));
    console.log(`Test: ${testCase.name}`);
    console.log('='.repeat(60) + '\n');

    try {
      // Test 1: Parse all episodes
      console.log('📡 Test 1: Parse all episodes\n');
      const result = await rssParserAgent({
        rss_url: testCase.rss_url,
        podcast_id: testCase.podcast_id
      });

      console.log('\n✅ TEST PASSED\n');
      console.log('Result:');
      console.log(`  Podcast: ${result.podcast_name}`);
      console.log(`  Total Episodes: ${result.total_episodes}`);
      console.log(`  New Episodes: ${result.new_episodes}`);
      
      // Show first 3 episodes
      console.log('\n📻 Latest Episodes:');
      result.episodes.slice(0, 3).forEach((episode, i) => {
        console.log(`\n  ${i + 1}. ${episode.title}`);
        console.log(`     ID: ${episode.episode_id}`);
        console.log(`     Published: ${episode.publish_date}`);
        console.log(`     Audio: ${episode.audio_url.substring(0, 60)}...`);
      });

      // Test 2: Filter for new episodes (since 7 days ago)
      console.log('\n\n📡 Test 2: Filter new episodes (last 7 days)\n');
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const filteredResult = await rssParserAgent({
        rss_url: testCase.rss_url,
        podcast_id: testCase.podcast_id,
        last_checked: sevenDaysAgo.toISOString()
      });

      console.log('\n✅ FILTER TEST PASSED\n');
      console.log(`  New episodes in last 7 days: ${filteredResult.new_episodes}`);
      
      if (filteredResult.new_episodes > 0) {
        console.log('\n  Episodes:');
        filteredResult.episodes.forEach((episode, i) => {
          console.log(`    ${i + 1}. ${episode.title}`);
          console.log(`       Published: ${episode.publish_date}`);
        });
      } else {
        console.log('  No new episodes in the last 7 days.');
      }

    } catch (error) {
      console.log('\n❌ TEST FAILED\n');
      console.error('Error:', error);
    }

    console.log('\n');
  }

  console.log('='.repeat(60));
  console.log('Testing complete!');
  console.log('='.repeat(60) + '\n');
}

runTest().catch(console.error);