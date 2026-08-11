import { PageService } from '@/lib/pages/service';
import { Book } from '@/lib/db/models/book';
import { BookPage } from '@/lib/db/models/book-page';
import { setStorageProvider } from '@/lib/storage/provider';
import { MockStorageProvider } from '../mocks/storage';

// Mock mongoose connection
jest.mock('@/lib/db/mongoose', () => ({
  connectDB: jest.fn().mockResolvedValue(null),
}));

// Mock Mongoose models
jest.mock('@/lib/db/models/book');
jest.mock('@/lib/db/models/book-page');

describe('PageService Tests', () => {
  const mockUserId = 'test-user-123';
  const mockBookId = 'book-id-456';
  const mockPageId = 'page-id-789';
  let mockStorage: MockStorageProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    mockStorage = new MockStorageProvider();
    setStorageProvider(mockStorage);
  });

  describe('createPage', () => {
    it('should create a page successfully, upload to storage, and update book totalPages', async () => {
      // 1. Mock book search success
      const mockSavedBook = {
        _id: mockBookId,
        userId: mockUserId,
        title: 'Test Book',
        totalPages: 0,
        save: jest.fn().mockResolvedValue(true),
      };
      Book.findOne = jest.fn().mockResolvedValue(mockSavedBook);

      // 2. Mock page count (returns 0 pages, so next page is 1)
      BookPage.countDocuments = jest.fn().mockResolvedValue(0);

      // 3. Mock page model save
      const mockSavedPage = {
        _id: mockPageId,
        bookId: mockBookId,
        pageNumber: 1,
        imageStorageKey: 'temp',
        save: jest.fn().mockResolvedValue(true),
      };
      (BookPage as unknown as jest.Mock).mockImplementation(() => mockSavedPage);

      const buffer = Buffer.from('test-image-data');
      const mimeType = 'image/png';

      const result = await PageService.createPage(mockUserId, mockBookId, buffer, mimeType);

      // Assertions
      expect(Book.findOne).toHaveBeenCalledWith({ _id: mockBookId, userId: mockUserId });
      expect(BookPage.countDocuments).toHaveBeenCalledWith({ bookId: mockBookId });
      expect(mockSavedPage.save).toHaveBeenCalledTimes(2); // First with 'temp', second with R2 key
      expect(mockSavedPage.imageStorageKey).toBe(`books/${mockBookId}/pages/1.webp`);
      expect(mockSavedBook.totalPages).toBe(1);
      expect(mockSavedBook.save).toHaveBeenCalled();

      // Verify storage upload
      const storageKey = `books/${mockBookId}/pages/1.webp`;
      expect(await mockStorage.exists(storageKey)).toBe(true);
      expect(mockStorage.getBuffer(storageKey)).toEqual(buffer);
      expect(result).toHaveProperty('pageNumber', 1);
    });

    it('should throw error if book not found or unauthorized', async () => {
      Book.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        PageService.createPage(mockUserId, mockBookId, Buffer.from('data'), 'image/png')
      ).rejects.toThrow('Book not found or unauthorized access');
    });
  });

  describe('getPagesByBookId', () => {
    it('should return pages sorted by pageNumber with signed URLs', async () => {
      // 1. Mock book check
      Book.findOne = jest.fn().mockResolvedValue({ _id: mockBookId, userId: mockUserId });

      // 2. Mock pages in DB
      const storageKey = `books/${mockBookId}/pages/1.webp`;
      // Put a mock file in memory storage so getSignedUrl won't throw
      await mockStorage.upload({
        key: storageKey,
        buffer: Buffer.from('data'),
        contentType: 'image/webp',
      });

      const mockPages = [
        {
          _id: mockPageId,
          bookId: mockBookId,
          pageNumber: 1,
          imageStorageKey: storageKey,
          toObject: jest.fn().mockReturnValue({
            _id: mockPageId,
            bookId: mockBookId,
            pageNumber: 1,
            imageStorageKey: storageKey,
          }),
        },
      ];

      BookPage.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue(mockPages),
      });

      const results = await PageService.getPagesByBookId(mockUserId, mockBookId);

      expect(Book.findOne).toHaveBeenCalledWith({ _id: mockBookId, userId: mockUserId });
      expect(BookPage.find).toHaveBeenCalledWith({ bookId: mockBookId });
      expect(results).toHaveLength(1);
      expect(results[0]).toHaveProperty('imageUrl', `mock://signed/${storageKey}?token=mock-token`);
    });
  });

  describe('deletePage', () => {
    it('should delete from DB & Storage and re-number remaining pages', async () => {
      // 1. Mock book check
      const mockBook = {
        _id: mockBookId,
        userId: mockUserId,
        totalPages: 2,
        save: jest.fn().mockResolvedValue(true),
      };
      Book.findOne = jest.fn().mockResolvedValue(mockBook);

      // 2. Mock page to delete
      const storageKey = `books/${mockBookId}/pages/1.webp`;
      const mockPage = {
        _id: mockPageId,
        bookId: mockBookId,
        pageNumber: 1,
        imageStorageKey: storageKey,
      };
      BookPage.findOne = jest.fn().mockResolvedValue(mockPage);

      // Seed storage
      await mockStorage.upload({ key: storageKey, buffer: Buffer.from('data'), contentType: 'image/webp' });

      // 3. Mock delete operations
      BookPage.deleteOne = jest.fn().mockResolvedValue({ deletedCount: 1 });

      // 4. Mock remaining page re-indexing
      const mockRemainingPage = {
        _id: 'page-2',
        bookId: mockBookId,
        pageNumber: 2, // Needs to become 1
        save: jest.fn().mockResolvedValue(true),
      };

      BookPage.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue([mockRemainingPage]),
      });

      const success = await PageService.deletePage(mockUserId, mockBookId, mockPageId);

      expect(success).toBe(true);
      expect(BookPage.deleteOne).toHaveBeenCalledWith({ _id: mockPageId, bookId: mockBookId });
      expect(await mockStorage.exists(storageKey)).toBe(false); // Deleted from R2
      expect(mockRemainingPage.pageNumber).toBe(1); // Re-numbered
      expect(mockRemainingPage.save).toHaveBeenCalled();
      expect(mockBook.totalPages).toBe(1); // Book total count updated
      expect(mockBook.save).toHaveBeenCalled();
    });
  });

  describe('reorderPages', () => {
    it('should perform bulk update and adjust book totalPages', async () => {
      // 1. Mock book check
      const mockBook = {
        _id: mockBookId,
        userId: mockUserId,
        totalPages: 2,
        save: jest.fn().mockResolvedValue(true),
      };
      Book.findOne = jest.fn().mockResolvedValue(mockBook);

      // 2. Mock bulkWrite & countDocuments
      BookPage.bulkWrite = jest.fn().mockResolvedValue({ modifiedCount: 2 });
      BookPage.countDocuments = jest.fn().mockResolvedValue(2);

      const orderedIds = ['id-2', 'id-1'];
      const success = await PageService.reorderPages(mockUserId, mockBookId, orderedIds);

      expect(success).toBe(true);
      expect(BookPage.bulkWrite).toHaveBeenCalledWith([
        {
          updateOne: {
            filter: { _id: 'id-2', bookId: mockBookId },
            update: { $set: { pageNumber: 1 } },
          },
        },
        {
          updateOne: {
            filter: { _id: 'id-1', bookId: mockBookId },
            update: { $set: { pageNumber: 2 } },
          },
        },
      ]);
      expect(mockBook.totalPages).toBe(2);
      expect(mockBook.save).toHaveBeenCalled();
    });
  });
});
