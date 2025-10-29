import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import { filestoreReadNode } from '@/lib/filestore';
import { getEpisodeStatus } from '@/lib/storage';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const episodeId = searchParams.get('episode_id');
    if (!episodeId) {
      return NextResponse.json({ error: 'episode_id required' }, { status: 400 });
    }

    const status = await getEpisodeStatus(episodeId);
    if (!status?.summary_path && !status?.summary_filestore_id) {
      return NextResponse.json({ error: 'summary not found' }, { status: 404 });
    }

    let json: any = null;
    let read_source: 'filestore' | 'local' | 'none' = 'none';
    const READ_LOCAL_FIRST = String(process.env.READ_LOCAL_FIRST ?? 'true').toLowerCase() === 'true';

    if (READ_LOCAL_FIRST && status.summary_path) {
      try {
        const summaryDir = path.join(process.cwd(), '..', 'summary-mcp', 'summaries');
        const summaryPath = path.join(summaryDir, status.summary_path);
        const raw = await fs.readFile(summaryPath, 'utf-8');
        json = JSON.parse(raw);
        read_source = 'local';
      } catch {}
    }

    if (!json && status.summary_filestore_id) {
      try {
        const text = await filestoreReadNode(status.summary_filestore_id);
        json = JSON.parse(text);
        read_source = 'filestore';
      } catch {}
    }
    if (!json && !READ_LOCAL_FIRST && status.summary_path) {
      const summaryDir = path.join(process.cwd(), '..', 'summary-mcp', 'summaries');
      const summaryPath = path.join(summaryDir, status.summary_path);
      const raw = await fs.readFile(summaryPath, 'utf-8');
      json = JSON.parse(raw);
      read_source = 'local';
    }
    if (!json) {
      return NextResponse.json({ error: 'summary not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      episode_metadata: json.episode_metadata || {},
      narrative_summary: json.narrative_summary || '',
      overview: json.overview || '',
      key_topics: json.key_topics || [],
      main_takeaways: json.main_takeaways || [],
      memorable_quotes: json.memorable_quotes || [],
      read_source
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'failed to read summary' }, { status: 500 });
  }
}
