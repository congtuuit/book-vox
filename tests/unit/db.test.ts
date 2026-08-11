import { BookService } from '@/lib/books/service';
import { ChapterService } from '@/lib/chapters/service';
import { Book } from '@/lib/db/models/book';
import { Chapter } from '@/lib/db/models/chapter';

// Mock mongoose
jest.mock('@/lib/db/mongoose', () => ({
  connectDB: jest.fn().mockResolvedValue(null),
}));

// Mock Mongoose models
jest.mock('@/lib/db/models/book');
jest.mock('@/lib/db/models/chapter');

describe('Database Services CRUD Tests', () => {
  const mockUserId = 'test-user-123';
  const mockBookId = 'book-id-456';
  const mockChapterId = 'chapter-id-789';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('BookService', () => {
    it('should create a new book successfully', async () => {
      const mockBookData = {
        title: 'Test Book',
        author: 'Test Author',
        description: 'Test Description',
        language: 'en' as const,
      };

      const mockSavedBook = {
        ...mockBookData,
        _id: mockBookId,
        userId: mockUserId,
        status: 'DRAFT',
        totalPages: 0,
        totalChapters: 0,
        save: jest.fn().mockResolvedValue({
          _id: mockBookId,
          title: 'Test Book',
          userId: mockUserId,
        }),
      };

      // Mock the Book constructor
      (Book as unknown as jest.Mock).mockImplementation(() => mockSavedBook);

      const result = await BookService.createBook(mockUserId, mockBookData);

      expect(Book).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Test Book',
          userId: mockUserId,
          status: 'DRAFT',
        })
      );
      expect(mockSavedBook.save).toHaveBeenCalled();
      expect(result).toHaveProperty('_id', mockBookId);
    });

    it('should get a book by ID if owned by user', async () => {
      const mockFindOne = jest.fn().mockResolvedValue({
        _id: mockBookId,
        title: 'Test Book',
        userId: mockUserId,
      });
      Book.findOne = mockFindOne;

      const result = await BookService.getBookById(mockUserId, mockBookId);

      expect(Book.findOne).toHaveBeenCalledWith({ _id: mockBookId, userId: mockUserId });
      expect(result).toHaveProperty('title', 'Test Book');
    });

    it('should update a book successfully', async () => {
      const updateData = { title: 'Updated Title' };
      const mockFindOneAndUpdate = jest.fn().mockResolvedValue({
        _id: mockBookId,
        title: 'Updated Title',
        userId: mockUserId,
      });
      Book.findOneAndUpdate = mockFindOneAndUpdate;

      const result = await BookService.updateBook(mockUserId, mockBookId, updateData);

      expect(Book.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: mockBookId, userId: mockUserId },
        { $set: updateData },
        { new: true, runValidators: true }
      );
      expect(result).toHaveProperty('title', 'Updated Title');
    });

    it('should delete a book successfully', async () => {
      const mockDeleteOne = jest.fn().mockResolvedValue({ deletedCount: 1 });
      Book.deleteOne = mockDeleteOne;

      const result = await BookService.deleteBook(mockUserId, mockBookId);

      expect(Book.deleteOne).toHaveBeenCalledWith({ _id: mockBookId, userId: mockUserId });
      expect(result).toBe(true);
    });
  });

  describe('ChapterService', () => {
    it('should create a chapter successfully and increment book totalChapters', async () => {
      const mockChapterData = {
        bookId: mockBookId,
        title: 'Chapter 1',
        text: 'This is the chapter text.',
        language: 'en' as const,
      };

      const mockSavedChapter = {
        ...mockChapterData,
        _id: mockChapterId,
        chapterNumber: 1,
        audio: { status: 'NONE' },
        save: jest.fn().mockResolvedValue({
          _id: mockChapterId,
          title: 'Chapter 1',
          chapterNumber: 1,
        }),
      };

      // Mock book verification
      Book.findOne = jest.fn().mockResolvedValue({ _id: mockBookId, userId: mockUserId });
      // Mock last chapter lookup (returns null, meaning first chapter is 1)
      Chapter.findOne = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          select: jest.fn().mockResolvedValue(null),
        }),
      });

      // Mock Chapter constructor
      (Chapter as unknown as jest.Mock).mockImplementation(() => mockSavedChapter);
      Book.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });

      const result = await ChapterService.createChapter(mockUserId, mockChapterData);

      expect(Book.findOne).toHaveBeenCalledWith({ _id: mockBookId, userId: mockUserId });
      expect(Chapter).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Chapter 1',
          chapterNumber: 1,
        })
      );
      expect(mockSavedChapter.save).toHaveBeenCalled();
      expect(Book.updateOne).toHaveBeenCalledWith(
        { _id: mockBookId },
        { $inc: { totalChapters: 1 } }
      );
      expect(result).toHaveProperty('chapterNumber', 1);
    });

    it('should delete a chapter and decrement book totalChapters', async () => {
      const mockChapter = {
        _id: mockChapterId,
        bookId: mockBookId,
        chapterNumber: 1,
      };

      // Mock getChapterById flow
      Chapter.findById = jest.fn().mockResolvedValue(mockChapter);
      Book.findOne = jest.fn().mockResolvedValue({ _id: mockBookId, userId: mockUserId });
      Chapter.deleteOne = jest.fn().mockResolvedValue({ deletedCount: 1 });
      Book.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });

      const result = await ChapterService.deleteChapter(mockUserId, mockChapterId);

      expect(Chapter.deleteOne).toHaveBeenCalledWith({ _id: mockChapterId });
      expect(Book.updateOne).toHaveBeenCalledWith(
        { _id: mockBookId },
        { $inc: { totalChapters: -1 } }
      );
      expect(result).toBe(true);
    });
  });
});
