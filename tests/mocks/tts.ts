import { TTSProvider, TTSInput, TTSResult, TTSVoice } from '@/lib/tts/types';

/**
 * Mock TTS Provider for testing
 */
export class MockTTSProvider implements TTSProvider {
  async synthesize(input: TTSInput): Promise<TTSResult> {
    // Generate a fake audio buffer
    const mockAudio = Buffer.from(`Mock audio for: ${input.text.substring(0, 50)}...`);

    return {
      audioBuffer: mockAudio,
      format: input.format || 'mp3',
      duration: Math.ceil(input.text.length / 10), // ~10 chars per second
      provider: 'mock',
    };
  }

  async getVoices(language: string): Promise<TTSVoice[]> {
    const voices: TTSVoice[] = [
      {
        id: 'mock-en-male',
        name: 'Mock English Male',
        language: 'en',
        gender: 'male',
      },
      {
        id: 'mock-en-female',
        name: 'Mock English Female',
        language: 'en',
        gender: 'female',
      },
      {
        id: 'mock-vi-male',
        name: 'Mock Vietnamese Male',
        language: 'vi',
        gender: 'male',
      },
      {
        id: 'mock-vi-female',
        name: 'Mock Vietnamese Female',
        language: 'vi',
        gender: 'female',
      },
    ];

    return voices.filter((v) => v.language === language);
  }

  getName(): string {
    return 'mock';
  }

  async isAvailable(): Promise<boolean> {
    return true;
  }
}
