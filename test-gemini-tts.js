const fs = require('fs');
const path = require('path');

// Load environment variables from .env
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
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.substring(1, val.length - 1);
    }
    process.env[key] = val;
  });
  console.log('Loaded env variables.');
}

loadEnv();

async function runTest() {
  // Use configured env parameters or fallback
  const apiKey = process.env.TTS_API_KEY || 'AIzaSyAj-TuCT0-rwmJ0EQgSuToD_mpf2836fO4';
  const model = process.env.TTS_MODEL || 'gemini-2.5-flash-preview-tts';
  const voice = 'Kore';
  const text = 'Xin chào, đây là bài kiểm tra thử nghiệm giọng đọc tự nhiên của Gemini TTS trên ứng dụng BookVox.';

  console.log('\n--- Testing Gemini 2.5 TTS Synthesis ---');
  console.log(`Model:   ${model}`);
  console.log(`Voice:   ${voice}`);
  console.log(`Text:    "${text}"`);
  console.log(`API Key: ${apiKey.substring(0, 8)}...`);

  const requestUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const payload = {
    contents: [
      {
        parts: [
          {
            text: text,
          },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voice,
          },
        },
      },
    },
  };

  try {
    console.log('Sending request to Gemini API...');
    const response = await fetch(requestUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API Error: ${response.status} ${response.statusText} - ${errText}`);
    }

    const resData = await response.json();
    const candidate = resData?.candidates?.[0];
    const part = candidate?.content?.parts?.[0];
    const inlineData = part?.inlineData;

    if (!inlineData || !inlineData.data) {
      console.error('Invalid response format:', JSON.stringify(resData, null, 2));
      throw new Error('Missing audio data in response.');
    }

    console.log('Audio data received from Gemini API. Decoding Base64...');
    const base64Data = inlineData.data;
    const pcmBuffer = Buffer.from(base64Data, 'base64');
    console.log(`Raw PCM bytes count: ${pcmBuffer.length} bytes.`);

    // Swap endianness: big-endian L16 to little-endian PCM
    console.log('Converting big-endian PCM to little-endian WAV format...');
    for (let i = 0; i < pcmBuffer.length - 1; i += 2) {
      const temp = pcmBuffer[i];
      pcmBuffer[i] = pcmBuffer[i + 1];
      pcmBuffer[i + 1] = temp;
    }

    // Wrap with WAV header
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
    const outputPath = path.join(__dirname, 'test-gemini.wav');

    fs.writeFileSync(outputPath, finalWavBuffer);
    console.log(`\n✅ Success! Saved WAV audio file to: ${outputPath}`);
    console.log('You can play this WAV file now to listen to the synthesized speech.');
  } catch (err) {
    console.error('❌ Test failed:', err.message);
  }
}

runTest();
