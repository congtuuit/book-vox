const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

// 1. Parse .env file
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) {
    console.error('.env file not found!');
    process.exit(1);
  }
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const parts = trimmed.split('=');
    const key = parts[0].trim();
    let val = parts.slice(1).join('=').trim();
    // remove surrounding quotes
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.substring(1, val.length - 1);
    }
    process.env[key] = val;
  });
  console.log('Loaded env variables.');
}

loadEnv();

async function getActiveConfig() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log('No MONGODB_URI set, falling back to environment variables.');
    return getEnvConfig();
  }

  try {
    console.log('Connecting to MongoDB to check custom configurations...');
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });

    // Query directly from database to avoid schema import issues
    const dbConfig = await mongoose.connection.db.collection('ttsconfigs').findOne({ userId: 'demo-user-001' });
    await mongoose.disconnect();

    if (dbConfig && dbConfig.provider && (dbConfig.provider === 'edge' || dbConfig.apiKey)) {
      console.log('Found custom database configuration!');
      return {
        provider: dbConfig.provider,
        apiKey: dbConfig.apiKey,
        model: dbConfig.ttsModel,
      };
    }
  } catch (err) {
    console.warn('MongoDB connection failed, falling back to env configurations:', err.message);
  }

  return getEnvConfig();
}

function getEnvConfig() {
  console.log('Using default environment configurations.');
  return {
    provider: process.env.TTS_PROVIDER || 'openai',
    apiKey: process.env.TTS_API_KEY,
    model: process.env.TTS_MODEL,
  };
}

async function runTest() {
  const config = await getActiveConfig();
  const isEdge = config.provider === 'edge';

  if (!isEdge && !config.apiKey) {
    console.error('❌ Error: API Key is not set in database or .env file!');
    process.exit(1);
  }

  const text = 'Xin chào, đây là bài kiểm tra thử nghiệm âm thanh giọng đọc trên ứng dụng BookVox.';
  const isGemini = config.provider === 'gemini';

  // Set default models and voices
  let model = config.model;
  let voice = 'alloy';

  if (isGemini) {
    model = model || 'gemini-2.5-flash-preview-tts';
    voice = 'Kore';
  } else if (isEdge) {
    model = model || 'default';
    voice = 'vi-VN-HoaiMyNeural';
  } else {
    model = model || 'tts-1';
    voice = 'alloy';
  }

  console.log('\n--- Active TTS Provider Configuration ---');
  console.log(`Provider: ${config.provider.toUpperCase()}`);
  console.log(`Model:    ${model}`);
  console.log(`Voice:    ${voice}`);
  if (!isEdge) {
    console.log(`API Key:  ${config.apiKey.substring(0, 8)}...`);
  } else {
    console.log(`API Key:  Not required for Edge TTS`);
  }

  if (isGemini) {
    await runGeminiTTS(config.apiKey, model, voice, text);
  } else if (isEdge) {
    await runEdgeTTS(model, voice, text);
  } else {
    await runOpenAITTS(config.apiKey, model, voice, text);
  }
}

async function runEdgeTTS(model, voice, text) {
  try {
    console.log('Initializing EdgeTTS client...');
    const { EdgeTTS } = require('node-edge-tts');
    const tts = new EdgeTTS({
      voice: voice,
      lang: 'vi-VN'
    });

    const outputPath = path.join(__dirname, 'test-preview-current.mp3');
    console.log('Sending request to Edge TTS WebSocket and writing file...');
    await tts.ttsPromise(text, outputPath);

    console.log(`\n✅ Success! Saved MP3 audio file to: ${outputPath}`);
  } catch (err) {
    console.error('❌ Edge TTS synthesis failed:', err.message);
  }
}

async function runGeminiTTS(apiKey, model, voice, text) {
  const requestUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const payload = {
    contents: [
      {
        parts: [{ text: text }],
      },
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voice },
        },
      },
    },
  };

  try {
    console.log('Sending request to Gemini API...');
    const response = await fetch(requestUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API Error: ${response.status} ${response.statusText} - ${errText}`);
    }

    const resData = await response.json();
    const inlineData = resData?.candidates?.[0]?.content?.parts?.[0]?.inlineData;

    if (!inlineData || !inlineData.data) {
      throw new Error('Missing audio data in Gemini response.');
    }

    console.log('Gemini Audio MimeType:', inlineData.mimeType);
    console.log('Audio data received. Wrapping PCM to WAV...');
    const pcmBuffer = Buffer.from(inlineData.data, 'base64');

    // Prepend 44-byte WAV header
    const wavHeader = Buffer.alloc(44);
    wavHeader.write('RIFF', 0);
    wavHeader.writeUInt32LE(36 + pcmBuffer.length, 4);
    wavHeader.write('WAVE', 8);
    wavHeader.write('fmt ', 12);
    wavHeader.writeUInt32LE(16, 16);
    wavHeader.writeUInt16LE(1, 20); // PCM
    wavHeader.writeUInt16LE(1, 22); // mono
    wavHeader.writeUInt32LE(24000, 24); // 24000 Hz
    wavHeader.writeUInt32LE(48000, 28); // byte rate (24000 * 2)
    wavHeader.writeUInt16LE(2, 32); // block align
    wavHeader.writeUInt16LE(16, 34); // 16-bit
    wavHeader.write('data', 36);
    wavHeader.writeUInt32LE(pcmBuffer.length, 40);

    const finalWavBuffer = Buffer.concat([wavHeader, pcmBuffer]);
    const outputPath = path.join(__dirname, 'test-preview-current.wav');

    fs.writeFileSync(outputPath, finalWavBuffer);
    console.log(`\n✅ Success! Saved WAV audio file to: ${outputPath}`);
  } catch (err) {
    console.error('❌ Gemini synthesis failed:', err.message);
  }
}

async function runOpenAITTS(apiKey, model, voice, text) {
  const requestUrl = 'https://api.openai.com/v1/audio/speech';
  const payload = {
    model: model,
    input: text,
    voice: voice,
    response_format: 'mp3',
  };

  try {
    console.log('Sending request to OpenAI API...');
    const response = await fetch(requestUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenAI API Error: ${response.status} ${response.statusText} - ${errText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const finalMp3Buffer = Buffer.from(arrayBuffer);
    const outputPath = path.join(__dirname, 'test-preview-current.mp3');

    fs.writeFileSync(outputPath, finalMp3Buffer);
    console.log(`\n✅ Success! Saved MP3 audio file to: ${outputPath}`);
  } catch (err) {
    console.error('❌ OpenAI synthesis failed:', err.message);
  }
}

runTest();
