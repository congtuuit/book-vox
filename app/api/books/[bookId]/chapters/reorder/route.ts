import { NextRequest, NextResponse } from 'next/server';
import { ChapterService } from '@/lib/chapters/service';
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
    const { chapterIds } = body;

    if (!chapterIds || !Array.isArray(chapterIds)) {
      return NextResponse.json(
        { success: false, error: 'Invalid payload: chapterIds array required' },
        { status: 400 }
      );
    }

    const success = await ChapterService.reorderChapters(userId, bookId, chapterIds);

    if (!success) {
      return NextResponse.json(
        { success: false, error: 'Failed to reorder chapters' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, message: 'Chapters reordered successfully' });
  } catch (error: any) {
    logger.error('Failed to reorder chapters', error, 'API:Chapters:REORDER');
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to reorder chapters' },
      { status: 500 }
    );
  }
}
