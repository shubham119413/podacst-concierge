import { NextRequest, NextResponse } from 'next/server';
import { removePodcast } from '@/lib/storage';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { podcast_id } = body || {};
    if (!podcast_id) {
      return NextResponse.json({ error: 'podcast_id required' }, { status: 400 });
    }

    await removePodcast(podcast_id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to remove podcast' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  return POST(request);
}

