import { NextRequest, NextResponse } from 'next/server';
import { PageService } from '@/lib/pages/service';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string; pageId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId, pageId } = await params;

    const success = await PageService.deletePage(userId, bookId, pageId);

    if (!success) {
      return NextResponse.json(
        { success: false, error: 'Page not found or failed to delete' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: 'Page deleted successfully' });
  } catch (error: any) {
    logger.error('Failed to delete page', error, 'API:Pages:DELETE');
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to delete page' },
      { status: 500 }
    );
  }
}
