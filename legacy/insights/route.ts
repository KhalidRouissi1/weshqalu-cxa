import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const insights = await db.getProblemInsights();
    return NextResponse.json({ insights });
  } catch (error: any) {
    console.error('Error fetching problem insights:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch insights' }, { status: 500 });
  }
}
