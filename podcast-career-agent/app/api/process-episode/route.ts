import { NextRequest, NextResponse } from 'next/server';
import { Orchestrator } from '@/lib/orchestrator';
import { getUserConfig } from '@/lib/storage';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { episode_id, audio_url, episode_metadata } = body;

    // Get user's career preference
    const userConfig = await getUserConfig();
    
    if (!userConfig.career_goal || !userConfig.current_role) {
      return NextResponse.json(
        { error: 'Please complete onboarding first' },
        { status: 400 }
      );
    }

    const careerPreference = {
      goal: userConfig.career_goal,
      current_role: userConfig.current_role,
      target_role: userConfig.target_role
    };

    const orchestrator = new Orchestrator();
    
    // Start processing (this will take ~2 minutes)
    const result = await orchestrator.processEpisode(
      episode_id,
      audio_url,
      episode_metadata,
      careerPreference
    );

    return NextResponse.json(result);

  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Processing failed' },
      { status: 500 }
    );
  }
}