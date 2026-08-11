import { ChapterService } from '@/lib/chapters/service';
import { Book } from '@/lib/db/models/book';
import { Chapter } from '@/lib/db/models/chapter';

// Mock mongoose connection
jest.mock('@/lib/db/mongoose', () => ({
  connectDB: jest.fn().mockResolvedValue(null),
}));

// Mock Mongoose models
jest.mock('@/lib/db/models/book');
jest.mock('@/lib/db/models/chapter');

describe('ChapterService Tests', () => {
  const mockUserId = 'test-user-123';
  const mockBookId = 'book-id-456';
  const mockChapterIds = ['ch-1', 'ch-2', 'ch-3'];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('reorderChapters', () => {
    it('should reorder chapters successfully using bulkWrite', async () => {
      // 1. Mock book search success
      const mockSavedBook = {
        _id: mockBookId,
        userId: mockUserId,
        title: 'Test Book',
      };
      Book.findOne = jest.fn().mockResolvedValue(mockSavedBook);

      // 2. Mock bulkWrite
      Chapter.bulkWrite = jest.fn().mockResolvedValue({ ok: true });

      const result = await ChapterService.reorderChapters(mockUserId, mockBookId, mockChapterIds);

      // Assertions
      expect(Book.findOne).toHaveBeenCalledWith({ _id: mockBookId, userId: mockUserId });
      expect(Chapter.bulkWrite).toHaveBeenCalledWith([
        {
          updateOne: {
            filter: { _id: 'ch-1', bookId: mockBookId },
            update: { $set: { chapterNumber: 1 } },
          },
        },
        {
          updateOne: {
            filter: { _id: 'ch-2', bookId: mockBookId },
            update: { $set: { chapterNumber: 2 } },
          },
        },
        {
          updateOne: {
            filter: { _id: 'ch-3', bookId: mockBookId },
            update: { $set: { chapterNumber: 3 } },
          },
        },
      ]);
      expect(result).toBe(true);
    });

    it('should throw error if book is not found or unauthorized', async () => {
      Book.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        ChapterService.reorderChapters(mockUserId, mockBookId, mockChapterIds)
      ).rejects.toThrow('Book not found or unauthorized');
    });
  });

  describe('mergeChapters', () => {
    it('should throw error if less than 2 chapters are provided', async () => {
      await expect(
        ChapterService.mergeChapters(mockUserId, mockBookId, ['ch-1'], 'New Merged Title')
      ).rejects.toThrow('At least two chapters are required to merge');
    });

    it('should throw error if book not found or unauthorized', async () => {
      Book.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        ChapterService.mergeChapters(mockUserId, mockBookId, ['ch-1', 'ch-2'], 'New Merged Title')
      ).rejects.toThrow('Book not found or unauthorized');
    });

    it('should merge chapters, concatenate text, delete merged, and reorder remaining', async () => {
      // 1. Mock book
      const mockBook = {
        _id: mockBookId,
        userId: mockUserId,
        totalChapters: 3,
        save: jest.fn().mockResolvedValue(true),
      };
      Book.findOne = jest.fn().mockResolvedValue(mockBook);

      // 2. Mock chapters to merge
      const mockChapter1 = {
        _id: 'ch-1',
        bookId: mockBookId,
        chapterNumber: 1,
        title: 'Ch 1 Title',
        text: 'Text of chapter one.',
        audio: { status: 'READY' },
        save: jest.fn().mockResolvedValue(true),
      };
      const mockChapter2 = {
        _id: 'ch-2',
        bookId: mockBookId,
        chapterNumber: 2,
        title: 'Ch 2 Title',
        text: 'Text of chapter two.',
        audio: { status: 'NONE' },
        save: jest.fn().mockResolvedValue(true),
      };

      Chapter.find = jest.fn()
        .mockImplementation((query: any) => {
          if (query._id && query._id.$in) {
            return Promise.resolve([mockChapter1, mockChapter2]);
          }
          // Mock remaining chapters search for step 6 (re-sequencing)
          return {
            sort: jest.fn().mockResolvedValue([mockChapter1, { _id: 'ch-3', chapterNumber: 3 }]),
          };
        });

      Chapter.deleteMany = jest.fn().mockResolvedValue({ deletedCount: 1 });
      Chapter.bulkWrite = jest.fn().mockResolvedValue({ ok: true });
      Chapter.countDocuments = jest.fn().mockResolvedValue(2);
      Chapter.findById = jest.fn().mockResolvedValue(mockChapter1);

      const result = await ChapterService.mergeChapters(
        mockUserId,
        mockBookId,
        ['ch-1', 'ch-2'],
        'Merged Chapter Title'
      );

      // Assertions
      expect(Book.findOne).toHaveBeenCalledWith({ _id: mockBookId, userId: mockUserId });
      expect(Chapter.find).toHaveBeenCalledWith({ _id: { $in: ['ch-1', 'ch-2'] }, bookId: mockBookId });

      // Verifying first chapter is updated
      expect(mockChapter1.title).toBe('Merged Chapter Title');
      expect(mockChapter1.text).toBe('Text of chapter one.\n\nText of chapter two.');
      expect(mockChapter1.audio.status).toBe('NONE'); // Audio status reset
      expect(mockChapter1.save).toHaveBeenCalled();

      // Verify deletion of the second chapter
      expect(Chapter.deleteMany).toHaveBeenCalledWith({ _id: { $in: ['ch-2'] }, bookId: mockBookId });

      // Verify reordering remaining chapters
      expect(Chapter.bulkWrite).toHaveBeenCalled();
      expect(Chapter.countDocuments).toHaveBeenCalledWith({ bookId: mockBookId });

      // Book totalChapters updated
      expect(mockBook.totalChapters).toBe(2);
      expect(mockBook.save).toHaveBeenCalled();

      expect(result).toBe(mockChapter1);
    });

    it('should throw error if not all chapters to merge are found', async () => {
      Book.findOne = jest.fn().mockResolvedValue({ _id: mockBookId, userId: mockUserId });
      Chapter.find = jest.fn().mockResolvedValue([{ _id: 'ch-1', bookId: mockBookId }]); // Only 1 found instead of 2

      await expect(
        ChapterService.mergeChapters(mockUserId, mockBookId, ['ch-1', 'ch-2'], 'Merged Title')
      ).rejects.toThrow('Some chapters were not found or do not belong to this book');
    });
  });
});
