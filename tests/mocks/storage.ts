import { StorageProvider, StorageUploadInput, StorageObject } from '@/lib/storage/types';

/**
 * Mock Storage Provider for testing
 * Stores files in memory
 */
export class MockStorageProvider implements StorageProvider {
  private files = new Map<string, { buffer: Buffer; contentType: string; uploadedAt: Date }>();

  async upload(input: StorageUploadInput): Promise<StorageObject> {
    this.files.set(input.key, {
      buffer: input.buffer,
      contentType: input.contentType,
      uploadedAt: new Date(),
    });
    return {
      key: input.key,
      url: `mock://storage/${input.key}`,
      size: input.buffer.length,
      contentType: input.contentType,
      uploadedAt: new Date(),
    };
  }

  async delete(key: string): Promise<void> {
    this.files.delete(key);
  }

  async getSignedUrl(key: string): Promise<string> {
    if (!this.files.has(key)) {
      throw new Error(`File not found: ${key}`);
    }
    return `mock://signed/${key}?token=mock-token`;
  }

  getPublicUrl(key: string): string {
    return `mock://public/${key}`;
  }

  async exists(key: string): Promise<boolean> {
    return this.files.has(key);
  }

  getName(): string {
    return 'mock';
  }

  /** Test helper: get stored buffer */
  getBuffer(key: string): Buffer | undefined {
    return this.files.get(key)?.buffer;
  }

  /** Test helper: get all stored keys */
  getKeys(): string[] {
    return Array.from(this.files.keys());
  }

  /** Test helper: clear all files */
  clear(): void {
    this.files.clear();
  }
}
