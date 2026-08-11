import { OCRProvider, OCRInput, OCRResult } from './types';
import { logger } from '@/lib/utils/logger';

interface OCRSpaceResponse {
  ParsedResults?: Array<{
    ParsedText: string;
    ErrorMessage?: string;
    FileParseExitCode: number;
  }>;
  OCRExitCode: number;
  IsErroredOnProcessing: boolean;
  ErrorMessage?: string[];
}

/**
 * OCR.space API Provider
 * https://ocr.space/ocrapi
 */
export class OCRSpaceProvider implements OCRProvider {
  private apiKey: string;
  private endpoint: string;

  constructor() {
    this.apiKey = process.env.OCR_SPACE_API_KEY || '';
    this.endpoint = process.env.OCR_SPACE_ENDPOINT || 'https://api.ocr.space/parse/image';

    if (!this.apiKey) {
      logger.warn('OCR_SPACE_API_KEY not configured', 'OCRSpaceProvider');
    }
  }

  async recognize(input: OCRInput): Promise<OCRResult> {
    if (!this.apiKey) {
      throw new Error('OCR.space API key not configured');
    }

    try {
      logger.info(`Running OCR for language: ${input.language}`, 'OCRSpaceProvider');

      const formData = new FormData();
      formData.append('apikey', this.apiKey);
      formData.append('language', this.mapLanguage(input.language));
      formData.append('isOverlayRequired', 'false');
      formData.append('detectOrientation', 'true');
      formData.append('scale', 'true');

      // Engine 2 supports Vietnamese (vnm) and is faster/more accurate
      const ocrEngine = '2';
      formData.append('OCREngine', ocrEngine);

      if (input.imageUrl) {
        formData.append('url', input.imageUrl);
      } else if (input.imageBuffer) {
        const blob = new Blob([new Uint8Array(input.imageBuffer)], { type: 'image/png' });
        formData.append('file', blob, 'image.png');
      } else {
        throw new Error('Either imageUrl or imageBuffer must be provided');
      }

      const response = await fetch(this.endpoint, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`OCR.space API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as OCRSpaceResponse;

      if (data.IsErroredOnProcessing) {
        const errorMsg = data.ErrorMessage?.join(', ') || 'Unknown error';
        logger.error('OCR.space processing error', errorMsg, 'OCRSpaceProvider');
        return {
          text: '',
          provider: 'ocr-space',
          error: errorMsg,
        };
      }

      if (!data.ParsedResults || data.ParsedResults.length === 0) {
        return {
          text: '',
          provider: 'ocr-space',
          error: 'No text detected',
        };
      }

      const result = data.ParsedResults[0];
      if (result.FileParseExitCode !== 1) {
        return {
          text: '',
          provider: 'ocr-space',
          error: result.ErrorMessage || 'Failed to parse image',
        };
      }

      return {
        text: result.ParsedText || '',
        language: input.language,
        provider: 'ocr-space',
      };
    } catch (error) {
      logger.error('OCR.space API call failed', error, 'OCRSpaceProvider');
      throw error;
    }
  }

  getName(): string {
    return 'ocr-space';
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }

  /**
   * Map our language codes to OCR.space language codes
   */
  private mapLanguage(lang: string): string {
    const langMap: Record<string, string> = {
      en: 'eng',
      vi: 'vnm',
      auto: 'eng', // Default to English for auto-detect
    };
    return langMap[lang] || 'eng';
  }
}
