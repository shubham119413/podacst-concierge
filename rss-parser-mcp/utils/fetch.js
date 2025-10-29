/**
 * Simple HTTP Fetch for RSS Feeds
 * No external dependencies - uses native fetch
 */

/**
 * Fetch content from URL
 */
export async function fetchURL(url, options = {}) {
  const { maxRetries = 3, timeout = 30000 } = options;

  console.log(`🌐 Fetching URL...`);
  console.log(`   URL: ${url}`);

  let lastError;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`   Attempt ${attempt}/${maxRetries}...`);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; PodcastRSSParser/1.0)',
          'Accept': 'application/rss+xml, application/xml, text/xml, */*'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const text = await response.text();

      console.log(`✅ Content fetched successfully`);
      console.log(`   Status: ${response.status}`);
      console.log(`   Length: ${text.length} chars`);

      return text;

    } catch (error) {
      lastError = error;
      
      if (error.name === 'AbortError') {
        console.error(`   ❌ Attempt ${attempt} failed: Request timeout`);
      } else {
        console.error(`   ❌ Attempt ${attempt} failed: ${error.message}`);
      }

      if (attempt < maxRetries) {
        const delay = 1000 * attempt;
        console.log(`   ⏳ Retrying in ${delay}ms...`);
        await sleep(delay);
      }
    }
  }

  throw new Error(`Failed to fetch URL after ${maxRetries} attempts: ${lastError.message}`);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export default { fetchURL };