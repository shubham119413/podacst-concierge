import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import { getEpisodeStatus, deleteEpisodeRecord } from '@/lib/storage';
import { filestoreDeleteNode } from '@/lib/filestore';

async function safeRm(targetPath: string) {
  try {
    await fs.rm(targetPath, { recursive: true, force: true });
  } catch {
    // ignore
  }
}

export async function POST(request: NextRequest) {
  try {
    const { episode_id } = await request.json();
    if (!episode_id) {
      return NextResponse.json({ error: 'episode_id required' }, { status: 400 });
    }

    const status = await getEpisodeStatus(episode_id);

    // Remove recommendation file/folder
    if (status?.recommendation_path) {
      const recRoot = path.join(process.cwd(), '..', 'recommendation-mcp', 'recommendations');
      const recFull = path.join(recRoot, status.recommendation_path);
      await safeRm(path.dirname(recFull));
    }
    if (status?.recommendation_filestore_id) {
      try { await filestoreDeleteNode(status.recommendation_filestore_id); } catch {}
    }

    // Remove summary file/folder
    if (status?.summary_path) {
      const sumRoot = path.join(process.cwd(), '..', 'summary-mcp', 'summaries');
      const sumFull = path.join(sumRoot, status.summary_path);
      await safeRm(path.dirname(sumFull));
    }
    if (status?.summary_filestore_id) {
      try { await filestoreDeleteNode(status.summary_filestore_id); } catch {}
    }

    // Remove transcript file/folder
    if (status?.transcript_path) {
      const trRoot = path.join(process.cwd(), '..', 'transcription-mcp-python');
      const trFull = path.join(trRoot, status.transcript_path);
      await safeRm(path.dirname(trFull));
    }
    if (status?.transcript_filestore_id) {
      try { await filestoreDeleteNode(status.transcript_filestore_id); } catch {}
    }

    // Remove processing record
    await deleteEpisodeRecord(episode_id);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to delete episode' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  // Support DELETE with JSON body
  return POST(request);
}
