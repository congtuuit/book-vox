import { TTSProvider, TTSInput, TTSResult, TTSVoice } from './types';
import { logger } from '@/lib/utils/logger';

export class OpenAITTSProvider implements TTSProvider {
  private apiKey: string;
  private model: string;
  private endpoint: string;

  constructor(apiKey?: string, model?: string) {
    this.apiKey = apiKey || process.env.TTS_API_KEY || '';
    this.model = model || process.env.TTS_MODEL || 'tts-1';
    this.endpoint = 'https://api.openai.com/v1/audio/speech';

    if (!this.apiKey) {
      logger.warn('TTS_API_KEY is not configured', 'OpenAITTSProvider');
    }
  }

  async synthesize(input: TTSInput): Promise<TTSResult> {
    if (!this.apiKey) {
      throw new Error('OpenAI TTS API key is not configured');
    }

    try {
      logger.info(
        `Synthesizing text to speech using OpenAI: model ${this.model}, voice ${input.voice}, speed ${input.speed || 1.0}`,
        'OpenAITTSProvider'
      );

      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          input: input.text,
          voice: input.voice,
          response_format: 'mp3',
          speed: input.speed || 1.0,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('OpenAI TTS API call failed', errorText, 'OpenAITTSProvider');
        throw new Error(`OpenAI TTS API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      return {
        audioBuffer: buffer,
        format: 'mp3',
        provider: 'openai',
      };
    } catch (error) {
      logger.error('OpenAI TTS synthesis failed', error, 'OpenAITTSProvider');
      throw error;
    }
  }

  async getVoices(language: string): Promise<TTSVoice[]> {
    // OpenAI voices are multilingual and support English, Vietnamese, etc.
    return [
      { id: 'alloy', name: 'Alloy (Neutral)', language, gender: 'neutral' },
      { id: 'echo', name: 'Echo (Male)', language, gender: 'male' },
      { id: 'fable', name: 'Fable (Neutral)', language, gender: 'neutral' },
      { id: 'onyx', name: 'Onyx (Male)', language, gender: 'male' },
      { id: 'nova', name: 'Nova (Female)', language, gender: 'female' },
      { id: 'shimmer', name: 'Shimmer (Female)', language, gender: 'female' },
    ];
  }

  getName(): string {
    return 'openai';
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }
}
