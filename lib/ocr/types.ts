/**
 * OCR Provider Abstraction
 * Supports multiple OCR providers (OCR.space, PaddleOCR, etc.)
 */

export interface OCRInput {
  imageUrl?: string;
  imageBuffer?: Buffer;
  language: string;
}

export interface OCRResult {
  text: string;
  confidence?: number;
  language?: string;
  provider: string;
  error?: string;
}

export interface OCRProvider {
  /**
   * Recognize text from image
   */
  recognize(input: OCRInput): Promise<OCRResult>;

  /**
   * Get provider name
   */
  getName(): string;

  /**
   * Check if provider is available/configured
   */
  isAvailable(): Promise<boolean>;
}
