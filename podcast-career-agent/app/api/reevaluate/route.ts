import { NextRequest, NextResponse } from 'next/server';
import { Orchestrator } from '@/lib/orchestrator';
import { getUserConfig } from '@/lib/storage';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { episode_id } = body || {};
    if (!episode_id) {
      return NextResponse.json({ error: 'episode_id is required' }, { status: 400 });
    }

    const userConfig = await getUserConfig();
    if (!userConfig.career_goal || !userConfig.current_role) {
      return NextResponse.json({ error: 'Please complete onboarding first' }, { status: 400 });
    }

    const careerPreference = {
      goal: userConfig.career_goal,
      current_role: userConfig.current_role,
      target_role: userConfig.target_role
    };

    const orchestrator = new Orchestrator();
    const result = await orchestrator.reevaluateRecommendation(episode_id, careerPreference, userConfig.user_id || 'demo_user');

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('API Error (reevaluate):', error);
    return NextResponse.json({ error: error?.message || 'Re-evaluation failed' }, { status: 500 });
  }
}

