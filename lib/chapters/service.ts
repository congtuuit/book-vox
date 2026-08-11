import mongoose from 'mongoose';
import { Chapter, IChapterDocument } from '@/lib/db/models/chapter';
import { Book } from '@/lib/db/models/book';
import { connectDB } from '@/lib/db/mongoose';
import { CreateChapterInput, UpdateChapterInput } from '@/lib/validation/schemas';
import { logger } from '@/lib/utils/logger';

export class ChapterService {
  /**
   * Create a new chapter and update book's chapter count
   */
  static async createChapter(userId: string, data: CreateChapterInput): Promise<IChapterDocument> {
    await connectDB();

    // Verify book ownership first
    const book = await Book.findOne({ _id: data.bookId, userId });
    if (!book) {
      throw new Error('Book not found or unauthorized');
    }

    try {
      logger.info(`Creating chapter: ${data.title} for book: ${data.bookId}`, 'ChapterService');

      // Determine chapter number if not provided
      let chapterNumber = data.chapterNumber;
      if (chapterNumber === undefined) {
        const lastChapter = await Chapter.findOne({ bookId: data.bookId })
          .sort({ chapterNumber: -1 })
          .select('chapterNumber');
        chapterNumber = lastChapter ? lastChapter.chapterNumber + 1 : 1;
      }

      const chapter = new Chapter({
        ...data,
        chapterNumber,
        audio: { status: 'NONE' },
      });

      const savedChapter = await chapter.save();

      // Update total chapters in Book
      await Book.updateOne(
        { _id: data.bookId },
        { $inc: { totalChapters: 1 } }
      );

      return savedChapter;
    } catch (error) {
      logger.error(`Failed to create chapter: ${data.title}`, error, 'ChapterService');
      throw error;
    }
  }

  /**
   * Get chapter by ID (with book ownership verification)
   */
  static async getChapterById(userId: string, chapterId: string): Promise<IChapterDocument | null> {
    await connectDB();
    try {
      const chapter = await Chapter.findById(chapterId);
      if (!chapter) return null;

      // Verify book belongs to user
      const book = await Book.findOne({ _id: chapter.bookId, userId });
      if (!book) {
        logger.warn(`Unauthorized access to chapter: ${chapterId}`, 'ChapterService', { userId });
        return null;
      }

      return chapter;
    } catch (error) {
      logger.error(`Error finding chapter: ${chapterId}`, error, 'ChapterService');
      throw error;
    }
  }

  /**
   * Get chapters list for a book
   */
  static async getChaptersByBookId(userId: string, bookId: string): Promise<IChapterDocument[]> {
    await connectDB();

    // Verify book ownership first
    const book = await Book.findOne({ _id: bookId, userId });
    if (!book) {
      throw new Error('Book not found or unauthorized');
    }

    try {
      return await Chapter.find({ bookId }).sort({ chapterNumber: 1 });
    } catch (error) {
      logger.error(`Failed to list chapters for book: ${bookId}`, error, 'ChapterService');
      throw error;
    }
  }

  /**
   * Update chapter details
   */
  static async updateChapter(
    userId: string,
    chapterId: string,
    data: UpdateChapterInput
  ): Promise<IChapterDocument | null> {
    await connectDB();
    try {
      const chapter = await this.getChapterById(userId, chapterId);
      if (!chapter) {
        throw new Error('Chapter not found or unauthorized');
      }

      logger.info(`Updating chapter: ${chapterId}`, 'ChapterService', { data });
      const updated = await Chapter.findByIdAndUpdate(
        chapterId,
        { $set: data },
        { new: true, runValidators: true }
      );
      return updated;
    } catch (error) {
      logger.error(`Failed to update chapter: ${chapterId}`, error, 'ChapterService');
      throw error;
    }
  }

  /**
   * Update chapter audio metadata (called after TTS synthesis)
   */
  static async updateChapterAudio(
    userId: string,
    chapterId: string,
    audioData: Partial<IChapterDocument['audio']>
  ): Promise<IChapterDocument | null> {
    await connectDB();
    try {
      const chapter = await this.getChapterById(userId, chapterId);
      if (!chapter) {
        throw new Error('Chapter not found or unauthorized');
      }

      logger.info(`Updating chapter audio info: ${chapterId}`, 'ChapterService', { audioData });

      // Merge audio data
      const updated = await Chapter.findByIdAndUpdate(
        chapterId,
        {
          $set: {
            'audio.status': audioData.status,
            'audio.storageKey': audioData.storageKey,
            'audio.duration': audioData.duration,
            'audio.fileSize': audioData.fileSize,
            'audio.format': audioData.format,
            'audio.provider': audioData.provider,
            'audio.voice': audioData.voice,
            'audio.generatedAt': audioData.generatedAt || new Date(),
          },
        },
        { new: true }
      );
      return updated;
    } catch (error) {
      logger.error(`Failed to update chapter audio: ${chapterId}`, error, 'ChapterService');
      throw error;
    }
  }

  /**
   * Delete chapter and update book's chapter count
   */
  static async deleteChapter(userId: string, chapterId: string): Promise<boolean> {
    await connectDB();
    try {
      const chapter = await this.getChapterById(userId, chapterId);
      if (!chapter) {
        throw new Error('Chapter not found or unauthorized');
      }

      logger.info(`Deleting chapter: ${chapterId}`, 'ChapterService');
      const bookId = chapter.bookId;
      const result = await Chapter.deleteOne({ _id: chapterId });

      if (result.deletedCount > 0) {
        // Decrement chapter count
        await Book.updateOne(
          { _id: bookId },
          { $inc: { totalChapters: -1 } }
        );
        return true;
      }
      return false;
    } catch (error) {
      logger.error(`Failed to delete chapter: ${chapterId}`, error, 'ChapterService');
      throw error;
    }
  }

  /**
   * Reorder chapters in a book
   * Updates chapterNumber field for each chapter ID based on the input order
   */
  static async reorderChapters(
    userId: string,
    bookId: string,
    orderedChapterIds: string[]
  ): Promise<boolean> {
    await connectDB();
    try {
      // 1. Verify book ownership
      const book = await Book.findOne({ _id: bookId, userId });
      if (!book) {
        throw new Error('Book not found or unauthorized');
      }

      logger.info(`Reordering chapters for book: ${bookId}`, 'ChapterService', {
        chapterCount: orderedChapterIds.length,
      });

      // 2. Perform bulk update for chapter numbers
      const bulkOps = orderedChapterIds.map((id, index) => ({
        updateOne: {
          filter: { _id: id, bookId },
          update: { $set: { chapterNumber: index + 1 } },
        },
      }));

      if (bulkOps.length > 0) {
        await Chapter.bulkWrite(bulkOps);
      }

      return true;
    } catch (error) {
      logger.error(`Failed to reorder chapters for book: ${bookId}`, error, 'ChapterService');
      throw error;
    }
  }

  /**
   * Merge multiple chapters into a single chapter
   */
  static async mergeChapters(
    userId: string,
    bookId: string,
    chapterIds: string[],
    newTitle: string
  ): Promise<IChapterDocument> {
    await connectDB();

    if (chapterIds.length < 2) {
      throw new Error('At least two chapters are required to merge');
    }

    // 1. Verify book ownership
    const book = await Book.findOne({ _id: bookId, userId });
    if (!book) {
      throw new Error('Book not found or unauthorized');
    }

    try {
      logger.info(`Merging chapters for book: ${bookId}`, 'ChapterService', {
        mergeCount: chapterIds.length,
      });

      // 2. Fetch all chapters to be merged
      const chapters = await Chapter.find({ _id: { $in: chapterIds }, bookId });
      if (chapters.length !== chapterIds.length) {
        throw new Error('Some chapters were not found or do not belong to this book');
      }

      // Order chapters according to the order of IDs in the input array
      const idToChapterMap = new Map(chapters.map(c => [c._id.toString(), c]));
      const orderedChapters = chapterIds.map(id => idToChapterMap.get(id)).filter(Boolean) as IChapterDocument[];

      // 3. Combine text
      const combinedText = orderedChapters.map(c => c.text).join('\n\n');

      // 4. Update the first chapter
      const targetChapter = orderedChapters[0];
      targetChapter.title = newTitle;
      targetChapter.text = combinedText;
      targetChapter.audio = { status: 'NONE' }; // Reset audio
      await targetChapter.save();

      // 5. Delete the other chapters
      const otherChapterIds = chapterIds.slice(1);
      await Chapter.deleteMany({ _id: { $in: otherChapterIds }, bookId });

      // 6. Recalculate chapterNumbers for all chapters in the book to ensure they are contiguous
      const remainingChapters = await Chapter.find({ bookId }).sort({ chapterNumber: 1 });
      const bulkOps = remainingChapters.map((ch, index) => ({
        updateOne: {
          filter: { _id: ch._id },
          update: { $set: { chapterNumber: index + 1 } },
        },
      }));

      if (bulkOps.length > 0) {
        await Chapter.bulkWrite(bulkOps);
      }

      // 7. Update book's totalChapters
      const totalChapters = await Chapter.countDocuments({ bookId });
      book.totalChapters = totalChapters;
      await book.save();

      // Return the updated target chapter
      const updatedTarget = await Chapter.findById(targetChapter._id);
      return updatedTarget!;
    } catch (error) {
      logger.error(`Failed to merge chapters for book: ${bookId}`, error, 'ChapterService');
      throw error;
    }
  }
}
