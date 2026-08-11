import { Book } from '@/lib/db/models/book';
import { BookPage } from '@/lib/db/models/book-page';
import { connectDB } from '@/lib/db/mongoose';
import { getStorageProvider } from '@/lib/storage/provider';
import { getOCRProvider } from '@/lib/ocr/provider';
import { logger } from '@/lib/utils/logger';

export class OCRService {
  /**
   * Process OCR for a single page
   * Updates status to PROCESSING, fetches image signed URL from R2,
   * calls OCR space, and stores the extracted text.
   */
  static async processPageOCR(userId: string, bookId: string, pageId: string) {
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
        throw new Error('Page not found');
      }

      // 3. Prevent duplicate active processing
      if (page.ocr.status === 'PROCESSING') {
        logger.warn(`Page ${pageId} is already processing OCR. Ignoring duplicate request.`, 'OCRService');
        return page;
      }

      // 4. Set status to PROCESSING
      page.ocr.status = 'PROCESSING';
      await page.save();

      // 5. Generate signed URL for R2 image
      const storage = getStorageProvider();
      const signedUrl = await storage.getSignedUrl(page.imageStorageKey, 600); // 10 minutes expiry

      // 6. Execute OCR recognition
      const ocrProvider = getOCRProvider();
      logger.info(`Starting OCR for book ${bookId} page ${pageId} using ${ocrProvider.getName()}`, 'OCRService');

      try {
        const result = await ocrProvider.recognize({
          imageUrl: signedUrl,
          language: book.language,
        });

        if (result.error) {
          logger.error(`OCR processing failed internally: ${result.error}`, undefined, 'OCRService');
          page.ocr.status = 'FAILED';
          page.ocr.error = result.error;
          page.ocr.processedAt = new Date();
        } else {
          logger.info(`OCR completed successfully for page ${pageId}. Length: ${result.text?.length || 0}`, 'OCRService');
          page.ocr.status = 'COMPLETED';
          page.ocr.provider = ocrProvider.getName();
          page.ocr.rawText = result.text;
          page.ocr.confidence = result.confidence || 80; // default confidence if not returned
          page.ocr.processedAt = new Date();
          page.ocr.error = undefined;

          // Set normalizedText initially with the rawText draft
          page.normalizedText = result.text;
        }
      } catch (ocrErr: any) {
        logger.error(`OCR provider call threw an exception`, ocrErr, 'OCRService');
        page.ocr.status = 'FAILED';
        page.ocr.error = ocrErr?.message || 'OCR Provider exception';
        page.ocr.processedAt = new Date();
      }

      await page.save();
      return page;
    } catch (error) {
      logger.error(`Failed to process OCR for page: ${pageId}`, error, 'OCRService');
      throw error;
    }
  }
}
