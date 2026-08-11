import { Book, IBookDocument } from '@/lib/db/models/book';
import { BookPage } from '@/lib/db/models/book-page';
import { Chapter } from '@/lib/db/models/chapter';
import { PlaybackProgress } from '@/lib/db/models/playback-progress';
import { connectDB } from '@/lib/db/mongoose';
import { CreateBookInput, UpdateBookInput } from '@/lib/validation/schemas';
import { logger } from '@/lib/utils/logger';
import { getStorageProvider } from '@/lib/storage/provider';

export class BookService {
  /**
   * Create a new book
   */
  static async createBook(userId: string, data: CreateBookInput): Promise<IBookDocument> {
    await connectDB();
    try {
      logger.info(`Creating book: ${data.title}`, 'BookService', { userId });
      const book = new Book({
        ...data,
        userId,
        status: 'DRAFT',
        totalPages: 0,
        totalChapters: 0,
      });
      return await book.save();
    } catch (error) {
      logger.error(`Failed to create book: ${data.title}`, error, 'BookService');
      throw error;
    }
  }

  /**
   * Find a book by ID and verify ownership
   */
  static async getBookById(userId: string, bookId: string): Promise<IBookDocument | null> {
    await connectDB();
    try {
      const book = await Book.findOne({ _id: bookId, userId });
      if (!book) {
        logger.warn(`Book not found or unauthorized access`, 'BookService', { bookId, userId });
      }
      return book;
    } catch (error) {
      logger.error(`Error finding book by ID: ${bookId}`, error, 'BookService');
      throw error;
    }
  }

  /**
   * Get all books for a user (with search, filtering, and pagination)
   */
  static async getBooks(
    userId: string,
    options: {
      search?: string;
      status?: string;
      page?: number;
      limit?: number;
    } = {}
  ) {
    await connectDB();
    const { search, status, page = 1, limit = 20 } = options;
    const skip = (page - 1) * limit;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const query: any = { userId };

    if (status) {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } },
      ];
    }

    try {
      const [items, total] = await Promise.all([
        Book.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
        Book.countDocuments(query),
      ]);

      return {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    } catch (error) {
      logger.error('Failed to get books', error, 'BookService', { userId });
      throw error;
    }
  }

  /**
   * Update a book's metadata
   */
  static async updateBook(
    userId: string,
    bookId: string,
    data: UpdateBookInput
  ): Promise<IBookDocument | null> {
    await connectDB();
    try {
      logger.info(`Updating book metadata: ${bookId}`, 'BookService', { userId, data });
      const book = await Book.findOneAndUpdate(
        { _id: bookId, userId },
        { $set: data },
        { new: true, runValidators: true }
      );
      return book;
    } catch (error) {
      logger.error(`Failed to update book: ${bookId}`, error, 'BookService');
      throw error;
    }
  }

  /**
   * Delete a book and its related records (pages, chapters, progress, and storage files)
   */
  static async deleteBook(userId: string, bookId: string): Promise<boolean> {
    await connectDB();
    try {
      logger.info(`Deleting book: ${bookId}`, 'BookService', { userId });

      // 1. Verify book existence and user ownership first
      const book = await Book.findOne({ _id: bookId, userId });
      if (!book) {
        logger.warn(`Book not found or unauthorized deletion attempt`, 'BookService', { bookId, userId });
        return false;
      }

      const storage = getStorageProvider();

      // 2. Delete book cover from storage if exists
      if (book.coverStorageKey) {
        try {
          await storage.delete(book.coverStorageKey);
        } catch (storageErr) {
          logger.error(`Failed to delete book cover storage for book: ${bookId}`, storageErr, 'BookService');
        }
      }

      // 3. Find and delete all page images from storage
      const pages = await BookPage.find({ bookId });
      for (const page of pages) {
        if (page.imageStorageKey) {
          try {
            await storage.delete(page.imageStorageKey);
          } catch (storageErr) {
            logger.error(`Failed to delete page storage: ${page.imageStorageKey}`, storageErr, 'BookService');
          }
        }
      }

      // 4. Find and delete all chapter audio files from storage
      const chapters = await Chapter.find({ bookId });
      for (const chapter of chapters) {
        if (chapter.audio?.storageKey) {
          try {
            await storage.delete(chapter.audio.storageKey);
          } catch (storageErr) {
            logger.error(`Failed to delete chapter audio storage: ${chapter.audio.storageKey}`, storageErr, 'BookService');
          }
        }
      }

      // 5. Delete DB records
      await BookPage.deleteMany({ bookId });
      await Chapter.deleteMany({ bookId });
      await PlaybackProgress.deleteMany({ bookId });

      const result = await Book.deleteOne({ _id: bookId, userId });
      return result.deletedCount > 0;
    } catch (error) {
      logger.error(`Failed to delete book: ${bookId}`, error, 'BookService');
      throw error;
    }
  }
}
