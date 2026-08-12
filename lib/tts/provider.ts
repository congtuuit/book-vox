import { TTSProvider } from './types';
import { OpenAITTSProvider } from './openai';
import { GeminiTTSProvider } from './gemini';
import { EdgeTTSProvider } from './edge';
import { connectDB } from '@/lib/db/mongoose';
import { TTSConfig } from '@/lib/db/models/tts-config';
import { logger } from '@/lib/utils/logger';

let ttsInstance: TTSProvider | null = null;

/**
 * Get the configured TTS provider instance (async, loaded from DB with env fallback)
 */
export async function getTTSProvider(userId: string): Promise<TTSProvider> {
  // If a custom instance was manually set (e.g. for testing), return it
  if (ttsInstance) {
    return ttsInstance;
  }

  // 1. Try to load config from database first
  try {
    await connectDB();
    const dbConfig = await TTSConfig.findOne({ userId });

    if (dbConfig && dbConfig.provider && (dbConfig.provider === 'edge' || dbConfig.apiKey)) {
      logger.info(`Initializing TTS provider from database configuration for user: ${userId}`, 'TTS', {
        provider: dbConfig.provider,
        model: dbConfig.ttsModel,
      });

      if (dbConfig.provider === 'openai') {
        return new OpenAITTSProvider(dbConfig.apiKey, dbConfig.ttsModel);
      } else if (dbConfig.provider === 'gemini') {
        return new GeminiTTSProvider(dbConfig.apiKey, dbConfig.ttsModel);
      } else if (dbConfig.provider === 'edge') {
        return new EdgeTTSProvider(dbConfig.ttsModel);
      }
    }
  } catch (dbErr) {
    logger.error('Failed to load TTS config from database, falling back to environment variables', dbErr, 'TTS');
  }

  // 2. Fallback to environment variables
  const providerType = process.env.TTS_PROVIDER;
  const apiKey = process.env.TTS_API_KEY;
  const model = process.env.TTS_MODEL;

  logger.info(`Initializing TTS provider from environment variables: ${providerType}`, 'TTS', {
    model: model || 'default',
  });

  if (providerType === 'openai') {
    return new OpenAITTSProvider(apiKey, model);
  } else if (providerType === 'gemini') {
    return new GeminiTTSProvider(apiKey, model);
  } else if (providerType === 'edge') {
    return new EdgeTTSProvider(model);
  } else {
    throw new Error(
      `TTS provider '${providerType}' not configured or supported. Please configure TTS settings in settings page or environment variables.`
    );
  }
}

/**
 * Set a custom TTS provider (useful for testing or runtime configuration)
 */
export function setTTSProvider(provider: TTSProvider): void {
  logger.info(`Setting custom TTS provider: ${provider.getName()}`, 'TTS');
  ttsInstance = provider;
}

/**
 * Reset the TTS provider (for testing cleanup)
 */
export function resetTTSProvider(): void {
  ttsInstance = null;
}
