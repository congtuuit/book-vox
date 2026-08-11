# BookVox — Personal Audiobook Library

> Scan a physical book → OCR → Review text → Generate audiobook → Listen and read along on mobile.

BookVox is a mobile-first web application for personal audiobook creation and management.
It lets you capture or upload images of book pages, run OCR, review and edit text,
organize pages into chapters, convert text into audio via TTS, and listen through a
modern audio player with playback position memory.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Database | MongoDB Atlas + Mongoose |
| Object Storage | Cloudflare R2 |
| OCR | OCR.space API (provider abstraction) |
| TTS | Provider abstraction (OpenAI, ElevenLabs, etc.) |
| Validation | Zod |
| Hosting | Vercel |

## Architecture

```
Text is the source of truth.
Image → OCR → Text → TTS → Audio
Audio is a generated artifact derived from text.
```

All external services are accessed through provider interfaces:
- `OCRProvider` — OCR abstraction
- `TTSProvider` — TTS abstraction
- `StorageProvider` — Object storage abstraction

## Getting Started

### Prerequisites

- Node.js 18+
- MongoDB Atlas account
- Cloudflare R2 bucket
- OCR.space API key

### Setup

```bash
# Clone the repository
git clone <repo-url>
cd bookvox

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local
# Fill in your values in .env.local

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) on your mobile device or browser.

### Environment Variables

See `.env.example` for all required variables:

- `MONGODB_URI` — MongoDB Atlas connection string
- `R2_*` — Cloudflare R2 credentials
- `OCR_SPACE_API_KEY` — OCR.space API key
- `TTS_PROVIDER` / `TTS_API_KEY` — TTS configuration
- `NEXT_PUBLIC_APP_URL` — Public app URL

### MongoDB Setup

1. Create a [MongoDB Atlas](https://www.mongodb.com/atlas) cluster
2. Create a database named `bookvox`
3. Set `MONGODB_URI` in `.env.local`

### Cloudflare R2 Setup

1. Create an [R2 bucket](https://developers.cloudflare.com/r2/)
2. Generate API tokens with read/write access
3. Set `R2_*` variables in `.env.local`

### OCR.space Setup

1. Get a free API key from [OCR.space](https://ocr.space/ocrapi)
2. Set `OCR_SPACE_API_KEY` in `.env.local`

## Scripts

```bash
npm run dev          # Start development server
npm run build        # Production build
npm run start        # Start production server
npm run lint         # Run ESLint
npm run test         # Run tests
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage
npm run type-check   # TypeScript type checking
```

## Project Structure

```
app/              — Next.js App Router pages & API routes
components/       — React components (layout, navigation, books, player, etc.)
  ui/             — shadcn/ui components
lib/              — Business logic & provider implementations
  db/             — Mongoose connection & models
  ocr/            — OCR provider abstraction
  tts/            — TTS provider abstraction
  storage/        — Storage provider (R2)
  books/          — Book service
  chapters/       — Chapter service
  playback/       — Playback service
  validation/     — Zod schemas
hooks/            — React hooks (audio player, playback, mobile)
types/            — TypeScript type definitions
tests/            — Unit, integration & E2E tests
```

## Future Architecture

The application is designed to support:
- Authentication (Auth.js)
- Multi-user SaaS with subscription plans
- Usage limits and TTS quotas
- PaddleOCR local worker
- Read-along text synchronization
- Offline audiobook support

## License

Private project.
