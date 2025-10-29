import { NextRequest, NextResponse } from 'next/server';
import { addPodcast } from '@/lib/storage';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { podcast_id, podcast_name, rss_url } = body;

    await addPodcast({
      podcast_id,
      podcast_name,
      rss_url,
      added_date: new Date().toISOString()
    });

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to add podcast' },
      { status: 500 }
    );
  }
}