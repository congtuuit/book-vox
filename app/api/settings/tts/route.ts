import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { TTSConfig } from '@/lib/db/models/tts-config';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function GET() {
  try {
    const userId = getCurrentUserId();
    await connectDB();
    const config = await TTSConfig.findOne({ userId });

    // Return sanitized config (mask API key for safety in frontend, but allow empty to indicate it is set)
    if (config) {
      return NextResponse.json({
        success: true,
        data: {
          provider: config.provider,
          model: config.ttsModel,
          hasApiKey: !!config.apiKey,
        },
      });
    }

    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    logger.error('Failed to load TTS config', error, 'API:SettingsTTS');
    return NextResponse.json({ success: false, error: 'Failed to load TTS config' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = getCurrentUserId();
    const body = await request.json();
    const { provider, model, apiKey } = body;

    if (!provider || !model) {
      return NextResponse.json(
        { success: false, error: 'Provider and Model are required' },
        { status: 400 }
      );
    }

    if (provider !== 'openai' && provider !== 'gemini' && provider !== 'edge') {
      return NextResponse.json(
        { success: false, error: 'Invalid provider' },
        { status: 400 }
      );
    }

    await connectDB();

    // Determine the final API key (if empty and pre-existing config exists, keep old key)
    let finalApiKey = apiKey;
    if (provider !== 'edge') {
      if (!finalApiKey) {
        const existingConfig = await TTSConfig.findOne({ userId });
        if (existingConfig && existingConfig.apiKey) {
          finalApiKey = existingConfig.apiKey;
        } else {
          return NextResponse.json(
            { success: false, error: 'API key is required for initial configuration' },
            { status: 400 }
          );
        }
      }
    } else {
      finalApiKey = apiKey || '';
    }

    const config = await TTSConfig.findOneAndUpdate(
      { userId },
      {
        provider,
        ttsModel: model,
        apiKey: finalApiKey,
      },
      { new: true, upsert: true }
    );

    return NextResponse.json({
      success: true,
      data: {
        provider: config.provider,
        model: config.ttsModel,
        hasApiKey: !!config.apiKey,
      },
    });
  } catch (error) {
    logger.error('Failed to save TTS config', error, 'API:SettingsTTS');
    return NextResponse.json({ success: false, error: 'Failed to save TTS config' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const userId = getCurrentUserId();
    await connectDB();
    await TTSConfig.deleteOne({ userId });
    return NextResponse.json({ success: true, message: 'Settings reset to environment defaults' });
  } catch (error) {
    logger.error('Failed to reset TTS config', error, 'API:SettingsTTS');
    return NextResponse.json({ success: false, error: 'Failed to reset settings' }, { status: 500 });
  }
}
