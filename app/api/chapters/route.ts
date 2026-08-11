import { NextRequest, NextResponse } from 'next/server';
import { ChapterService } from '@/lib/chapters/service';
import { createChapterSchema } from '@/lib/validation/schemas';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function GET(request: NextRequest) {
  try {
    const userId = getCurrentUserId();
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get('bookId');

    if (!bookId) {
      return NextResponse.json(
        { success: false, error: 'bookId is required' },
        { status: 400 }
      );
    }

    const chapters = await ChapterService.getChaptersByBookId(userId, bookId);
    return NextResponse.json({ success: true, data: chapters });
  } catch (error) {
    logger.error('Failed to list chapters', error, 'API:Chapters');
    return NextResponse.json(
      { success: false, error: 'Failed to load chapters' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = getCurrentUserId();
    const body = await request.json();
    const data = createChapterSchema.parse(body);

    const chapter = await ChapterService.createChapter(userId, data);
    return NextResponse.json({ success: true, data: chapter }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Invalid input', details: error },
        { status: 400 }
      );
    }
    logger.error('Failed to create chapter', error, 'API:Chapters');
    return NextResponse.json(
      { success: false, error: 'Failed to create chapter' },
      { status: 500 }
    );
  }
}
