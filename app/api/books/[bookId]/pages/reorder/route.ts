import { NextRequest, NextResponse } from 'next/server';
import { PageService } from '@/lib/pages/service';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId } = await params;
    const body = await request.json();
    const { pageIds } = body;

    if (!pageIds || !Array.isArray(pageIds)) {
      return NextResponse.json(
        { success: false, error: 'Invalid payload: pageIds array required' },
        { status: 400 }
      );
    }

    const success = await PageService.reorderPages(userId, bookId, pageIds);

    if (!success) {
      return NextResponse.json(
        { success: false, error: 'Failed to reorder pages' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, message: 'Pages reordered successfully' });
  } catch (error: any) {
    logger.error('Failed to reorder pages', error, 'API:Pages:REORDER');
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to reorder pages' },
      { status: 500 }
    );
  }
}
