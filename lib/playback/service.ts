import { PlaybackProgress, IPlaybackProgressDocument } from '@/lib/db/models/playback-progress';
import { connectDB } from '@/lib/db/mongoose';
import { UpdatePlaybackInput } from '@/lib/validation/schemas';
import { logger } from '@/lib/utils/logger';

export class PlaybackService {
  /**
   * Get the playback progress for a book and user
   */
  static async getProgress(userId: string, bookId: string): Promise<IPlaybackProgressDocument | null> {
    await connectDB();
    try {
      return await PlaybackProgress.findOne({ userId, bookId });
    } catch (error) {
      logger.error(`Failed to get playback progress for book: ${bookId}`, error, 'PlaybackService', { userId });
      throw error;
    }
  }

  /**
   * Save or update playback progress
   */
  static async saveProgress(
    userId: string,
    data: UpdatePlaybackInput
  ): Promise<IPlaybackProgressDocument> {
    await connectDB();
    try {
      logger.debug(`Saving progress for book ${data.bookId}, chapter ${data.chapterId}: ${data.positionSeconds}s`, 'PlaybackService', { userId });

      const progress = await PlaybackProgress.findOneAndUpdate(
        { userId, bookId: data.bookId },
        {
          $set: {
            chapterId: data.chapterId,
            positionSeconds: data.positionSeconds,
            durationSeconds: data.durationSeconds,
          },
        },
        { upsert: true, new: true, runValidators: true }
      );

      return progress;
    } catch (error) {
      logger.error(`Failed to save playback progress`, error, 'PlaybackService', { userId, data });
      throw error;
    }
  }

  /**
   * Delete playback progress for a book
   */
  static async deleteProgress(userId: string, bookId: string): Promise<boolean> {
    await connectDB();
    try {
      const result = await PlaybackProgress.deleteOne({ userId, bookId });
      return result.deletedCount > 0;
    } catch (error) {
      logger.error(`Failed to delete playback progress for book: ${bookId}`, error, 'PlaybackService', { userId });
      throw error;
    }
  }
}
