import { TTSProvider } from './types';
import { logger } from '@/lib/utils/logger';

let ttsInstance: TTSProvider | null = null;

/**
 * Get the configured TTS provider instance (singleton)
 */
export function getTTSProvider(): TTSProvider {
  if (!ttsInstance) {
    // TODO: Implement real TTS provider (OpenAI, ElevenLabs, etc.)
    // For now, throw error if no provider is set
    throw new Error(
      'TTS provider not configured. Set TTS_PROVIDER and TTS_API_KEY in environment variables.'
    );
  }
  return ttsInstance;
}

/**
 * Set a custom TTS provider (useful for testing or runtime configuration)
 */
export function setTTSProvider(provider: TTSProvider): void {
  logger.info(`Setting TTS provider: ${provider.getName()}`, 'TTS');
  ttsInstance = provider;
}

/**
 * Reset the TTS provider (for testing cleanup)
 */
export function resetTTSProvider(): void {
  ttsInstance = null;
}
