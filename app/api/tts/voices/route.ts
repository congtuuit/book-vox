import { NextRequest, NextResponse } from 'next/server';
import { getTTSProvider } from '@/lib/tts/provider';
import { logger } from '@/lib/utils/logger';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const lang = searchParams.get('lang') || 'en';

    const provider = getTTSProvider();
    const voices = await provider.getVoices(lang);

    return NextResponse.json({ success: true, data: voices });
  } catch (error) {
    logger.error('Failed to get available voices', error, 'API:TTSVoices');
    return NextResponse.json({ success: false, error: 'Failed to fetch voices' }, { status: 500 });
  }
}
