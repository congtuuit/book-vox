import { Book } from '@/lib/db/models/book';
import { BookPage, IBookPageDocument } from '@/lib/db/models/book-page';
import { connectDB } from '@/lib/db/mongoose';
import { getStorageProvider, StorageKeys } from '@/lib/storage/provider';
import { logger } from '@/lib/utils/logger';

export class PageService {
  /**
   * Create a new page in a book
   * Uploads image to R2 and creates a BookPage record
   */
  static async createPage(
    userId: string,
    bookId: string,
    imageBuffer: Buffer,
    mimeType: string
  ): Promise<IBookPageDocument> {
    await connectDB();
    try {
      // 1. Verify book ownership
      const book = await Book.findOne({ _id: bookId, userId });
      if (!book) {
        throw new Error('Book not found or unauthorized access');
      }

      // 2. Determine next page number
      const pageCount = await BookPage.countDocuments({ bookId });
      const pageNumber = pageCount + 1;

      // 3. Create placeholder page in DB first to get ObjectId
      const page = new BookPage({
        bookId,
        pageNumber,
        imageStorageKey: 'temp', // Temp key, will update after upload
        ocr: { status: 'PENDING' },
      });
      await page.save();

      // 4. Upload to R2 using the pageNumber helper
      const storage = getStorageProvider();
      const key = StorageKeys.bookPage(bookId, pageNumber);

      logger.info(`Uploading page image to R2: ${key}`, 'PageService', {
        bookId,
        pageNumber,
        mimeType,
      });

      await storage.upload({
        key,
        buffer: imageBuffer,
        contentType: mimeType,
      });

      // 5. Update page with actual R2 key
      page.imageStorageKey = key;
      await page.save();

      // 6. Update book total pages
      book.totalPages = pageNumber;
      await book.save();

      return page;
    } catch (error) {
      logger.error(`Failed to create page for book: ${bookId}`, error, 'PageService');
      throw error;
    }
  }

  /**
   * Get all pages for a book (sorted by page number)
   * Generates signed URLs for images
   */
  static async getPagesByBookId(
    userId: string,
    bookId: string
  ): Promise<any[]> {
    await connectDB();
    try {
      // 1. Verify book ownership
      const book = await Book.findOne({ _id: bookId, userId });
      if (!book) {
        throw new Error('Book not found or unauthorized access');
      }

      // 2. Fetch pages sorted by pageNumber
      const pages = await BookPage.find({ bookId }).sort({ pageNumber: 1 });

      // 3. Generate presigned URLs
      const storage = getStorageProvider();
      const pagesWithUrls = await Promise.all(
        pages.map(async (page) => {
          const imageUrl = await storage.getSignedUrl(page.imageStorageKey, 3600); // 1 hour expiry
          const pageObj = page.toObject();
          return {
            ...pageObj,
            imageUrl,
          };
        })
      );

      return pagesWithUrls;
    } catch (error) {
      logger.error(`Failed to get pages for book: ${bookId}`, error, 'PageService');
      throw error;
    }
  }

  /**
   * Delete a page from a book
   * Deletes from R2, DB, and re-numbers remaining pages
   */
  static async deletePage(userId: string, bookId: string, pageId: string): Promise<boolean> {
    await connectDB();
    try {
      // 1. Verify book ownership
      const book = await Book.findOne({ _id: bookId, userId });
      if (!book) {
        throw new Error('Book not found or unauthorized access');
      }

      // 2. Find page
      const page = await BookPage.findOne({ _id: pageId, bookId });
      if (!page) {
        logger.warn(`Page not found: ${pageId} for book: ${bookId}`, 'PageService');
        return false;
      }

      // 3. Delete from R2
      const storage = getStorageProvider();
      try {
        await storage.delete(page.imageStorageKey);
      } catch (err) {
        // Log warning but continue with DB deletion (sometimes R2 object might not exist or already deleted)
        logger.warn(`Failed to delete page image from R2: ${page.imageStorageKey}`, 'PageService', {
          error: err instanceof Error ? err.message : String(err),
        });
      }

      // 4. Delete from DB
      await BookPage.deleteOne({ _id: pageId, bookId });

      // 5. Re-number remaining pages to ensure sequence is consecutive (1 to N)
      const remainingPages = await BookPage.find({ bookId }).sort({ pageNumber: 1 });
      for (let i = 0; i < remainingPages.length; i++) {
        const expectedPageNumber = i + 1;
        if (remainingPages[i].pageNumber !== expectedPageNumber) {
          remainingPages[i].pageNumber = expectedPageNumber;
          await remainingPages[i].save();
        }
      }

      // 6. Update book total pages
      book.totalPages = remainingPages.length;
      await book.save();

      logger.info(`Deleted page ${pageId} and re-indexed remaining pages`, 'PageService', {
        bookId,
        remainingCount: remainingPages.length,
      });

      return true;
    } catch (error) {
      logger.error(`Failed to delete page: ${pageId}`, error, 'PageService');
      throw error;
    }
  }

  /**
   * Reorder pages in a book
   * Updates pageNumber field for each page ID based on the input order
   */
  static async reorderPages(
    userId: string,
    bookId: string,
    orderedPageIds: string[]
  ): Promise<boolean> {
    await connectDB();
    try {
      // 1. Verify book ownership
      const book = await Book.findOne({ _id: bookId, userId });
      if (!book) {
        throw new Error('Book not found or unauthorized access');
      }

      logger.info(`Reordering pages for book: ${bookId}`, 'PageService', {
        pageCount: orderedPageIds.length,
      });

      // 2. Perform bulk update for page numbers
      const bulkOps = orderedPageIds.map((id, index) => ({
        updateOne: {
          filter: { _id: id, bookId },
          update: { $set: { pageNumber: index + 1 } },
        },
      }));

      if (bulkOps.length > 0) {
        await BookPage.bulkWrite(bulkOps);
      }

      // 3. Update the book's total pages to match
      const pageCount = await BookPage.countDocuments({ bookId });
      book.totalPages = pageCount;
      await book.save();

      return true;
    } catch (error) {
      logger.error(`Failed to reorder pages for book: ${bookId}`, error, 'PageService');
      throw error;
    }
  }

  /**
   * Update the text (normalizedText) of a page
   */
  static async updatePageText(
    userId: string,
    bookId: string,
    pageId: string,
    text: string
  ): Promise<IBookPageDocument | null> {
    await connectDB();
    try {
      // 1. Verify book ownership
      const book = await Book.findOne({ _id: bookId, userId });
      if (!book) {
        throw new Error('Book not found or unauthorized access');
      }

      // 2. Update page text
      const page = await BookPage.findOneAndUpdate(
        { _id: pageId, bookId },
        { $set: { normalizedText: text } },
        { new: true }
      );

      return page;
    } catch (error) {
      logger.error(`Failed to update text for page: ${pageId}`, error, 'PageService');
      throw error;
    }
  }
}
