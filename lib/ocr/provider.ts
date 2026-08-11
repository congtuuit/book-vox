import { OCRProvider } from './types';
import { OCRSpaceProvider } from './ocr-space';
import { logger } from '@/lib/utils/logger';

let ocrInstance: OCRProvider | null = null;

/**
 * Get the configured OCR provider instance (singleton)
 */
export function getOCRProvider(): OCRProvider {
  if (!ocrInstance) {
    logger.info('Initializing OCR.space provider', 'OCR');
    ocrInstance = new OCRSpaceProvider();
  }
  return ocrInstance;
}

/**
 * Set a custom OCR provider (useful for testing)
 */
export function setOCRProvider(provider: OCRProvider): void {
  ocrInstance = provider;
}

/**
 * Reset the OCR provider (for testing cleanup)
 */
export function resetOCRProvider(): void {
  ocrInstance = null;
}
