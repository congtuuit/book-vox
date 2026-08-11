import { NextRequest, NextResponse } from 'next/server';
import { PlaybackService } from '@/lib/playback/service';
import { updatePlaybackSchema } from '@/lib/validation/schemas';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function GET(request: NextRequest) {
  try {
    const userId = getCurrentUserId();
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get('bookId');

    if (!bookId) {
      return NextResponse.json({ success: false, error: 'bookId is required' }, { status: 400 });
    }

    const progress = await PlaybackService.getProgress(userId, bookId);
    return NextResponse.json({ success: true, data: progress });
  } catch (error) {
    logger.error('Failed to get playback progress', error, 'API:Playback');
    return NextResponse.json({ success: false, error: 'Failed to load progress' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = getCurrentUserId();
    const body = await request.json();
    const data = updatePlaybackSchema.parse(body);

    const progress = await PlaybackService.saveProgress(userId, data);
    return NextResponse.json({ success: true, data: progress });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ success: false, error: 'Invalid input' }, { status: 400 });
    }
    logger.error('Failed to save playback', error, 'API:Playback');
    return NextResponse.json({ success: false, error: 'Failed to save progress' }, { status: 500 });
  }
}
