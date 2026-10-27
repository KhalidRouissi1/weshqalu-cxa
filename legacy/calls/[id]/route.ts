import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

const allowedStatuses = ['received', 'analyzed', 'assigned', 'in_progress', 'resolved', 'closed'];

// PATCH /api/calls/[id] - update the complaint lifecycle status
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const numericId = Number(id);
    const body = await request.json();
    const status = typeof body.status === 'string' ? body.status : '';
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : '';

    if (!Number.isInteger(numericId) || numericId <= 0 || !allowedStatuses.includes(status)) {
      return NextResponse.json({ error: 'Invalid call id or status' }, { status: 400 });
    }

    const call = await db.updateCallStatus(numericId, status, note, 'admin');
    return NextResponse.json(call);
  } catch (error: any) {
    console.error('Error updating call status:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update call status' },
      { status: error.message === 'Call not found' ? 404 : 500 }
    );
  }
}

// DELETE /api/calls/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await db.deleteCall(Number(id));
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting call:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to delete call' },
      { status: 500 }
    );
  }
}
