import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ trackingCode: string }> }
) {
  try {
    const { trackingCode } = await params;
    const phoneLast4 = request.nextUrl.searchParams.get('phoneLast4') || '';

    if (!/^TBK-[A-Z0-9-]{6,32}$/i.test(trackingCode) || !/^\d{4}$/.test(phoneLast4)) {
      return NextResponse.json({ error: 'أدخل رقم تتبع صحيحًا وآخر أربعة أرقام من الجوال' }, { status: 400 });
    }

    const complaint = await db.trackCall(trackingCode, phoneLast4);
    return NextResponse.json({ complaint });
  } catch (error: any) {
    const notFound = error.message === 'Call not found';
    return NextResponse.json(
      { error: notFound ? 'لم يتم العثور على بلاغ مطابق للبيانات المدخلة' : 'تعذر جلب حالة البلاغ' },
      { status: notFound ? 404 : 500 }
    );
  }
}
