import { ChapterService } from '@/lib/chapters/service';
import { getTTSProvider } from './provider';
import { getStorageProvider, StorageKeys } from '@/lib/storage/provider';
import { logger } from '@/lib/utils/logger';
import { IChapterDocument } from '@/lib/db/models/chapter';

export class TTSService {
  /**
   * Trigger Text-to-Speech audio generation for a chapter.
   * Updates status to 'GENERATING' and handles synthesis in the background.
   */
  static async generateAudioForChapter(
    userId: string,
    bookId: string,
    chapterId: string,
    voice?: string
  ): Promise<IChapterDocument> {
    // 1. Fetch chapter (this verifies book ownership and fetches details)
    const chapter = await ChapterService.getChapterById(userId, chapterId);
    if (!chapter) {
      throw new Error('Chapter not found or unauthorized');
    }

    // 2. Update status to 'GENERATING'
    const generatingChapter = await ChapterService.updateChapterAudio(userId, chapterId, {
      status: 'GENERATING',
    });

    if (!generatingChapter) {
      throw new Error('Failed to update chapter status to GENERATING');
    }

    // 3. Trigger background generation without awaiting it (so API returns immediately)
    const selectedVoice = voice || 'alloy';
    this.runBackgroundTTS(
      userId,
      bookId,
      chapterId,
      chapter.text,
      chapter.language,
      selectedVoice
    ).catch((err) => {
      logger.error(`Unhandled error in runBackgroundTTS for chapter: ${chapterId}`, err, 'TTSService');
    });

    return generatingChapter;
  }

  /**
   * Helper that runs synthesis, uploads to storage, and updates status in the background
   */
  private static async runBackgroundTTS(
    userId: string,
    bookId: string,
    chapterId: string,
    text: string,
    language: string,
    voice: string
  ): Promise<void> {
    try {
      logger.info(`Starting background TTS synthesis for chapter: ${chapterId}`, 'TTSService');

      const provider = await getTTSProvider(userId);
      const result = await provider.synthesize({
        text,
        language,
        voice,
      });

      logger.info(`TTS synthesis complete. Uploading to storage: ${chapterId}`, 'TTSService');

      // Upload file to R2
      const storage = getStorageProvider();
      const storageKey = StorageKeys.chapterAudio(bookId, chapterId);

      await storage.upload({
        key: storageKey,
        buffer: result.audioBuffer,
        contentType: 'audio/mpeg', // MP3 mime-type
      });

      logger.info(`Audio uploaded to R2 successfully: ${storageKey}`, 'TTSService');

      // Calculate word count to estimate duration
      // Human speech speed is roughly 140-150 words per minute.
      const wordCount = text.split(/\s+/).filter(Boolean).length;
      const durationSeconds = Math.max(1, Math.round((wordCount / 140) * 60));

      // Update Chapter status to READY
      await ChapterService.updateChapterAudio(userId, chapterId, {
        status: 'READY',
        storageKey,
        duration: durationSeconds,
        fileSize: result.audioBuffer.length,
        format: 'mp3',
        provider: provider.getName(),
        voice,
        generatedAt: new Date(),
      });

      logger.info(`Background TTS process completed successfully for chapter: ${chapterId}`, 'TTSService');
    } catch (error) {
      logger.error(`Background TTS process failed for chapter: ${chapterId}`, error, 'TTSService');

      // Mark chapter audio status as FAILED
      try {
        await ChapterService.updateChapterAudio(userId, chapterId, {
          status: 'FAILED',
        });
      } catch (dbErr) {
        logger.error(`Failed to mark chapter as FAILED in database: ${chapterId}`, dbErr, 'TTSService');
      }
    }
  }
}
