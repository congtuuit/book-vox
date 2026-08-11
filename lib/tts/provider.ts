import { TTSProvider } from './types';
import { OpenAITTSProvider } from './openai';
import { logger } from '@/lib/utils/logger';

let ttsInstance: TTSProvider | null = null;

/**
 * Get the configured TTS provider instance (singleton)
 */
export function getTTSProvider(): TTSProvider {
  if (!ttsInstance) {
    const providerType = process.env.TTS_PROVIDER;

    if (providerType === 'openai') {
      logger.info('Initializing OpenAI TTS provider', 'TTS');
      ttsInstance = new OpenAITTSProvider();
    } else {
      throw new Error(
        `TTS provider '${providerType}' not configured or supported. Set TTS_PROVIDER=openai and TTS_API_KEY in environment variables.`
      );
    }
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
