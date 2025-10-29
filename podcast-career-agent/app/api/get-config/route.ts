import { NextResponse } from 'next/server';
import { getUserConfig } from '@/lib/storage';

export async function GET() {
  try {
    const config = await getUserConfig();
    return NextResponse.json(config);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to get config' },
      { status: 500 }
    );
  }
}