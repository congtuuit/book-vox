import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl as awsGetSignedUrl } from '@aws-sdk/s3-request-presigner';
import { StorageProvider, StorageUploadInput, StorageObject } from './types';
import { logger } from '@/lib/utils/logger';

/**
 * Cloudflare R2 Storage Provider
 * Uses AWS SDK S3 compatibility layer
 */
export class R2StorageProvider implements StorageProvider {
  private client: S3Client;
  private bucket: string;
  private publicUrl: string;

  constructor() {
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

    if (!accountId || !accessKeyId || !secretAccessKey) {
      logger.warn('R2 credentials not configured. Storage operations will fail.', 'R2StorageProvider');
    }

    this.bucket = process.env.R2_BUCKET_NAME || 'bookvox';
    this.publicUrl = process.env.R2_PUBLIC_URL || '';

    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: accessKeyId || '',
        secretAccessKey: secretAccessKey || '',
      },
    });
  }

  async upload(input: StorageUploadInput): Promise<StorageObject> {
    try {
      logger.info(`Uploading to R2: ${input.key}`, 'R2StorageProvider', {
        contentType: input.contentType,
        size: input.buffer.length,
      });

      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.key,
        Body: input.buffer,
        ContentType: input.contentType,
        Metadata: input.metadata,
      });

      await this.client.send(command);

      return {
        key: input.key,
        url: this.getPublicUrl(input.key),
        size: input.buffer.length,
        contentType: input.contentType,
        uploadedAt: new Date(),
      };
    } catch (error) {
      logger.error(`Failed to upload to R2: ${input.key}`, error, 'R2StorageProvider');
      throw new Error(`Storage upload failed: ${input.key}`);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      logger.info(`Deleting from R2: ${key}`, 'R2StorageProvider');

      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      await this.client.send(command);
    } catch (error) {
      logger.error(`Failed to delete from R2: ${key}`, error, 'R2StorageProvider');
      throw new Error(`Storage delete failed: ${key}`);
    }
  }

  async getSignedUrl(key: string, expiresIn = 3600): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      return await awsGetSignedUrl(this.client, command, { expiresIn });
    } catch (error) {
      logger.error(`Failed to get signed URL: ${key}`, error, 'R2StorageProvider');
      throw new Error(`Failed to generate signed URL: ${key}`);
    }
  }

  getPublicUrl(key: string): string {
    if (this.publicUrl) {
      return `${this.publicUrl}/${key}`;
    }
    return '';
  }

  async exists(key: string): Promise<boolean> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });
      await this.client.send(command);
      return true;
    } catch {
      return false;
    }
  }

  getName(): string {
    return 'cloudflare-r2';
  }
}
