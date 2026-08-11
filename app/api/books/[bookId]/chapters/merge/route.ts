import { NextRequest, NextResponse } from 'next/server';
import { ChapterService } from '@/lib/chapters/service';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId } = await params;
    const body = await request.json();
    const { chapterIds, newTitle } = body;

    if (!chapterIds || !Array.isArray(chapterIds) || chapterIds.length < 2) {
      return NextResponse.json(
        { success: false, error: 'At least two chapterIds are required' },
        { status: 400 }
      );
    }

    if (!newTitle || typeof newTitle !== 'string' || !newTitle.trim()) {
      return NextResponse.json(
        { success: false, error: 'A valid merged title is required' },
        { status: 400 }
      );
    }

    const mergedChapter = await ChapterService.mergeChapters(userId, bookId, chapterIds, newTitle);

    return NextResponse.json({ success: true, data: mergedChapter });
  } catch (error: any) {
    logger.error('Failed to merge chapters', error, 'API:Chapters:MERGE');
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to merge chapters' },
      { status: 500 }
    );
  }
}
