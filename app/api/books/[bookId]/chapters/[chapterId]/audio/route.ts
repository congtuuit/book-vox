import { NextRequest, NextResponse } from 'next/server';
import { TTSService } from '@/lib/tts/service';
import { ChapterService } from '@/lib/chapters/service';
import { getStorageProvider } from '@/lib/storage/provider';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string; chapterId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId, chapterId } = await params;

    let voice = 'alloy';
    try {
      const body = await request.json();
      if (body && body.voice) {
        voice = body.voice;
      }
    } catch {
      // Body may be empty or invalid JSON, ignore and use default voice
    }

    const chapter = await TTSService.generateAudioForChapter(userId, bookId, chapterId, voice);
    return NextResponse.json({ success: true, data: chapter }, { status: 202 });
  } catch (error) {
    logger.error('Failed to trigger audio generation', error, 'API:ChapterAudio');
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to generate audio' },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string; chapterId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId, chapterId } = await params;

    const chapter = await ChapterService.getChapterById(userId, chapterId);
    if (!chapter) {
      return NextResponse.json({ success: false, error: 'Chapter not found or unauthorized' }, { status: 404 });
    }

    if (chapter.audio.status !== 'READY' || !chapter.audio.storageKey) {
      return NextResponse.json({ success: false, error: 'Audio not generated yet' }, { status: 400 });
    }

    // Generate signed URL (expires in 1 hour)
    const storage = getStorageProvider();
    const signedUrl = await storage.getSignedUrl(chapter.audio.storageKey, 3600);

    // Perform a 307 temporary redirect to direct media playback
    return NextResponse.redirect(signedUrl, { status: 307 });
  } catch (error) {
    logger.error('Failed to retrieve audio stream', error, 'API:ChapterAudio');
    return NextResponse.json({ success: false, error: 'Failed to retrieve audio' }, { status: 500 });
  }
}
