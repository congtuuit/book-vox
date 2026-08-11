# TTS API Request & Response Formats Analysis

This document provides a detailed technical comparison of the text-to-speech (TTS) API formats for **OpenAI**, **Gemini (Google Cloud TTS)**, and **ElevenLabs**, along with a recommended design for a **Self-Hosted TTS API** that integrates seamlessly into personal platforms like BookVox.

---

## 1. OpenAI TTS API

OpenAI offers a highly simplified, direct API for text-to-speech. It is designed to take a text block and return a raw audio stream.

### Endpoint & Headers
* **URL:** `POST https://api.openai.com/v1/audio/speech`
* **Headers:**
  ```http
  Authorization: Bearer <OPENAI_API_KEY>
  Content-Type: application/json
  ```

### Request Body (JSON)
```json
{
  "model": "tts-1",
  "input": "This is the text to synthesize. Maximum length is 4096 characters.",
  "voice": "alloy",
  "response_format": "mp3",
  "speed": 1.0
}
```

### Parameters Detail
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `model` | String | Yes | The TTS engine model: `tts-1` (optimized for speed/latency) or `tts-1-hd` (optimized for quality). |
| `input` | String | Yes | The text content to convert. Max length: **4096 characters**. |
| `voice` | String | Yes | Pre-selected voice model: `alloy`, `echo`, `fable`, `onyx`, `nova`, or `shimmer`. |
| `response_format` | String | No | Audio format. Defaults to `mp3`. Supported: `mp3`, `opus`, `aac`, `flac`, `wav`, `pcm`. |
| `speed` | Number | No | Speed of generation. Defaults to `1.0`. Allowed range: `0.25` to `4.0`. |

### Response Format
* **Content-Type:** `audio/mpeg` (for `mp3`), `audio/ogg` (for `opus`), etc.
* **Body:** Raw binary stream of the synthesized audio.

---

## 2. Gemini TTS API (via Google Cloud TTS)

Gemini models themselves do not have a dedicated simple text-to-speech REST endpoint. Instead, developers use the **Google Cloud Text-to-Speech API**, which is extremely feature-rich and supports extensive configurations (such as SSML markup and detailed tuning).

### Endpoint & Headers
* **URL:** `POST https://texttospeech.googleapis.com/v1/text:synthesize`
* **Headers:**
  ```http
  X-Goog-Api-Key: <GOOGLE_CLOUD_API_KEY>
  Content-Type: application/json
  ```

### Request Body (JSON)
```json
{
  "input": {
    "text": "This is the plain text to synthesize."
  },
  "voice": {
    "languageCode": "vi-VN",
    "name": "vi-VN-Wavenet-A",
    "ssmlGender": "FEMALE"
  },
  "audioConfig": {
    "audioEncoding": "MP3",
    "speakingRate": 1.0,
    "pitch": 0.0,
    "volumeGainDb": 0.0
  }
}
```

### Parameters Detail
* **`input`**: Contains either `"text"` (plain text) or `"ssml"` (Speech Synthesis Markup Language text for fine-grained pronunciation, pauses, and speech dynamics).
* **`voice`**:
  * `languageCode`: BCP-47 language tag (e.g., `"vi-VN"`, `"en-US"`).
  * `name`: Specific voice model (e.g., `"vi-VN-Neural2-A"`, `"en-US-Standard-C"`).
  * `ssmlGender`: Recommended gender profile (`"MALE"`, `"FEMALE"`, `"NEUTRAL"`).
* **`audioConfig`**:
  * `audioEncoding`: Target output format: `"MP3"`, `"LINEAR16"` (WAV format), `"OGG_OPUS"`, `"MULAW"`, `"ALAW"`.
  * `speakingRate`: Speed factor from `0.25` to `4.0`.
  * `pitch`: Adjust pitch in semitones: `-20.0` (down 2 octaves) to `20.0` (up 2 octaves).
  * `volumeGainDb`: Audio amplitude adjustment in decibels (up to `16.0` dB boost or down to `-96.0` dB attenuation).

### Response Format
* **Content-Type:** `application/json`
* **Body (JSON):** The audio data is wrapped inside a base64-encoded string:
  ```json
  {
    "audioContent": "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGFtZTMuOTly..."
  }
  ```
  *(To play or save, the client must decode the base64 string back into binary bytes)*

---

## 3. ElevenLabs TTS API

ElevenLabs is known for its highly expressive voice cloning and natural voices. Its API is parameterized by the target `voice_id` directly in the URL path.

### Endpoint & Headers
* **URL:** `POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}`  
  *(For live audio streaming, append `/stream` to the path)*
* **Headers:**
  ```http
  xi-api-key: <ELEVENLABS_API_KEY>
  Content-Type: application/json
  ```

### Request Body (JSON)
```json
{
  "text": "This is the text to synthesize.",
  "model_id": "eleven_multilingual_v2",
  "voice_settings": {
    "stability": 0.5,
    "similarity_boost": 0.75,
    "style": 0.0,
    "use_speaker_boost": true
  }
}
```

### Parameters Detail
* **`voice_id` (Path Parameter):** The unique identifier of the pre-configured voice or cloned voice (e.g., `21m00Tcm4TlvDq8ikWAM`).
* **`text`:** The text content to convert.
* **`model_id`:** The model defining capabilities:
  * `eleven_multilingual_v2`: High-quality multilingual model (supports English, Vietnamese, etc.).
  * `eleven_monolingual_v1`: Standard English-only model.
  * `eleven_turbo_v2`: Lowest latency model.
* **`voice_settings`**:
  * `stability`: Float (`0.0` to `1.0`). Higher values make the voice sound more structured and consistent, but can sound monotone if too high.
  * `similarity_boost`: Float (`0.0` to `1.0`). Controls how closely the output adheres to the original voice sample.
  * `style`: Float (`0.0` to `1.0`). Exaggerates the emotion/style of the narrator.
  * `use_speaker_boost`: Boolean. Enhances the clarity and voice quality of the speaker.

### Response Format
* **Content-Type:** `audio/mpeg`
* **Body:** Raw binary stream of the audio bytes.

---

## 4. Design Recommendation for Self-Hosted TTS API

If you are building a self-hosted TTS server (using Python, FastAPI, and open-source models like **Kokoro-82M**, **XTTS-v2**, **Piper**, or **Bark**), we **strongly recommend** adopting the **OpenAI API specification**.

### Why OpenAI Compatibility?
1. **Drop-in Replacement:** You can redirect any frontend app (including BookVox) from the official OpenAI URL to your local server simply by changing the `baseURL` or endpoint path, without rewriting headers, response handlers, or client SDKs.
2. **Simplified Clients:** The client doesn't need to perform base64 decoding (as required by Google Cloud). It simply receives a binary audio stream and pipes it to the player.
3. **Robust Ecosystem:** Most tools, SDKs, and platforms already support an "OpenAI Compatible Endpoint" configuration.

### Recommended Self-Hosted API Design (FastAPI Template)

Below is a complete FastAPI implementation that provides an **OpenAI-compatible speech endpoint** using the high-performance, open-source model **Kokoro-82M** (or any python-based synthesis engine):

```python
import io
from fastapi import FastAPI, HTTPException, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from typing import Optional

app = FastAPI(title="Self-Hosted TTS API (OpenAI Compatible)")

# 1. Define the OpenAI Speech Request Schema
class SpeechRequest(BaseModel):
    model: str = Field(default="kokoro", description="Target TTS model")
    input: str = Field(..., max_length=4096, description="Text to synthesize")
    voice: str = Field(default="af_bella", description="Voice ID/name")
    response_format: Optional[str] = Field(default="mp3", description="Output format (mp3, wav)")
    speed: Optional[float] = Field(default=1.0, ge=0.25, le=4.0, description="Playback speed")

# 2. Mock model synthesis engine
# Replace this with actual library call (e.g. Kokoro, Coqui XTTS, or Piper)
def synthesize_text_to_audio(text: str, voice: str, speed: float, fmt: str) -> bytes:
    """
    Synthesize text into audio bytes.
    Example using Kokoro-82m:
        from kokoro import generate
        audio, out_sr = generate(model, text, voice=voice, lang='a', speed=speed)
        # Convert numpy array to mp3/wav bytes and return
    """
    # Placeholder: return mock audio file bytes (WAV or MP3)
    buffer = io.BytesIO()
    # Write synthesized binary audio content into buffer...
    return buffer.getvalue()

# 3. OpenAI Compatible Speech Endpoint
@app.post("/v1/audio/speech")
async def create_speech(request: SpeechRequest):
    try:
        # Validate requested output format
        fmt = request.response_format.lower()
        if fmt not in ["mp3", "wav", "ogg"]:
            raise HTTPException(status_code=400, detail=f"Unsupported format: {fmt}")
        
        # Trigger text-to-speech synthesis
        audio_bytes = synthesize_text_to_audio(
            text=request.input,
            voice=request.voice,
            speed=request.speed,
            fmt=fmt
        )
        
        media_types = {
            "mp3": "audio/mpeg",
            "wav": "audio/wav",
            "ogg": "audio/ogg"
        }
        
        # Stream the binary bytes directly back to client
        return StreamingResponse(
            io.BytesIO(audio_bytes),
            media_type=media_types.get(fmt, "audio/mpeg")
        )
        
    except Exception as e:
        # Log error in server logs
        print(f"TTS synthesis error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# 4. Voices List Endpoint
@app.get("/v1/voices")
async def get_voices():
    # Return available voices on your local system
    return {
        "voices": [
            {"id": "af_bella", "name": "Bella (Female)", "gender": "female"},
            {"id": "am_adam", "name": "Adam (Male)", "gender": "male"},
            {"id": "vi_female", "name": "Ha Noi (Vietnamese Female)", "gender": "female"}
        ]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

### Self-Hosted Integration Steps in BookVox
Once your FastAPI server is running on `http://YOUR_SERVER_IP:8000`:
1. Open BookVox's environment config (`.env` or server container configuration).
2. Set `TTS_PROVIDER=openai`.
3. Set `TTS_API_KEY=self_hosted_bypass` (any non-empty value works).
4. Modify `lib/tts/openai.ts` to swap the endpoint from `https://api.openai.com/v1/audio/speech` to `http://YOUR_SERVER_IP:8000/v1/audio/speech`. Or dynamically read it from `process.env.TTS_API_ENDPOINT` for ultimate flexibility!
