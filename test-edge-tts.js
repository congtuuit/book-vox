const fs = require('fs');
const path = require('path');
const { EdgeTTS } = require('node-edge-tts');

async function runTest() {
  const text = 'Xin chào, đây là bài kiểm tra thử nghiệm giọng đọc tự nhiên của Edge TTS trên ứng dụng BookVox. Giọng đọc này hoàn toàn miễn phí và không bị giới hạn quota.';
  const outputPath = path.join(__dirname, 'test-edge.mp3');

  // Microsoft Edge Vietnamese Voices:
  // - vi-VN-HoaiMyNeural (Giọng Nữ)
  // - vi-VN-NamMinhNeural (Giọng Nam)
  const voice = 'vi-VN-HoaiMyNeural';
  const lang = 'vi-VN';

  console.log('\n--- Testing Edge TTS (Microsoft Edge Read Aloud API) ---');
  console.log(`Voice:   ${voice}`);
  console.log(`Lang:    ${lang}`);
  console.log(`Text:    "${text}"`);
  console.log(`Output:  ${outputPath}`);

  try {
    console.log('Initializing EdgeTTS client...');
    const tts = new EdgeTTS({
      voice: voice,
      lang: lang
    });

    console.log('Sending synthesis request and writing to file...');
    const start = Date.now();
    await tts.ttsPromise(text, outputPath);
    const duration = ((Date.now() - start) / 1000).toFixed(2);

    if (fs.existsSync(outputPath)) {
      const stats = fs.statSync(outputPath);
      console.log(`\n✅ Success! Saved MP3 audio file in ${duration}s`);
      console.log(`File path: ${outputPath}`);
      console.log(`File size: ${(stats.size / 1024).toFixed(2)} KB`);
    } else {
      throw new Error('Audio file was not created.');
    }
  } catch (err) {
    console.error('❌ Edge TTS synthesis failed:', err);
  }
}

runTest();
