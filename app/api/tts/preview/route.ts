import { NextRequest, NextResponse } from 'next/server';
import { getTTSProvider } from '@/lib/tts/provider';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function GET(request: NextRequest) {
  try {
    const userId = getCurrentUserId();
    const { searchParams } = new URL(request.url);
    const voice = searchParams.get('voice');
    const lang = searchParams.get('lang') || 'en';

    if (!voice) {
      return NextResponse.json({ success: false, error: 'Voice is required' }, { status: 400 });
    }

    const provider = await getTTSProvider(userId);

    // Choose appropriate preview text
    const text = lang === 'vi'
      ? `Xin chào, đây là bản thử nghiệm giọng nói ${voice} trên ứng dụng BookVox.`
      : `Hello, this is a preview of the ${voice} voice on BookVox.`;

    logger.info(`Generating voice preview for voice: ${voice}, language: ${lang}`, 'API:TTSPreview');

    const result = await provider.synthesize({
      text,
      language: lang,
      voice,
    });

    const contentType = result.format === 'wav' ? 'audio/wav' : 'audio/mpeg';

    return new NextResponse(new Uint8Array(result.audioBuffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': result.audioBuffer.length.toString(),
        'Cache-Control': 'public, max-age=3600', // Cache for 1 hour to save API costs
      },
    });
  } catch (error) {
    logger.error('Failed to generate voice preview', error, 'API:TTSPreview');
    const message = error instanceof Error ? error.message : 'Unknown error';

    let status = 500;
    let friendlyMessage = 'Failed to generate voice preview';

    if (
      message.includes('429') ||
      message.includes('quota') ||
      message.includes('RESOURCE_EXHAUSTED') ||
      message.includes('limit')
    ) {
      status = 429;
      friendlyMessage = 'TTS provider rate limit or daily quota exceeded. Please check your plan limits or try again later.';
    } else if (
      message.includes('401') ||
      message.includes('API key') ||
      message.includes('invalid') ||
      message.includes('Unauthorized')
    ) {
      status = 401;
      friendlyMessage = 'Invalid or expired TTS API key. Please check your configuration.';
    } else {
      friendlyMessage = `Failed to generate preview: ${message}`;
    }

    return NextResponse.json({ success: false, error: friendlyMessage }, { status });
  }
}
