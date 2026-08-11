/**
 * TTS Provider Abstraction
 * Supports multiple TTS providers (OpenAI, ElevenLabs, Google, Azure, etc.)
 */

export interface TTSInput {
  text: string;
  language: string;
  voice: string;
  speed?: number;
  format?: string;
}

export interface TTSResult {
  audioBuffer: Buffer;
  format: string;
  duration?: number;
  provider: string;
  error?: string;
}

export interface TTSVoice {
  id: string;
  name: string;
  language: string;
  gender?: string;
  preview?: string;
}

export interface TTSProvider {
  /**
   * Synthesize text to speech
   */
  synthesize(input: TTSInput): Promise<TTSResult>;

  /**
   * Get available voices for a language
   */
  getVoices(language: string): Promise<TTSVoice[]>;

  /**
   * Get provider name
   */
  getName(): string;

  /**
   * Check if provider is available/configured
   */
  isAvailable(): Promise<boolean>;
}
