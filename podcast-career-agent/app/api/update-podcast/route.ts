import { NextRequest, NextResponse } from 'next/server';
import { getUserConfig, saveUserConfig } from '@/lib/storage';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { podcast_id, patch } = body || {};
    if (!podcast_id || typeof patch !== 'object') {
      return NextResponse.json({ error: 'podcast_id and patch required' }, { status: 400 });
    }

    const cfg = await getUserConfig();
    const idx = cfg.podcasts.findIndex(p => p.podcast_id === podcast_id);
    if (idx === -1) {
      return NextResponse.json({ error: 'podcast not found' }, { status: 404 });
    }

    cfg.podcasts[idx] = { ...cfg.podcasts[idx], ...patch };
    await saveUserConfig(cfg);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'failed to update podcast' }, { status: 500 });
  }
}

