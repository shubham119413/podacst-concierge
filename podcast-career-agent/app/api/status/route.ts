import { NextRequest, NextResponse } from 'next/server';
import { getEpisodeStatus, getCompletedRecommendations, getUserConfig } from '@/lib/storage';
import fs from 'fs/promises';
import path from 'path';
import { filestoreReadNode } from '@/lib/filestore';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const episodeId = searchParams.get('episode_id');

  // Single-episode status passthrough
  if (episodeId) {
    const status = await getEpisodeStatus(episodeId);
    return NextResponse.json(status || { status: 'not_found' });
  }

  // Aggregate completed recommendations and hydrate UI-ready payloads
  try {
    const completed = await getCompletedRecommendations();
    const READ_LOCAL_FIRST = String(process.env.READ_LOCAL_FIRST ?? 'true').toLowerCase() === 'true';
    const ENABLE_RSS_BACKFILL = String(process.env.ENABLE_RSS_BACKFILL ?? 'false').toLowerCase() === 'true';
    const userConfig = await getUserConfig();

    const recDir = path.join(process.cwd(), '..', 'recommendation-mcp', 'recommendations');
    const summaryDir = path.join(process.cwd(), '..', 'summary-mcp', 'summaries');

    const hydrated = await Promise.all(
      completed.map(async (item: any) => {
        const result: any = { episode_id: item.episode_id };
        const readSources: any = {};

        // Recommendation JSON (local-first by default to reduce latency)
        if (READ_LOCAL_FIRST) {
          if (item.recommendation_path) {
            try {
              const recPath = path.join(recDir, item.recommendation_path);
              const recJson = JSON.parse(await fs.readFile(recPath, 'utf-8'));
              result.relevance_score = recJson?.relevance?.score ?? null;
              result.relevance_explanation = recJson?.relevance?.explanation ?? '';
              result.generated_date = recJson?.generated_date ?? null;
              result.day_to_day_actions = recJson?.day_to_day_actions ?? [];
              result.two_year_strategic_moves = recJson?.two_year_strategic_moves ?? [];
              result.interesting_quotes = recJson?.interesting_quotes ?? [];
              readSources.recommendation = 'local';
            } catch {}
          }
          if (!result.relevance_explanation && item.recommendation_filestore_id) {
            try {
              const text = await filestoreReadNode(item.recommendation_filestore_id);
              const recJson = JSON.parse(text);
              result.relevance_score = recJson?.relevance?.score ?? null;
              result.relevance_explanation = recJson?.relevance?.explanation ?? '';
              result.generated_date = recJson?.generated_date ?? null;
              result.day_to_day_actions = recJson?.day_to_day_actions ?? [];
              result.two_year_strategic_moves = recJson?.two_year_strategic_moves ?? [];
              result.interesting_quotes = recJson?.interesting_quotes ?? [];
              readSources.recommendation = 'filestore';
            } catch {}
          }
        } else {
          if (item.recommendation_filestore_id) {
            try {
              const text = await filestoreReadNode(item.recommendation_filestore_id);
              const recJson = JSON.parse(text);
              result.relevance_score = recJson?.relevance?.score ?? null;
              result.relevance_explanation = recJson?.relevance?.explanation ?? '';
              result.generated_date = recJson?.generated_date ?? null;
              result.day_to_day_actions = recJson?.day_to_day_actions ?? [];
              result.two_year_strategic_moves = recJson?.two_year_strategic_moves ?? [];
              result.interesting_quotes = recJson?.interesting_quotes ?? [];
              readSources.recommendation = 'filestore';
            } catch {}
          }
          if (!result.relevance_explanation && item.recommendation_path) {
            try {
              const recPath = path.join(recDir, item.recommendation_path);
              const recJson = JSON.parse(await fs.readFile(recPath, 'utf-8'));
              result.relevance_score = recJson?.relevance?.score ?? null;
              result.relevance_explanation = recJson?.relevance?.explanation ?? '';
              result.generated_date = recJson?.generated_date ?? null;
              result.day_to_day_actions = recJson?.day_to_day_actions ?? [];
              result.two_year_strategic_moves = recJson?.two_year_strategic_moves ?? [];
              result.interesting_quotes = recJson?.interesting_quotes ?? [];
              readSources.recommendation = 'local';
            } catch {}
          }
        }

        // Summary metadata (local-first by default)
        if (READ_LOCAL_FIRST) {
          if (item.summary_path) {
            try {
              const summaryPath = path.join(summaryDir, item.summary_path);
              const summaryJson = JSON.parse(await fs.readFile(summaryPath, 'utf-8'));
              result.episode_title = summaryJson?.episode_metadata?.title ?? '';
              result.podcast_name = summaryJson?.episode_metadata?.podcast ?? '';
              result.publish_date = summaryJson?.episode_metadata?.publish_date ?? null;
              result.summary_overview = summaryJson?.overview ?? '';
              readSources.summary = 'local';
            } catch {}
          }
          if ((!result.episode_title || !result.podcast_name) && item.summary_filestore_id) {
            try {
              const text = await filestoreReadNode(item.summary_filestore_id);
              const summaryJson = JSON.parse(text);
              result.episode_title = summaryJson?.episode_metadata?.title ?? '';
              result.podcast_name = summaryJson?.episode_metadata?.podcast ?? '';
              result.publish_date = summaryJson?.episode_metadata?.publish_date ?? null;
              result.summary_overview = summaryJson?.overview ?? '';
              readSources.summary = 'filestore';
            } catch {}
          }
        } else {
          if (item.summary_filestore_id) {
            try {
              const text = await filestoreReadNode(item.summary_filestore_id);
              const summaryJson = JSON.parse(text);
              result.episode_title = summaryJson?.episode_metadata?.title ?? '';
              result.podcast_name = summaryJson?.episode_metadata?.podcast ?? '';
              result.publish_date = summaryJson?.episode_metadata?.publish_date ?? null;
              result.summary_overview = summaryJson?.overview ?? '';
              readSources.summary = 'filestore';
            } catch {}
          }
          if ((!result.episode_title || !result.podcast_name) && item.summary_path) {
            try {
              const summaryPath = path.join(summaryDir, item.summary_path);
              const summaryJson = JSON.parse(await fs.readFile(summaryPath, 'utf-8'));
              result.episode_title = summaryJson?.episode_metadata?.title ?? '';
              result.podcast_name = summaryJson?.episode_metadata?.podcast ?? '';
              result.publish_date = summaryJson?.episode_metadata?.publish_date ?? null;
              result.summary_overview = summaryJson?.overview ?? '';
              readSources.summary = 'local';
            } catch {}
          }
        }

        result.read_sources = readSources;

        result.read_sources = readSources;

        // Optional backfill: gated by env to avoid slow polls
        if (ENABLE_RSS_BACKFILL && !result.publish_date && result.podcast_name) {
          try {
            const match = (userConfig.podcasts || []).find(p => p.podcast_name === result.podcast_name);
            if (match?.rss_url) {
              const rssParserDir = path.join(process.cwd(), '..', 'rss-parser-mcp');
              const outputFile = path.join(rssParserDir, `output_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
              const tempScriptPath = path.join(rssParserDir, `temp_${Date.now()}_${Math.random().toString(36).slice(2)}.js`);
              const tempScript = `
import { rssParserAgent } from './agent.js';
import fs from 'fs/promises';
const originalLog = console.log; const originalError = console.error; console.log = () => {}; console.error = () => {};
rssParserAgent({ rss_url: ${JSON.stringify(match.rss_url)}, podcast_id: 'backfill' }).then(async r => {
  await fs.writeFile(${JSON.stringify(outputFile)}, JSON.stringify(r));
  console.log = originalLog; console.log('SUCCESS'); process.exit(0);
}).catch(async err => { await fs.writeFile(${JSON.stringify(outputFile)}, JSON.stringify({ success:false, error: err.message })); process.exit(1); });
`;
              await fs.writeFile(tempScriptPath, tempScript);
              try {
                // Execute
                const { exec } = await import('node:child_process');
                const { promisify } = await import('node:util');
                const execAsync = promisify(exec);
                await execAsync(`cd "${rssParserDir}" && node "${tempScriptPath}"`, { maxBuffer: 10 * 1024 * 1024, shell: '/bin/bash' });
                const text = await fs.readFile(outputFile, 'utf-8');
                const parsed = JSON.parse(text);
                const episodes = parsed?.episodes || [];
                let found = episodes.find((e: any) => e.episode_id === item.episode_id);
                if (!found && result.episode_title) {
                  found = episodes.find((e: any) => e.title === result.episode_title);
                }
                if (found?.publish_date) {
                  result.publish_date = found.publish_date;
                }
              } finally {
                await fs.unlink(tempScriptPath).catch(() => {});
                // keep output file cleanup best-effort
                await fs.unlink(outputFile).catch(() => {});
              }
            }
          } catch {}
        }

        return result;
      })
    );

    // Sort newest first by publish_date, then generated/completed dates
    const toTime = (v: any) => {
      if (!v) return 0;
      const t = Date.parse(v);
      return isNaN(t) ? 0 : t;
    };
    hydrated.sort((a: any, b: any) => {
      const aPub = toTime(a.publish_date);
      const bPub = toTime(b.publish_date);
      if (aPub !== bPub) return bPub - aPub;
      const aGen = toTime(a.generated_date);
      const bGen = toTime(b.generated_date);
      if (aGen !== bGen) return bGen - aGen;
      // Fall back to completed_at from original status entries if present
      const aComp = toTime((completed.find((c:any)=>c.episode_id===a.episode_id)||{}).completed_at);
      const bComp = toTime((completed.find((c:any)=>c.episode_id===b.episode_id)||{}).completed_at);
      return bComp - aComp;
    });

    return NextResponse.json(hydrated);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to read recommendations' },
      { status: 500 }
    );
  }
}
