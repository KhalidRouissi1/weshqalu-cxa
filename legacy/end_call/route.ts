import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { extractCallInfoFromTranscript } from '@/services/webhookExtractionService';
import { analyzeComplaint } from '@/services/aiService';
import { mapCategoryToDB, mapCategoryToAuthority, generateRandomPhoneNumber } from '@/utils/mappers';
import { detectAndRegisterDuplicates } from '@/services/duplicateDetectionService';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const webhookHeaders = {
  Allow: 'GET, POST, OPTIONS',
};

// Process webhook
async function processWebhook(transcript: string) {
  const extractedInfo = await extractCallInfoFromTranscript(transcript);
  const analysis = await analyzeComplaint(extractedInfo.reason_of_call || transcript);
  
  const dbCategory = mapCategoryToDB(analysis.category);
  const authority = mapCategoryToAuthority(analysis.category);
  const urgentLevel = analysis.urgency_level;
  const summary = extractedInfo.summary || analysis.summary;
  const phoneNumber = extractedInfo.phone_number || generateRandomPhoneNumber();

  // Extract city from district if provided
  let city: string | undefined = undefined;
  if (extractedInfo.district) {
    if (extractedInfo.district.includes(' - ')) {
      city = extractedInfo.district.split(' - ')[0].trim();
    } else {
      city = extractedInfo.district.trim();
    }
  }

  // Create call
  const call = await db.createCall({
    full_name: extractedInfo.full_name,
    district: extractedInfo.district || undefined,
    neighborhood: extractedInfo.neighborhood || undefined,
    city: city,
    phone_number: phoneNumber,
    urgent_level: urgentLevel,
    reason_of_call: extractedInfo.reason_of_call,
    summary,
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
    title: `Handle call from ${extractedInfo.full_name} - ${summary.substring(0, 50)}${summary.length > 50 ? '...' : ''}`,
    description: `Call ID: ${call.id}\nReason: ${extractedInfo.reason_of_call}\nSummary: ${summary}`,
    priority: priorityMap[urgentLevel] || 'medium'
  });

  await detectAndRegisterDuplicates({
    id: call.id,
    summary,
    reason_of_call: extractedInfo.reason_of_call,
    category: dbCategory,
    authority,
    city,
    neighborhood: extractedInfo.neighborhood || null,
  }).catch((error) => console.error('Duplicate detection error:', error));

  console.log(`✅ Webhook processed: Call ID ${call.id}`);
}

// GET /api/end_call
export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      message: 'Webhook endpoint is ready. Send POST call_end events here.',
      expected_method: 'POST',
      expected_event_type: 'call_end',
    },
    { status: 200, headers: webhookHeaders }
  );
}

// OPTIONS /api/end_call
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...webhookHeaders,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}

// POST /api/end_call
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body.event_type !== 'call_end' || !body.data?.transcription) {
      return NextResponse.json(
        { error: 'Invalid webhook: expected call_end event with transcription' },
        { status: 400 }
      );
    }

    const transcript = body.data.transcription
      .map((item: any) => {
        if (item.Agent) return `Agent: ${item.Agent}`;
        if (item.User) return `User: ${item.User}`;
        return '';
      })
      .filter((text: string) => text.trim())
      .join('\n');

    if (!transcript) {
      return NextResponse.json(
        { error: 'No transcript found in webhook' },
        { status: 400 }
      );
    }

    processWebhook(transcript).catch(console.error);

    return NextResponse.json(
      { success: true, message: 'Processing...' },
      { status: 202, headers: webhookHeaders }
    );
  } catch (error: any) {
    console.error('Webhook error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process webhook' },
      { status: 500 }
    );
  }
}
