import { NextRequest, NextResponse } from 'next/server';
import { ChapterService } from '@/lib/chapters/service';
import { updateChapterSchema } from '@/lib/validation/schemas';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ chapterId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { chapterId } = await params;
    const chapter = await ChapterService.getChapterById(userId, chapterId);

    if (!chapter) {
      return NextResponse.json({ success: false, error: 'Chapter not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: chapter });
  } catch (error) {
    logger.error('Failed to get chapter', error, 'API:Chapters');
    return NextResponse.json({ success: false, error: 'Failed to load chapter' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ chapterId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { chapterId } = await params;
    const body = await request.json();
    const data = updateChapterSchema.parse(body);

    const chapter = await ChapterService.updateChapter(userId, chapterId, data);

    if (!chapter) {
      return NextResponse.json({ success: false, error: 'Chapter not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: chapter });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ success: false, error: 'Invalid input', details: error }, { status: 400 });
    }
    logger.error('Failed to update chapter', error, 'API:Chapters');
    return NextResponse.json({ success: false, error: 'Failed to update chapter' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ chapterId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { chapterId } = await params;
    const deleted = await ChapterService.deleteChapter(userId, chapterId);

    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Chapter not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Chapter deleted' });
  } catch (error) {
    logger.error('Failed to delete chapter', error, 'API:Chapters');
    return NextResponse.json({ success: false, error: 'Failed to delete chapter' }, { status: 500 });
  }
}
