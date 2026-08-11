/**
 * Storage Provider Abstraction
 * Supports multiple object storage providers (Cloudflare R2, S3, etc.)
 */

export interface StorageUploadInput {
  key: string;
  buffer: Buffer;
  contentType: string;
  metadata?: Record<string, string>;
}

export interface StorageObject {
  key: string;
  url?: string;
  size: number;
  contentType: string;
  uploadedAt: Date;
}

export interface StorageProvider {
  /**
   * Upload file to storage
   */
  upload(input: StorageUploadInput): Promise<StorageObject>;

  /**
   * Delete file from storage
   */
  delete(key: string): Promise<void>;

  /**
   * Get signed URL for temporary access
   */
  getSignedUrl(key: string, expiresIn?: number): Promise<string>;

  /**
   * Get public URL (if available)
   */
  getPublicUrl(key: string): string;

  /**
   * Check if file exists
   */
  exists(key: string): Promise<boolean>;

  /**
   * Get provider name
   */
  getName(): string;
}
