import { TTSService } from '@/lib/tts/service';
import { ChapterService } from '@/lib/chapters/service';
import { setTTSProvider, resetTTSProvider } from '@/lib/tts/provider';
import { MockTTSProvider } from '../mocks/tts';
import { setStorageProvider, resetStorageProvider } from '@/lib/storage/provider';
import { MockStorageProvider } from '../mocks/storage';

// Mock mongoose connection
jest.mock('@/lib/db/mongoose', () => ({
  connectDB: jest.fn().mockResolvedValue(null),
}));

// Mock ChapterService
jest.mock('@/lib/chapters/service', () => ({
  ChapterService: {
    getChapterById: jest.fn(),
    updateChapterAudio: jest.fn(),
  },
}));

describe('TTSService Tests', () => {
  const mockUserId = 'test-user-123';
  const mockBookId = 'book-id-456';
  const mockChapterId = 'chapter-id-789';
  let mockTTS: MockTTSProvider;
  let mockStorage: MockStorageProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    mockTTS = new MockTTSProvider();
    mockStorage = new MockStorageProvider();
    setTTSProvider(mockTTS);
    setStorageProvider(mockStorage);
  });

  afterEach(() => {
    resetTTSProvider();
    resetStorageProvider();
  });

  describe('generateAudioForChapter', () => {
    it('should set status to GENERATING and trigger background synthesis', async () => {
      // Mock chapter retrieval
      const mockChapter = {
        _id: mockChapterId,
        bookId: mockBookId,
        text: 'This is a test chapter text for synthesis.',
        language: 'en',
        audio: { status: 'NONE' },
      };
      (ChapterService.getChapterById as jest.Mock).mockResolvedValue(mockChapter);

      // Mock update to GENERATING
      const mockGeneratingChapter = {
        ...mockChapter,
        audio: { status: 'GENERATING' },
      };
      (ChapterService.updateChapterAudio as jest.Mock).mockResolvedValue(mockGeneratingChapter);

      // Spy on the background method
      const runBackgroundSpy = jest.spyOn(TTSService as any, 'runBackgroundTTS').mockImplementation(() => Promise.resolve());

      const result = await TTSService.generateAudioForChapter(mockUserId, mockBookId, mockChapterId, 'alloy');

      // Assertions
      expect(ChapterService.getChapterById).toHaveBeenCalledWith(mockUserId, mockChapterId);
      expect(ChapterService.updateChapterAudio).toHaveBeenCalledWith(mockUserId, mockChapterId, {
        status: 'GENERATING',
      });
      expect(runBackgroundSpy).toHaveBeenCalledWith(
        mockUserId,
        mockBookId,
        mockChapterId,
        mockChapter.text,
        mockChapter.language,
        'alloy'
      );
      expect(result.audio.status).toBe('GENERATING');

      runBackgroundSpy.mockRestore();
    });

    it('should throw error if chapter is not found or unauthorized', async () => {
      (ChapterService.getChapterById as jest.Mock).mockResolvedValue(null);

      await expect(
        TTSService.generateAudioForChapter(mockUserId, mockBookId, mockChapterId)
      ).rejects.toThrow('Chapter not found or unauthorized');

      expect(ChapterService.updateChapterAudio).not.toHaveBeenCalled();
    });
  });

  describe('runBackgroundTTS', () => {
    it('should synthesize text, upload to storage, and set status to READY with details', async () => {
      const text = 'This is a test chapter with some words to calculate duration.'; // 11 words
      // Estimated duration: Math.max(1, Math.round((11 / 140) * 60)) = Math.max(1, Math.round(4.7)) = 5 seconds

      // Run background task directly so we can await it
      await (TTSService as any).runBackgroundTTS(
        mockUserId,
        mockBookId,
        mockChapterId,
        text,
        'en',
        'alloy'
      );

      // Verify audio uploaded to R2
      const storageKey = `books/${mockBookId}/audio/${mockChapterId}.mp3`;
      const fileExists = await mockStorage.exists(storageKey);
      expect(fileExists).toBe(true);

      // Verify ChapterService.updateChapterAudio was called to set status to READY
      expect(ChapterService.updateChapterAudio).toHaveBeenCalledWith(
        mockUserId,
        mockChapterId,
        expect.objectContaining({
          status: 'READY',
          storageKey,
          duration: 5, // estimated for 11 words
          provider: 'mock',
          voice: 'alloy',
          format: 'mp3',
        })
      );
    });

    it('should update status to FAILED if synthesis or upload fails', async () => {
      // Mock synthesis failure by throwing an error from provider
      jest.spyOn(mockTTS, 'synthesize').mockRejectedValue(new Error('OpenAI API Quota exceeded'));

      await (TTSService as any).runBackgroundTTS(
        mockUserId,
        mockBookId,
        mockChapterId,
        'Short text.',
        'en',
        'alloy'
      );

      // Verify updateChapterAudio was called with FAILED status
      expect(ChapterService.updateChapterAudio).toHaveBeenCalledWith(mockUserId, mockChapterId, {
        status: 'FAILED',
      });
    });
  });
});
