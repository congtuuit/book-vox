import { TTSProvider, TTSInput, TTSResult, TTSVoice } from './types';
import { EdgeTTS } from 'node-edge-tts';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { randomBytes } from 'crypto';
import { logger } from '@/lib/utils/logger';

export class EdgeTTSProvider implements TTSProvider {
  private voice: string;
  private rate: string;

  constructor(voice?: string, rate?: string) {
    this.voice = voice || '';
    this.rate = rate || 'default';
  }

  async synthesize(input: TTSInput): Promise<TTSResult> {
    try {
      // Determine voice to use
      let voiceToUse = input.voice || this.voice;

      // Fallback voices based on language if not specified
      if (!voiceToUse) {
        const isVi = input.language?.toLowerCase().startsWith('vi');
        voiceToUse = isVi ? 'vi-VN-HoaiMyNeural' : 'en-US-JennyNeural';
      }

      // Convert numeric speed (e.g. 1.15) to Edge rate string (e.g. "+15%")
      let rateToUse = this.rate;
      if (input.speed !== undefined && input.speed !== 1.0) {
        const percent = Math.round((input.speed - 1) * 100);
        rateToUse = percent >= 0 ? `+${percent}%` : `${percent}%`;
      }

      logger.info(
        `Synthesizing text to speech using Edge TTS: voice ${voiceToUse}, rate ${rateToUse}`,
        'EdgeTTSProvider'
      );

      // Create a temporary file path to store the output MP3
      const tempFilename = `edge-tts-${randomBytes(8).toString('hex')}.mp3`;
      const tempPath = path.join(os.tmpdir(), tempFilename);

      const tts = new EdgeTTS({
        voice: voiceToUse,
        lang: input.language || (voiceToUse.startsWith('vi') ? 'vi-VN' : 'en-US'),
        rate: rateToUse,
      });

      // Generate the file
      await tts.ttsPromise(input.text, tempPath);

      // Read the file buffer
      if (!fs.existsSync(tempPath)) {
        throw new Error('Temporary Edge TTS file was not created successfully');
      }

      const audioBuffer = fs.readFileSync(tempPath);

      // Clean up the temporary file asynchronously
      fs.unlink(tempPath, (err) => {
        if (err) {
          logger.warn(`Failed to delete temporary Edge TTS file: ${tempPath}`, 'EdgeTTSProvider', { error: err.message });
        }
      });

      return {
        audioBuffer,
        format: 'mp3',
        provider: 'edge',
      };
    } catch (error) {
      logger.error('Edge TTS synthesis failed', error, 'EdgeTTSProvider');
      throw error;
    }
  }

  async getVoices(language: string): Promise<TTSVoice[]> {
    const isVi = language.toLowerCase().startsWith('vi');
    if (isVi) {
      return [
        { id: 'vi-VN-HoaiMyNeural', name: 'Hoai My (Female)', language, gender: 'female' },
        { id: 'vi-VN-NamMinhNeural', name: 'Nam Minh (Male)', language, gender: 'male' },
      ];
    }

    // Default to high quality English voices
    return [
      { id: 'en-US-JennyNeural', name: 'Jenny (Female)', language, gender: 'female' },
      { id: 'en-US-GuyNeural', name: 'Guy (Male)', language, gender: 'male' },
      { id: 'en-US-AriaNeural', name: 'Aria (Female)', language, gender: 'female' },
      { id: 'en-GB-SoniaNeural', name: 'Sonia (Female - UK)', language, gender: 'female' },
      { id: 'en-GB-RyanNeural', name: 'Ryan (Male - UK)', language, gender: 'male' },
    ];
  }

  getName(): string {
    return 'edge';
  }

  async isAvailable(): Promise<boolean> {
    // Edge TTS is an online service that does not require an API key
    return true;
  }
}
