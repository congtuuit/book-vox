import { MockStorageProvider } from '../mocks/storage';
import { StorageKeys } from '@/lib/storage/provider';

describe('Storage Provider Tests', () => {
  let storage: MockStorageProvider;

  beforeEach(() => {
    storage = new MockStorageProvider();
  });

  afterEach(() => {
    storage.clear();
  });

  describe('MockStorageProvider', () => {
    it('should upload a file successfully', async () => {
      const buffer = Buffer.from('test image data');
      const result = await storage.upload({
        key: 'test/image.webp',
        buffer,
        contentType: 'image/webp',
      });

      expect(result.key).toBe('test/image.webp');
      expect(result.size).toBe(buffer.length);
      expect(result.contentType).toBe('image/webp');
      expect(result.url).toContain('mock://storage/test/image.webp');
    });

    it('should delete a file successfully', async () => {
      const buffer = Buffer.from('test data');
      await storage.upload({ key: 'delete-me.txt', buffer, contentType: 'text/plain' });

      expect(await storage.exists('delete-me.txt')).toBe(true);

      await storage.delete('delete-me.txt');

      expect(await storage.exists('delete-me.txt')).toBe(false);
    });

    it('should generate signed URLs for existing files', async () => {
      const buffer = Buffer.from('test data');
      await storage.upload({ key: 'signed.txt', buffer, contentType: 'text/plain' });

      const url = await storage.getSignedUrl('signed.txt');
      expect(url).toContain('mock://signed/signed.txt');
    });

    it('should throw when getting signed URL for non-existent file', async () => {
      await expect(storage.getSignedUrl('nonexistent.txt')).rejects.toThrow('File not found');
    });

    it('should check file existence correctly', async () => {
      expect(await storage.exists('nope.txt')).toBe(false);

      const buffer = Buffer.from('exists');
      await storage.upload({ key: 'exists.txt', buffer, contentType: 'text/plain' });

      expect(await storage.exists('exists.txt')).toBe(true);
    });

    it('should return public URL', () => {
      const url = storage.getPublicUrl('some/file.webp');
      expect(url).toBe('mock://public/some/file.webp');
    });
  });

  describe('StorageKeys', () => {
    it('should generate correct book cover key', () => {
      expect(StorageKeys.bookCover('book-123')).toBe('covers/book-123/cover.webp');
    });

    it('should generate correct book page key', () => {
      expect(StorageKeys.bookPage('book-123', 5)).toBe('books/book-123/pages/5.webp');
    });

    it('should generate correct chapter audio key', () => {
      expect(StorageKeys.chapterAudio('book-123', 'ch-456')).toBe(
        'books/book-123/audio/ch-456.mp3'
      );
    });
  });
});
