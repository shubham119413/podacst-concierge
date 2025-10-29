import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs/promises';

const execAsync = promisify(exec);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { rss_url, podcast_id, last_checked } = body;

    const rssParserDir = path.join(process.cwd(), '..', 'rss-parser-mcp');
    const outputFile = path.join(rssParserDir, `output_${Date.now()}.json`);
    
    // Create a wrapper script that writes result to file
    const tempScriptPath = path.join(rssParserDir, `temp_${Date.now()}.js`);
    const tempScript = `
import { rssParserAgent } from './agent.js';
import fs from 'fs/promises';

// Suppress all console.log from the agent
const originalLog = console.log;
const originalError = console.error;
console.log = () => {};
console.error = () => {};

rssParserAgent({
  rss_url: '${rss_url.replace(/'/g, "\\'")}',
  podcast_id: '${podcast_id.replace(/'/g, "\\'")}',
  last_checked: ${last_checked ? `'${String(last_checked).replace(/'/g, "\\'")}'` : 'undefined'}
}).then(async result => {
  // Write result to file instead of stdout
  await fs.writeFile('${outputFile.replace(/'/g, "\\'")}', JSON.stringify(result, null, 2));
  console.log = originalLog;
  console.log('SUCCESS');
  process.exit(0);
}).catch(async error => {
  console.log = originalLog;
  console.error = originalError;
  await fs.writeFile('${outputFile.replace(/'/g, "\\'")}', JSON.stringify({ success: false, error: error.message }));
  process.exit(1);
});
`;

    await fs.writeFile(tempScriptPath, tempScript);

    try {
      // Execute script
      await execAsync(
        `cd "${rssParserDir}" && node "${tempScriptPath}"`,
        { 
          maxBuffer: 10 * 1024 * 1024,
          shell: '/bin/bash'
        }
      );

      // Read result from file
      const resultText = await fs.readFile(outputFile, 'utf-8');
      const result = JSON.parse(resultText);
      
      return NextResponse.json(result);

    } finally {
      // Cleanup temp files
      await fs.unlink(tempScriptPath).catch(() => {});
      await fs.unlink(outputFile).catch(() => {});
    }

  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch episodes' },
      { status: 500 }
    );
  }
}
