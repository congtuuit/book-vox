import { StorageProvider } from './types';
import { R2StorageProvider } from './r2';
import { logger } from '@/lib/utils/logger';

let storageInstance: StorageProvider | null = null;

/**
 * Get the configured storage provider instance (singleton)
 */
export function getStorageProvider(): StorageProvider {
  if (!storageInstance) {
    logger.info('Initializing R2 storage provider', 'Storage');
    storageInstance = new R2StorageProvider();
  }
  return storageInstance;
}

/**
 * Set a custom storage provider (useful for testing)
 */
export function setStorageProvider(provider: StorageProvider): void {
  storageInstance = provider;
}

/**
 * Reset the storage provider (for testing cleanup)
 */
export function resetStorageProvider(): void {
  storageInstance = null;
}

/**
 * Storage key helpers
 */
export const StorageKeys = {
  bookCover(bookId: string): string {
    return `covers/${bookId}/cover.webp`;
  },

  bookPage(bookId: string, pageNumber: number): string {
    return `books/${bookId}/pages/${pageNumber}.webp`;
  },

  chapterAudio(bookId: string, chapterId: string): string {
    return `books/${bookId}/audio/${chapterId}.mp3`;
  },
};
