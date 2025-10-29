/**
 * RSS Parser Agent - Core Logic
 * Fetches and parses podcast RSS feeds
 */

import { XMLParser } from 'fast-xml-parser';
import { fetchURL } from './utils/fetch.js';
import { storage } from './utils/storage.js';

/**
 * Main RSS parser agent function
 */
export async function rssParserAgent(params) {
  // Validate inputs
  validateInputs(params);

  const { rss_url, podcast_id, last_checked } = params;

  console.log(`\n🎯 RSS Parser Agent: Processing feed`);
  console.log(`   URL: ${rss_url}`);
  console.log(`   Podcast ID: ${podcast_id}`);
  if (last_checked) {
    console.log(`   Last checked: ${last_checked}`);
  }

  try {
    // Fetch RSS feed
    const rssXml = await fetchURL(rss_url);

    // Parse RSS XML
    const feed = parseRSS(rssXml);

    // Extract episodes
    const episodes = extractEpisodes(feed, podcast_id);

    // Filter new episodes if last_checked provided
    const filteredEpisodes = last_checked
      ? filterNewEpisodes(episodes, last_checked)
      : episodes;

    console.log(`✅ Parsing complete!`);
    console.log(`   Total episodes: ${episodes.length}`);
    console.log(`   New episodes: ${filteredEpisodes.length}`);

    // Save cache
    const cacheData = {
      podcast_id,
      podcast_name: feed.title,
      rss_url,
      last_checked: new Date().toISOString(),
      total_episodes: episodes.length,
      episodes: episodes
    };

    const cachePath = `${podcast_id}/feed_cache.json`;
    await storage.write(cachePath, JSON.stringify(cacheData, null, 2));

    // Return result
    return {
      success: true,
      podcast_id,
      podcast_name: feed.title,
      podcast_description: feed.description,
      total_episodes: episodes.length,
      new_episodes: filteredEpisodes.length,
      episodes: filteredEpisodes,
      cache_path: cachePath
    };

  } catch (error) {
    console.error(`❌ RSS parsing failed: ${error.message}`);

    throw {
      success: false,
      error: error.message,
      code: error.code || 'RSS_PARSE_ERROR',
      podcast_id,
      timestamp: new Date().toISOString()
    };
  }
}

/**
 * Parse RSS XML
 */
function parseRSS(xmlString) {
  try {
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_'
    });

    const result = parser.parse(xmlString);

    // Handle different RSS formats
    const channel = result.rss?.channel || result.feed;

    if (!channel) {
      throw new Error('Invalid RSS format: no channel or feed found');
    }

    return {
      title: channel.title || 'Unknown Podcast',
      description: channel.description || channel.subtitle || '',
      link: channel.link || '',
      items: Array.isArray(channel.item) ? channel.item : [channel.item]
    };

  } catch (error) {
    throw new Error(`Failed to parse RSS XML: ${error.message}`);
  }
}

/**
 * Extract episodes from feed
 */
function extractEpisodes(feed, podcastId) {
  const episodes = [];

  for (const item of feed.items) {
    if (!item) continue;

    // Find audio URL (enclosure)
    const enclosure = item.enclosure;
    let audioUrl = null;

    if (enclosure) {
      if (typeof enclosure === 'string') {
        audioUrl = enclosure;
      } else if (enclosure['@_url']) {
        audioUrl = enclosure['@_url'];
      } else if (Array.isArray(enclosure)) {
        const audioEnclosure = enclosure.find(e => 
          e['@_type']?.includes('audio') || e['@_url']?.match(/\.(mp3|m4a|wav)/)
        );
        audioUrl = audioEnclosure?.['@_url'];
      }
    }

    // Skip if no audio URL
    if (!audioUrl) continue;

    // Generate episode ID from title or guid
    const guid = item.guid?.['#text'] || item.guid || item.title;
    const episodeId = generateEpisodeId(podcastId, guid);

    // Parse publish date
    const publishDate = item.pubDate || item.published || item.date;

    episodes.push({
      episode_id: episodeId,
      title: item.title || 'Untitled Episode',
      description: item.description || item.summary || item['itunes:summary'] || '',
      audio_url: audioUrl,
      publish_date: publishDate ? new Date(publishDate).toISOString() : null,
      duration: item['itunes:duration'] || item.duration || null,
      guid: typeof guid === 'string' ? guid : JSON.stringify(guid)
    });
  }

  // Sort by publish date (newest first)
  episodes.sort((a, b) => {
    if (!a.publish_date) return 1;
    if (!b.publish_date) return -1;
    return new Date(b.publish_date) - new Date(a.publish_date);
  });

  return episodes;
}

/**
 * Filter episodes newer than last_checked date
 */
function filterNewEpisodes(episodes, lastChecked) {
  const lastCheckedDate = new Date(lastChecked);

  return episodes.filter(episode => {
    if (!episode.publish_date) return false;
    return new Date(episode.publish_date) > lastCheckedDate;
  });
}

/**
 * Generate episode ID from podcast ID and episode identifier
 */
function generateEpisodeId(podcastId, identifier) {
  // Handle case where identifier is not a string
  let idString = '';
  
  if (!identifier) {
    // If no identifier, use timestamp
    idString = `episode_${Date.now()}`;
  } else if (typeof identifier === 'string') {
    idString = identifier;
  } else if (typeof identifier === 'object') {
    // If it's an object, try to extract a string value
    idString = identifier['#text'] || identifier.value || JSON.stringify(identifier);
  } else {
    idString = String(identifier);
  }
  
  // Create a simple slug from the identifier
  const slug = idString
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .substring(0, 50);

  return `${podcastId}_${slug}`;
}

/**
 * Validate input parameters
 */
function validateInputs(params) {
  if (!params) {
    throw new Error('Parameters are required');
  }

  if (!params.rss_url) {
    throw new Error('rss_url is required');
  }

  if (!params.podcast_id) {
    throw new Error('podcast_id is required');
  }

  // Validate podcast_id format
  if (!/^[a-zA-Z0-9_-]+$/.test(params.podcast_id)) {
    throw new Error('podcast_id must contain only alphanumeric characters, dashes, and underscores');
  }

  // Validate RSS URL format
  if (!params.rss_url.startsWith('http://') && !params.rss_url.startsWith('https://')) {
    throw new Error('rss_url must be a valid HTTP(S) URL');
  }

  // Validate last_checked format if provided
  if (params.last_checked) {
    const date = new Date(params.last_checked);
    if (isNaN(date.getTime())) {
      throw new Error('last_checked must be a valid ISO 8601 date string');
    }
  }
}

export default { rssParserAgent };