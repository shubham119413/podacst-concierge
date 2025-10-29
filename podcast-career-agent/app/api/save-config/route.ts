import { NextRequest, NextResponse } from 'next/server';
import { getUserConfig, saveUserConfig } from '@/lib/storage';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { career_goal, current_role, target_role, llm_instructions } = body;

    const config = await getUserConfig();
    
    config.career_goal = career_goal;
    config.current_role = current_role;
    config.target_role = target_role;
    if (llm_instructions) {
      config.llm_instructions = {
        summary: llm_instructions.summary ?? config.llm_instructions?.summary ?? '',
        day_to_day_actions: llm_instructions.day_to_day_actions ?? config.llm_instructions?.day_to_day_actions ?? '',
        two_year_strategic_moves: llm_instructions.two_year_strategic_moves ?? config.llm_instructions?.two_year_strategic_moves ?? ''
      };
    }

    await saveUserConfig(config);

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to save config' },
      { status: 500 }
    );
  }
}
