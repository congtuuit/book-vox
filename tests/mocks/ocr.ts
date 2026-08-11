import { OCRProvider, OCRInput, OCRResult } from '@/lib/ocr/types';

/**
 * Mock OCR Provider for testing
 */
export class MockOCRProvider implements OCRProvider {
  private mockResults: Map<string, OCRResult> = new Map();

  async recognize(input: OCRInput): Promise<OCRResult> {
    // Return a predetermined result if set
    const key = input.imageUrl || 'default';
    const preset = this.mockResults.get(key);
    if (preset) return preset;

    // Default mock result
    return {
      text: `Mock OCR text for ${input.language || 'en'} content.\nThis is a test paragraph extracted from the image.`,
      confidence: 0.95,
      language: input.language || 'en',
      provider: 'mock',
    };
  }

  getName(): string {
    return 'mock';
  }

  async isAvailable(): Promise<boolean> {
    return true;
  }

  /** Test helper: set a predetermined result */
  setResult(key: string, result: OCRResult): void {
    this.mockResults.set(key, result);
  }

  /** Test helper: clear all predetermined results */
  clear(): void {
    this.mockResults.clear();
  }
}
