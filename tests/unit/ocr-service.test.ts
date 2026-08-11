import { OCRService } from '@/lib/ocr/service';
import { Book } from '@/lib/db/models/book';
import { BookPage } from '@/lib/db/models/book-page';
import { setOCRProvider, resetOCRProvider } from '@/lib/ocr/provider';
import { MockOCRProvider } from '../mocks/ocr';
import { setStorageProvider } from '@/lib/storage/provider';
import { MockStorageProvider } from '../mocks/storage';

// Mock mongoose connection
jest.mock('@/lib/db/mongoose', () => ({
  connectDB: jest.fn().mockResolvedValue(null),
}));

// Mock Mongoose models
jest.mock('@/lib/db/models/book');
jest.mock('@/lib/db/models/book-page');

describe('OCRService Tests', () => {
  const mockUserId = 'test-user-123';
  const mockBookId = 'book-id-456';
  const mockPageId = 'page-id-789';
  let mockOCR: MockOCRProvider;
  let mockStorage: MockStorageProvider;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockOCR = new MockOCRProvider();
    mockStorage = new MockStorageProvider();
    setOCRProvider(mockOCR);
    setStorageProvider(mockStorage);

    // Seed mock storage
    await mockStorage.upload({
      key: `books/${mockBookId}/pages/1.webp`,
      buffer: Buffer.from('mock-data'),
      contentType: 'image/webp',
    });
  });

  afterEach(() => {
    resetOCRProvider();
  });

  describe('processPageOCR', () => {
    it('should run OCR successfully and update page with extracted text', async () => {
      // 1. Mock book check
      const mockBook = {
        _id: mockBookId,
        userId: mockUserId,
        title: 'Test Book',
        language: 'en',
      };
      Book.findOne = jest.fn().mockResolvedValue(mockBook);

      // 2. Mock page in DB
      const mockPage: any = {
        _id: mockPageId,
        bookId: mockBookId,
        pageNumber: 1,
        imageStorageKey: `books/${mockBookId}/pages/1.webp`,
        normalizedText: '',
        ocr: {
          status: 'PENDING',
        },
        save: jest.fn().mockResolvedValue(true),
      };
      BookPage.findOne = jest.fn().mockResolvedValue(mockPage);

      const result = await OCRService.processPageOCR(mockUserId, mockBookId, mockPageId);

      // Assertions
      expect(Book.findOne).toHaveBeenCalledWith({ _id: mockBookId, userId: mockUserId });
      expect(BookPage.findOne).toHaveBeenCalledWith({ _id: mockPageId, bookId: mockBookId });
      expect(mockPage.save).toHaveBeenCalledTimes(2); // First to set PROCESSING, second to set COMPLETED

      // Verification of OCR result properties
      expect(mockPage.ocr.status).toBe('COMPLETED');
      expect(mockPage.ocr.provider).toBe('mock');
      expect(mockPage.ocr.rawText).toContain('Mock OCR text for en content.');
      expect(mockPage.normalizedText).toBe(mockPage.ocr.rawText);
      expect(mockPage.ocr.error).toBeUndefined();
      expect(mockPage.ocr.processedAt).toBeInstanceOf(Date);

      expect(result).toBe(mockPage);
    });

    it('should handle OCR provider failure response and set state to FAILED', async () => {
      // 1. Mock book check
      const mockBook = {
        _id: mockBookId,
        userId: mockUserId,
        title: 'Test Book',
        language: 'en',
      };
      Book.findOne = jest.fn().mockResolvedValue(mockBook);

      // 2. Mock page in DB
      const mockPage: any = {
        _id: mockPageId,
        bookId: mockBookId,
        pageNumber: 1,
        imageStorageKey: `books/${mockBookId}/pages/1.webp`,
        normalizedText: '',
        ocr: {
          status: 'PENDING',
        },
        save: jest.fn().mockResolvedValue(true),
      };
      BookPage.findOne = jest.fn().mockResolvedValue(mockPage);

      // Setup OCR mock error result
      mockOCR.setResult(`mock://signed/books/${mockBookId}/pages/1.webp?token=mock-token`, {
        text: '',
        provider: 'mock',
        error: 'API Key limit exceeded',
      });

      const result = await OCRService.processPageOCR(mockUserId, mockBookId, mockPageId);

      // Verification of failed OCR state
      expect(mockPage.ocr.status).toBe('FAILED');
      expect(mockPage.ocr.error).toBe('API Key limit exceeded');
      expect(mockPage.ocr.processedAt).toBeInstanceOf(Date);
      expect(mockPage.normalizedText).toBe(''); // unchanged
      expect(result).toBe(mockPage);
    });

    it('should handle OCR provider exceptions and set state to FAILED', async () => {
      // Mock book & page
      Book.findOne = jest.fn().mockResolvedValue({ _id: mockBookId, userId: mockUserId, language: 'en' });
      const mockPage: any = {
        _id: mockPageId,
        bookId: mockBookId,
        imageStorageKey: `books/${mockBookId}/pages/1.webp`,
        ocr: { status: 'PENDING' },
        save: jest.fn().mockResolvedValue(true),
      };
      BookPage.findOne = jest.fn().mockResolvedValue(mockPage);

      // Force OCR provider to throw exception
      mockOCR.recognize = jest.fn().mockRejectedValue(new Error('Network disconnected'));

      const result = await OCRService.processPageOCR(mockUserId, mockBookId, mockPageId);

      expect(mockPage.ocr.status).toBe('FAILED');
      expect(mockPage.ocr.error).toBe('Network disconnected');
      expect(mockPage.ocr.processedAt).toBeInstanceOf(Date);
      expect(result).toBe(mockPage);
    });

    it('should prevent duplicate processing if OCR status is already PROCESSING', async () => {
      Book.findOne = jest.fn().mockResolvedValue({ _id: mockBookId, userId: mockUserId, language: 'en' });
      const mockPage = {
        _id: mockPageId,
        bookId: mockBookId,
        ocr: { status: 'PROCESSING' },
        save: jest.fn().mockResolvedValue(true),
      };
      BookPage.findOne = jest.fn().mockResolvedValue(mockPage);

      const result = await OCRService.processPageOCR(mockUserId, mockBookId, mockPageId);

      // Save shouldn't be called, recognize shouldn't be called
      expect(mockPage.save).not.toHaveBeenCalled();
      expect(result).toBe(mockPage);
    });

    it('should throw error if book is not found or unauthorized', async () => {
      Book.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        OCRService.processPageOCR(mockUserId, mockBookId, mockPageId)
      ).rejects.toThrow('Book not found or unauthorized access');
    });

    it('should throw error if page is not found', async () => {
      Book.findOne = jest.fn().mockResolvedValue({ _id: mockBookId, userId: mockUserId });
      BookPage.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        OCRService.processPageOCR(mockUserId, mockBookId, mockPageId)
      ).rejects.toThrow('Page not found');
    });
  });
});
