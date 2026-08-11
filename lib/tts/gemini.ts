import { TTSProvider, TTSInput, TTSResult, TTSVoice } from './types';
import { logger } from '@/lib/utils/logger';

export class GeminiTTSProvider implements TTSProvider {
  private apiKey: string;
  private model: string;
  private endpoint: string;

  constructor(apiKey?: string, model?: string) {
    this.apiKey = apiKey || process.env.TTS_API_KEY || '';
    this.model = model || process.env.TTS_MODEL || 'gemini-2.5-flash-preview-tts';

    // Using generative language API endpoint for Gemini TTS
    this.endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`;

    if (!this.apiKey) {
      logger.warn('Gemini TTS API key is not configured', 'GeminiTTSProvider');
    }
  }

  async synthesize(input: TTSInput): Promise<TTSResult> {
    if (!this.apiKey) {
      throw new Error('Gemini API key is not configured');
    }

    try {
      logger.info(
        `Synthesizing text to speech using Gemini: model ${this.model}, voice ${input.voice}`,
        'GeminiTTSProvider'
      );

      const requestUrl = `${this.endpoint}?key=${this.apiKey}`;
      const payload = {
        contents: [
          {
            parts: [
              {
                text: input.text,
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: input.voice || 'Kore',
              },
            },
          },
        },
      };

      const response = await fetch(requestUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Gemini TTS API call failed', errorText, 'GeminiTTSProvider');
        throw new Error(`Gemini TTS API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const responseData = await response.json();

      // Navigate deep into the response structure
      const candidate = responseData?.candidates?.[0];
      const part = candidate?.content?.parts?.[0];
      const inlineData = part?.inlineData;

      if (!inlineData || !inlineData.data) {
        logger.error('Invalid or missing audio data in Gemini response', JSON.stringify(responseData), 'GeminiTTSProvider');
        throw new Error('Failed to retrieve audio data from Gemini API response');
      }

      const base64Data = inlineData.data;
      const pcmBuffer = Buffer.from(base64Data, 'base64');

      // Swap the byte order (endianness) from big-endian (RFC L16) to little-endian (WAV PCM)
      for (let i = 0; i < pcmBuffer.length - 1; i += 2) {
        const temp = pcmBuffer[i];
        pcmBuffer[i] = pcmBuffer[i + 1];
        pcmBuffer[i + 1] = temp;
      }

      // Prepend standard 44-byte WAV header (24000Hz, 16-bit, mono PCM)
      const wavHeader = Buffer.alloc(44);

      // RIFF identifier
      wavHeader.write('RIFF', 0);
      // ChunkSize (file size minus 8 bytes)
      wavHeader.writeUInt32LE(36 + pcmBuffer.length, 4);
      // WAVE identifier
      wavHeader.write('WAVE', 8);
      // Subchunk1ID
      wavHeader.write('fmt ', 12);
      // Subchunk1Size (16 for PCM)
      wavHeader.writeUInt32LE(16, 16);
      // AudioFormat (1 for PCM)
      wavHeader.writeUInt16LE(1, 20);
      // NumChannels (1 for Mono)
      wavHeader.writeUInt16LE(1, 22);
      // SampleRate (24000Hz)
      wavHeader.writeUInt32LE(24000, 24);
      // ByteRate (SampleRate * NumChannels * BitsPerSample/8 = 24000 * 1 * 2)
      wavHeader.writeUInt32LE(48000, 28);
      // BlockAlign (NumChannels * BitsPerSample/8 = 2)
      wavHeader.writeUInt16LE(2, 32);
      // BitsPerSample (16-bit)
      wavHeader.writeUInt16LE(16, 34);
      // Subchunk2ID
      wavHeader.write('data', 36);
      // Subchunk2Size
      wavHeader.writeUInt32LE(pcmBuffer.length, 40);

      const finalWavBuffer = Buffer.concat([wavHeader, pcmBuffer]);

      return {
        audioBuffer: finalWavBuffer,
        format: 'wav',
        provider: 'gemini',
      };
    } catch (error) {
      logger.error('Gemini TTS synthesis failed', error, 'GeminiTTSProvider');
      throw error;
    }
  }

  async getVoices(language: string): Promise<TTSVoice[]> {
    // Gemini 2.5 support 5 high quality voices
    return [
      { id: 'Kore', name: 'Kore (Recommended)', language, gender: 'neutral' },
      { id: 'Aoede', name: 'Aoede (Expressive)', language, gender: 'female' },
      { id: 'Puck', name: 'Puck (Soft)', language, gender: 'male' },
      { id: 'Charon', name: 'Charon (Deep)', language, gender: 'male' },
      { id: 'Fenrir', name: 'Fenrir (Warm)', language, gender: 'male' },
    ];
  }

  getName(): string {
    return 'gemini';
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }
}
