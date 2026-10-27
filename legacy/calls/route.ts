import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { analyzeComplaint } from '@/services/aiService';
import { mapCategoryToDB, mapCategoryToAuthority, generateRandomPhoneNumber } from '@/utils/mappers';
import { detectAndRegisterDuplicates } from '@/services/duplicateDetectionService';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// GET /api/calls
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const authority = searchParams.get('authority') || undefined;
    const category = searchParams.get('category') || undefined;
    const urgency = searchParams.get('urgency') || undefined;
    const search = searchParams.get('search') || undefined;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);

    const { data: calls, count } = await db.getCalls({ authority, category, urgency, search, page, limit });

    return NextResponse.json({
      calls,
      total: count || 0,
      page,
      totalPages: Math.ceil((count || 0) / limit)
    });
  } catch (error: any) {
    console.error('Error fetching calls:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch calls' },
      { status: 500 }
    );
  }
}

// POST /api/calls
export async function POST(request: NextRequest) {
  try {
    let body: any = {};
    try {
      body = await request.json();
    } catch (e) { }

    const searchParams = request.nextUrl.searchParams;

    const data = {
      full_name: searchParams.get('full_name') || body.full_name,
      district: searchParams.get('district') || body.district,
      neighborhood: searchParams.get('neighborhood') || body.neighborhood,
      phone_number: searchParams.get('phone_number') || body.phone_number,
      reason_of_call: searchParams.get('reason_of_call') || body.reason_of_call,
      transcript: searchParams.get('transcript') || body.transcript,
      summary: searchParams.get('summary') || body.summary
    };

    const full_name = typeof data.full_name === 'string' ? data.full_name.trim() : '';
    const district = typeof data.district === 'string' ? data.district.trim() : '';
    const neighborhood = typeof data.neighborhood === 'string' ? data.neighborhood.trim() : '';
    const phone_number = typeof data.phone_number === 'string' ? data.phone_number.trim() : '';
    const reason_of_call = typeof data.reason_of_call === 'string' ? data.reason_of_call.trim() : '';
    const transcript = typeof data.transcript === 'string' ? data.transcript.trim() : '';
    const summary = typeof data.summary === 'string' ? data.summary.trim() : '';

    if (full_name.length < 2 || transcript.length < 10) {
      return NextResponse.json(
        { error: 'الاسم ووصف البلاغ التفصيلي مطلوبان' },
        { status: 400 }
      );
    }
    if (full_name.length > 120 || transcript.length > 8000 || reason_of_call.length > 4000) {
      return NextResponse.json({ error: 'حجم البيانات المدخلة يتجاوز الحد المسموح' }, { status: 400 });
    }
    if (phone_number && !/^\+?\d[\d\s-]{7,18}$/.test(phone_number)) {
      return NextResponse.json({ error: 'رقم الجوال غير صالح' }, { status: 400 });
    }

    const callText = reason_of_call || transcript;
    const finalPhoneNumber = phone_number || generateRandomPhoneNumber();

    // AI analysis
    let analysis;
    try {
      analysis = await analyzeComplaint(callText);
    } catch (aiError: any) {
      console.error('AI analysis error:', aiError);
      return NextResponse.json(
        { error: `AI analysis failed: ${aiError.message}` },
        { status: 500 }
      );
    }

    const dbCategory = mapCategoryToDB(analysis.category);
    const authority = mapCategoryToAuthority(analysis.category);
    const urgentLevel = analysis.urgency_level;
    const finalSummary = summary || analysis.summary;

    // Extract city from district if provided (format: "City - District" or just "City")
    let city: string | undefined = undefined;
    if (district) {
      if (district.includes(' - ')) {
        city = district.split(' - ')[0].trim();
      } else {
        city = district.trim();
      }
    }

    // Create call
    const call = await db.createCall({
      full_name,
      district: district || undefined,
      neighborhood: neighborhood || undefined,
      city: city,
      phone_number: finalPhoneNumber,
      urgent_level: urgentLevel,
      reason_of_call: callText,
      summary: finalSummary,
      transcript,
      authority,
      category: dbCategory,
      analysis: analysis as unknown as Record<string, unknown>,
    });

    // Create task
    const priorityMap: Record<string, string> = {
      'Dangerous': 'urgent',
      'High': 'high',
      'Normal': 'medium',
      'Low': 'low'
    };

    await db.createTask({
      call_id: call.id,
      authority,
      title: `Handle call from ${full_name} - ${finalSummary.substring(0, 50)}${finalSummary.length > 50 ? '...' : ''}`,
      description: `Call ID: ${call.id}\nReason: ${callText}\nSummary: ${finalSummary}`,
      priority: priorityMap[urgentLevel] || 'medium'
    });

    let duplicateResult = null;
    try {
      duplicateResult = await detectAndRegisterDuplicates({
        id: call.id,
        summary: finalSummary,
        reason_of_call: callText,
        category: dbCategory,
        authority,
        city,
        neighborhood: neighborhood || null,
      });
    } catch (duplicateError) {
      console.error('Duplicate detection error:', duplicateError);
    }

    return NextResponse.json({
      ...call,
      duplicate_group: duplicateResult?.groupKey || null,
      duplicate_count: duplicateResult?.matches || 1,
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating call:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create call' },
      { status: 500 }
    );
  }
}
