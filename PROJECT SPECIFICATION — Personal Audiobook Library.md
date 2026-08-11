# PROJECT SPECIFICATION — Personal Audiobook Library

## 1. Project Overview

Build a mobile-first web application for personal audiobook creation and management.

The application allows a user to:

1. Capture or upload images of book pages.
2. Run OCR on the images.
3. Extract English or Vietnamese text.
4. Review and edit OCR text.
5. Organize pages into books and chapters.
6. Convert chapter text into audio using a TTS provider.
7. Store generated audio files.
8. Listen to audiobooks through a mobile-first audio player.
9. Remember playback position.
10. Manage personal audiobook libraries.

The initial version is designed for a single/personal user.

However, the architecture MUST be designed so that authentication, subscriptions, usage limits, and commercial plans can be added later without major architectural changes.

---

# 2. Product Vision

The long-term product should become:

> Scan a physical book → OCR → Review text → Generate audiobook → Listen and read along on mobile.

The application should eventually support:

```text
Book Image
    ↓
OCR
    ↓
Editable Text
    ↓
Chapter
    ↓
TTS
    ↓
Audio
    ↓
Audiobook Player
    ↓
Text ↔ Audio Synchronization
```

Do NOT optimize only for storing MP3 files.

The source of truth MUST be the book text.

Audio is a generated artifact derived from text.

This allows the system to regenerate audio with another voice/provider later without running OCR again.

---

# 3. Target Users

### MVP

Personal user.

Expected usage:

- approximately 3–10 scanned pages per day
- English books
- Vietnamese books
- primarily mobile usage
- occasional desktop usage

### Future

Multi-user SaaS:

- user accounts
- subscription plans
- usage limits
- cloud storage limits
- TTS quotas
- premium voices
- commercial payment

---

# 4. Technology Stack

## Frontend

- Next.js
- TypeScript
- App Router
- Tailwind CSS
- shadcn/ui
- Responsive design
- PWA support
- Mobile-first architecture

## Backend

Use Next.js Route Handlers/API routes for MVP.

Do NOT create a separate backend service unless technically necessary.

Structure business logic independently from HTTP handlers so it can later be extracted into a NestJS service if needed.

## Database

MongoDB Atlas.

ODM:

- Mongoose

## Object Storage

Cloudflare R2.

Store:

- book covers
- scanned page images
- generated audio

Do NOT store binary images/audio in MongoDB.

## OCR

Primary provider:

OCR.space API.

Architecture MUST use an OCR provider abstraction.

Future provider:

PaddleOCR local worker.

## TTS

Use a provider abstraction.

Do NOT hard-code a single TTS provider throughout the application.

Possible future providers:

- OpenAI
- ElevenLabs
- Google
- Azure
- local TTS

## Audio

Use FFmpeg only when necessary for:

- format conversion
- normalization
- metadata
- concatenation

Do not introduce a permanent FFmpeg server for MVP.

## Hosting

Vercel.

## Authentication

Authentication is NOT required for the first functional MVP.

However, every domain model MUST include ownership fields in a way that allows userId to be introduced/enforced later.

If authentication is implemented during MVP, use Auth.js.

---

# 5. Architecture Principles

## Principle 1 — Text is the source of truth

```text
Image
 ↓
OCR
 ↓
Text
 ↓
TTS
 ↓
Audio
```

Never make audio the primary source.

## Principle 2 — Provider abstraction

External services MUST be accessed through interfaces.

Example:

```typescript
interface OCRProvider {
  recognize(input: OCRInput): Promise<OCRResult>;
}
```

```typescript
interface TTSProvider {
  synthesize(input: TTSInput): Promise<TTSResult>;
}
```

```typescript
interface StorageProvider {
  upload(input: StorageUploadInput): Promise<StorageObject>;
  delete(key: string): Promise<void>;
  getSignedUrl(key: string): Promise<string>;
}
```

Do not directly call OCR.space, R2, or TTS APIs from UI components.

---

# 6. High-Level Architecture

```text
                         MOBILE / DESKTOP
                                |
                                v
                     +----------------------+
                     |      Next.js         |
                     |      App Router      |
                     +----------+-----------+
                                |
                    +-----------+-----------+
                    |                       |
                    v                       v
              Application Layer       Route Handlers
                    |
          +---------+---------+
          |         |         |
          v         v         v
       MongoDB     OCR       TTS
       Mongoose   Provider  Provider
          |         |         |
          |         v         v
          |     OCR.space   TTS API
          |
          v
       Metadata

              +----------------+
              | Cloudflare R2  |
              +----------------+
                 |          |
                 v          v
              Images      Audio
```

---

# 7. Repository Structure

Create the following structure:

```text
/
├── app/
│   ├── page.tsx
│   ├── library/
│   │   └── page.tsx
│   ├── books/
│   │   ├── page.tsx
│   │   └── [bookId]/
│   │       ├── page.tsx
│   │       ├── edit/
│   │       │   └── page.tsx
│   │       └── chapters/
│   ├── scan/
│   │   └── page.tsx
│   ├── player/
│   │   └── page.tsx
│   ├── settings/
│   │   └── page.tsx
│   └── api/
│       ├── books/
│       ├── pages/
│       ├── chapters/
│       ├── ocr/
│       ├── audio/
│       ├── playback/
│       └── storage/
│
├── components/
│   ├── layout/
│   ├── navigation/
│   ├── books/
│   ├── scanner/
│   ├── ocr/
│   ├── player/
│   ├── chapters/
│   └── ui/
│
├── lib/
│   ├── db/
│   │   ├── mongoose.ts
│   │   └── models/
│   ├── ocr/
│   │   ├── types.ts
│   │   ├── provider.ts
│   │   └── ocr-space.ts
│   ├── tts/
│   │   ├── types.ts
│   │   ├── provider.ts
│   │   └── default-provider.ts
│   ├── storage/
│   │   ├── types.ts
│   │   ├── provider.ts
│   │   └── r2.ts
│   ├── audio/
│   ├── books/
│   ├── chapters/
│   ├── playback/
│   ├── validation/
│   └── utils/
│
├── hooks/
│   ├── use-audio-player.ts
│   ├── use-playback-progress.ts
│   └── use-mobile.ts
│
├── types/
│
├── public/
│
├── prisma/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── scripts/
│
├── .env.example
├── README.md
├── PROJECT_SPEC.md
├── package.json
└── tsconfig.json
```

Remove unnecessary directories if not required.

Do NOT install libraries without a concrete reason.

---

# 8. Domain Models

## 8.1 User

Prepare the model for future authentication.

Fields:

```text
_id
email
name
avatar
createdAt
updatedAt
```

---

# 8.2 Book

Fields:

```text
_id
userId
title
author
description
language
coverStorageKey
status
totalPages
totalChapters
createdAt
updatedAt
```

Status:

```text
DRAFT
PROCESSING
READY
ARCHIVED
```

Language:

```text
vi
en
```

Allow future languages.

---

# 8.3 BookPage

Fields:

```text
_id
bookId
pageNumber
imageStorageKey

ocr:
  status
  provider
  rawText
  confidence
  processedAt
  error

normalizedText

createdAt
updatedAt
```

OCR status:

```text
PENDING
PROCESSING
COMPLETED
FAILED
REVIEW_REQUIRED
```

The original scanned image MUST remain available.

---

# 8.4 Chapter

Fields:

```text
_id
bookId
chapterNumber
title
text
language

audio:
  status
  storageKey
  duration
  fileSize
  format
  provider
  voice
  generatedAt

createdAt
updatedAt
```

Audio status:

```text
NONE
GENERATING
READY
FAILED
```

---

# 8.5 PlaybackProgress

Fields:

```text
_id
userId
bookId
chapterId
positionSeconds
durationSeconds
updatedAt
```

The player MUST automatically resume from the saved position.

---

# 8.6 Subscription

Create the model but do not implement payment.

Fields:

```text
_id
userId
planId
status
startedAt
expiresAt
createdAt
updatedAt
```

Future plans:

```text
FREE
PRO
PREMIUM
```

---

# 9. Storage Architecture

Cloudflare R2 MUST store binary assets.

Suggested keys:

```text
covers/{bookId}/cover.webp

books/{bookId}/pages/{pageNumber}.webp

books/{bookId}/audio/{chapterId}.mp3
```

Do not expose permanent public object URLs.

Use signed URLs where appropriate.

Create:

```typescript
StorageProvider
```

with R2 implementation.

---

# 10. Image Upload

The scanner/upload flow must support:

- mobile camera
- gallery
- multiple image selection
- JPEG
- PNG
- WebP

The UI should allow:

```text
Take Photo
Upload Photos
```

The user should be able to preview pages before processing.

Page order MUST be editable.

---

# 11. Image Optimization

Before OCR:

1. validate image
2. resize if excessively large
3. convert to appropriate format if necessary
4. upload optimized original to R2
5. send OCR-compatible image to OCR provider

Do not destroy the original user image.

---

# 12. OCR Pipeline

Pipeline:

```text
Image
 ↓
Upload
 ↓
OCR Provider
 ↓
Raw OCR
 ↓
Normalize text
 ↓
Save OCR result
 ↓
User review
```

Never automatically overwrite user-edited text.

Separate:

```text
rawText
normalizedText
```

If the user manually edits text, preserve the edited version.

---

# 13. OCR Provider

Create:

```typescript
interface OCRProvider {
  recognize(input: {
    imageUrl?: string;
    imageBuffer?: Buffer;
    language: string;
  }): Promise<OCRResult>;
}
```

OCR.space implementation:

```text
lib/ocr/ocr-space.ts
```

Environment variables:

```env
OCR_SPACE_API_KEY=
OCR_SPACE_ENDPOINT=
```

Do not hard-code API keys.

---

# 14. OCR Language

The application MUST support:

```text
Vietnamese
English
```

User can select:

```text
Language:
Vietnamese
English
Auto Detect
```

Default:

```text
Auto Detect
```

If the OCR provider does not support automatic language detection reliably, use the selected language.

---

# 15. OCR Editor

After OCR, display:

```text
Original Page Image
        |
        | OCR text
        v
+-------------------------+
| Editable text area      |
|                         |
| The extracted text...   |
|                         |
+-------------------------+

[Save]
[Run OCR Again]
```

The user MUST be able to correct:

- spelling
- punctuation
- paragraph breaks
- OCR errors
- headers
- page numbers

---

# 16. Chapter Management

User must be able to:

- create chapter
- rename chapter
- reorder chapters
- move text between chapters
- merge pages into chapter
- edit chapter text
- delete chapter

Initial MVP does not need automatic AI chapter detection.

Manual chapter creation is acceptable.

---

# 17. TTS Architecture

Create:

```typescript
interface TTSProvider {
  synthesize(input: {
    text: string;
    language: string;
    voice: string;
    speed?: number;
  }): Promise<TTSResult>;
}
```

The UI should not know which provider is being used.

TTS configuration:

```text
language
voice
speed
format
```

---

# 18. Audio Generation

Flow:

```text
Chapter Text
    ↓
TTS Provider
    ↓
Audio Buffer/File
    ↓
Optional FFmpeg processing
    ↓
Upload to R2
    ↓
Save metadata in MongoDB
```

Generated audio should be stored in R2.

MongoDB stores only metadata.

---

# 19. Audio Player

The player is one of the most important components.

The UX should be inspired by YouTube Music and modern audiobook applications.

Requirements:

- play
- pause
- seek
- previous chapter
- next chapter
- skip backward 15 seconds
- skip forward 30 seconds
- playback speed
- volume
- progress bar
- remaining time
- chapter information
- book cover
- background playback where browser/PWA allows it
- Media Session API
- resume playback

---

# 20. Mini Player

When audio is playing, display a persistent mini player above bottom navigation.

Example:

```text
+-----------------------------------+
| Cover | Book title       | ▶/❚❚ |
|       | Chapter title             |
|       | ━━━━━━━○────────          |
+-----------------------------------+
```

Clicking the mini player opens the full player.

---

# 21. Full Player

Mobile-first design:

```text
+---------------------------+
|            ↓              |
|                           |
|       BOOK COVER          |
|                           |
|       Book Title          |
|       Chapter 03          |
|                           |
| ━━━━━━━━━○──────────────  |
| 12:31              32:10 |
|                           |
|       ↶  ▶  ↷            |
|                           |
| 0.75x 1x 1.25x 1.5x 2x   |
|                           |
| Chapters   Text   More    |
+---------------------------+
```

Do not create desktop-first UI and shrink it down.

Build mobile layout first.

---

# 22. Bottom Navigation

Use four primary destinations:

```text
Home
Library
Create
Profile
```

Create should be visually prominent.

---

# 23. Home Screen

Home should prioritize:

```text
Continue Listening
Recently Added
Recently Played
My Books
```

Example:

```text
Home

Good evening

Continue Listening

[Book card]
Atomic Habits
Chapter 4
━━━━━━○────

Recently Added

[Book] [Book] [Book]

Your Library
```

---

# 24. Library Screen

Features:

- grid/list switch
- search
- sort
- filter
- recently added
- recently played
- alphabetical

Mobile grid:

```text
[Book] [Book]
[Book] [Book]
[Book] [Book]
```

---

# 25. Book Detail

Display:

```text
Cover
Title
Author
Language

Continue Listening

Chapters

Chapter 1
Chapter 2
Chapter 3
...
```

Actions:

```text
Play
Edit
Scan Pages
Generate Audio
```

---

# 26. Scan Screen

Mobile-first scanner workflow:

```text
Scan Book

[ Camera ]

or

[ Upload Photos ]

Selected pages:

01
02
03
04

[Process OCR]
```

After scanning:

```text
OCR Progress

Page 1  ✓
Page 2  ✓
Page 3  Processing
Page 4  Waiting
```

---

# 27. Playback Persistence

Every meaningful playback change should eventually update progress.

Do NOT write to database on every `timeupdate` event.

Throttle/debounce updates.

Suggested behavior:

- update local state continuously
- persist every 5–10 seconds
- persist when pause
- persist when chapter changes
- persist before leaving page if possible

---

# 28. Future Read-Along Architecture

Do not implement fully in MVP.

However, data structures should allow:

```text
Audio
 ↓
segments
 ↓
startTime
endTime
text
```

Future feature:

```text
Audio playing
      ↓
Current sentence highlighted
      ↓
Current paragraph highlighted
```

Do not tightly couple the player implementation to this feature yet.

---

# 29. Authentication

MVP may operate in personal mode.

However, all service methods should accept an ownership context:

```typescript
userId
```

Do not write global queries such as:

```typescript
Book.find()
```

Prefer:

```typescript
Book.find({ userId })
```

When personal mode is used, define a development/demo user.

This prevents major refactoring when authentication is added.

---

# 30. Authorization

All future user-owned resources MUST be scoped by userId.

Examples:

```text
Book
BookPage
Chapter
Audio
PlaybackProgress
Subscription
```

A user must never be able to access another user's resource by changing an ID.

---

# 31. Future SaaS Entitlement System

Do not implement payment now.

But create a future abstraction:

```typescript
interface EntitlementService {
  canCreateBook(userId: string): Promise<boolean>;
  canRunOCR(userId: string): Promise<boolean>;
  canGenerateAudio(userId: string): Promise<boolean>;
  getStorageLimit(userId: string): Promise<number>;
}
```

Do not hard-code:

```typescript
if (books.length > 5)
```

Use configurable limits later.

---

# 32. Error Handling

Every external provider call MUST have:

- timeout
- error handling
- user-friendly error message
- logging
- retry only when safe

Example OCR error:

```text
OCR failed.

Please try again or check the image quality.
```

Do not expose provider API errors directly to users.

---

# 33. Validation

Use Zod.

Validate:

- API input
- book metadata
- page uploads
- chapter data
- TTS configuration
- playback data

Never trust client-side validation alone.

---

# 34. Security

Requirements:

- never expose API keys to client
- validate uploaded file type
- validate file size
- sanitize metadata
- validate object storage keys
- authorize every resource access
- avoid arbitrary URL fetching
- protect API endpoints
- do not store secrets in source control

---

# 35. Environment Variables

Create `.env.example`:

```env
MONGODB_URI=

R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_URL=

OCR_SPACE_API_KEY=
OCR_SPACE_ENDPOINT=

TTS_PROVIDER=
TTS_API_KEY=

NEXT_PUBLIC_APP_URL=
```

Never commit `.env`.

---

# 36. Performance Requirements

Initial target:

- Home page interactive quickly on mobile
- Library should remain usable with hundreds of books
- Lazy load book covers
- Lazy load audio metadata
- Do not load all chapters when opening library
- Use pagination where necessary
- Use image optimization
- Do not preload large audio files unnecessarily

---

# 37. PWA

Implement:

- installable PWA
- app icon
- manifest
- mobile viewport
- offline shell where practical
- service worker only where useful

Do NOT attempt full offline audiobook support in MVP.

---

# 38. Responsive Breakpoints

Design mobile first.

Primary target:

```text
360px
390px
414px
```

Then support:

```text
768px
1024px
1440px
```

Desktop should be an enhancement, not the primary design target.

---

# 39. UI Design Principles

Visual inspiration:

- YouTube Music
- modern audiobook apps
- Spotify-like media controls

Do NOT copy copyrighted UI exactly.

Use:

- large touch targets
- bottom navigation
- persistent mini player
- rounded cards
- clean typography
- dark mode
- light mode
- strong cover artwork
- minimal navigation depth

Touch target:

minimum approximately 44px.

---

# 40. Dark Mode

Support:

```text
Light
Dark
System
```

Default:

```text
System
```

Player should look especially good in dark mode.

---

# 41. Accessibility

Implement:

- semantic HTML
- keyboard support
- aria labels
- sufficient contrast
- visible focus state
- accessible player controls
- screen-reader friendly buttons

---

# 42. Testing

The agent MUST create tests.

## Unit tests

Test:

- OCR provider
- TTS provider
- storage provider
- book service
- chapter service
- playback service
- validation

## Integration tests

Test:

```text
Create Book
Upload Page
Run OCR
Edit OCR
Create Chapter
Generate Audio
Save Playback
```

## E2E

At minimum:

```text
Create book
→ upload image
→ OCR
→ edit text
→ create chapter
→ generate audio
→ play audio
→ reload page
→ resume playback
```

---

# 43. Mock Providers

Tests MUST NOT depend on real OCR/TTS APIs.

Create:

```text
MockOCRProvider
MockTTSProvider
MockStorageProvider
```

Production uses:

```text
OCRSpaceProvider
TTSProvider
R2StorageProvider
```

---

# 44. Logging

Create structured logging abstraction.

Log:

- OCR start/end/failure
- TTS start/end/failure
- storage upload failure
- database errors
- unexpected exceptions

Never log:

- API keys
- passwords
- authentication tokens
- sensitive user data

---

# 45. README

README must contain:

1. Project overview
2. Architecture
3. Tech stack
4. Local development
5. Environment variables
6. MongoDB setup
7. R2 setup
8. OCR.space setup
9. TTS configuration
10. Testing
11. Vercel deployment
12. Future architecture

---

# 46. Development Phases

The coding agent MUST work through the following phases.

## Phase 0 — Project Foundation

Implement:

- Next.js
- TypeScript
- Tailwind
- shadcn/ui
- ESLint
- Prettier
- Mongoose
- environment configuration
- base architecture
- README

Acceptance:

```text
npm install
npm run dev
npm run lint
npm run build
```

must work.

---

# Phase 1 — Database

Implement:

- MongoDB connection
- models
- indexes
- seed/demo user
- repository/service layer

Acceptance:

- database connects
- CRUD tests pass

---

# Phase 2 — Storage

Implement:

- R2 provider
- upload
- delete
- signed URL
- image upload

Acceptance:

```text
Upload image
→ R2
→ save key
→ retrieve image
```

---

# Phase 3 — Book Library

Implement:

- Home
- Library
- Create Book
- Edit Book
- Book detail
- Delete Book
- Search
- sorting

Acceptance:

User can create and manage books from mobile.

---

# Phase 4 — Scanner

Implement:

- camera capture
- gallery upload
- multi-page upload
- page preview
- reorder pages
- delete page
- upload to R2

Acceptance:

User can scan/upload 3–10 pages from a phone.

---

# Phase 5 — OCR

Implement:

- OCR provider abstraction
- OCR.space provider
- language selection
- OCR processing
- OCR status
- error handling
- OCR editor
- manual correction

Acceptance:

English and Vietnamese book pages can be processed.

---

# Phase 6 — Chapters

Implement:

- create chapter
- edit chapter
- reorder
- assign page text
- merge page text
- chapter editor

Acceptance:

User can turn scanned pages into organized chapters.

---

# Phase 7 — TTS

Implement:

- TTS provider abstraction
- provider configuration
- voice selection
- language
- speed
- audio generation
- audio metadata
- R2 upload

Acceptance:

Chapter text can become playable audio.

---

# Phase 8 — Audio Player

Implement:

- mini player
- full player
- play/pause
- seek
- skip 15 seconds
- skip 30 seconds
- previous/next chapter
- speed control
- Media Session API
- playback progress

Acceptance:

User can listen to an audiobook and resume after leaving/reopening the application.

---

# Phase 9 — Mobile UX Polish

Optimize:

- navigation
- animations
- loading states
- empty states
- skeletons
- player
- scan flow
- responsive layout
- dark mode

Acceptance:

Application feels like a mobile media application, not a desktop admin dashboard.

---

# Phase 10 — PWA

Implement:

- manifest
- icons
- install support
- app metadata
- service worker where appropriate

Acceptance:

Application can be installed on mobile.

---

# Phase 11 — Security Review

Verify:

- resource ownership
- API authorization
- upload validation
- environment secrets
- R2 access
- API error leakage
- XSS
- injection risks

---

# Phase 12 — Testing

Complete:

- unit tests
- integration tests
- E2E tests
- production build

Fix all failures.

---

# Phase 13 — Vercel Deployment

Deploy:

```text
Next.js → Vercel
MongoDB → MongoDB Atlas
Files → Cloudflare R2
OCR → OCR.space
```

Configure production environment variables.

Verify:

- mobile
- desktop
- upload
- OCR
- audio
- playback
- persistence

---

# 47. Definition of Done

The project is NOT complete when the code compiles.

The project is complete only when all of the following work:

### Book

- [ ] create book
- [ ] edit book
- [ ] delete book
- [ ] cover
- [ ] search
- [ ] library

### Scan

- [ ] camera
- [ ] gallery
- [ ] multi-page
- [ ] reorder
- [ ] delete
- [ ] upload

### OCR

- [ ] Vietnamese
- [ ] English
- [ ] OCR status
- [ ] OCR error handling
- [ ] OCR editing
- [ ] retry

### Chapter

- [ ] create
- [ ] edit
- [ ] reorder
- [ ] delete

### TTS

- [ ] generate
- [ ] retry
- [ ] voice
- [ ] speed
- [ ] audio metadata

### Player

- [ ] play
- [ ] pause
- [ ] seek
- [ ] skip
- [ ] next
- [ ] previous
- [ ] speed
- [ ] progress
- [ ] resume
- [ ] mini player
- [ ] full player

### Storage

- [ ] R2 upload
- [ ] signed URL
- [ ] delete
- [ ] error handling

### UX

- [ ] mobile-first
- [ ] dark mode
- [ ] light mode
- [ ] loading states
- [ ] empty states
- [ ] error states
- [ ] responsive desktop

### Quality

- [ ] lint passes
- [ ] tests pass
- [ ] build passes
- [ ] no TypeScript errors
- [ ] no console errors
- [ ] README complete

### Deployment

- [ ] Vercel deployment
- [ ] MongoDB Atlas connected
- [ ] R2 connected
- [ ] OCR API connected
- [ ] production smoke test

---

# 48. Agent Execution Rules

The coding agent MUST follow these rules.

## Rule 1

Read `PROJECT_SPEC.md` before making changes.

## Rule 2

Do not ask for confirmation for normal implementation decisions.

Make reasonable engineering decisions independently.

## Rule 3

Do not stop after implementing one phase.

Continue until the Definition of Done is satisfied.

## Rule 4

After every phase:

```text
lint
test
build
```

Fix failures before continuing.

## Rule 5

Do not add unnecessary dependencies.

Before adding a package, determine whether the functionality can reasonably be implemented using existing dependencies or native APIs.

## Rule 6

Do not rewrite working architecture without a concrete reason.

## Rule 7

Do not implement future SaaS payment functionality during MVP.

Only create the required abstractions/models.

## Rule 8

Do not introduce:

- Redis
- BullMQ
- Docker
- Kubernetes
- separate backend
- microservices

unless a real requirement appears.

## Rule 9

Do not expose API keys to browser/client code.

## Rule 10

Do not use real external API calls in automated tests.

Use mock providers.

## Rule 11

When encountering an error:

1. diagnose root cause
2. fix it
3. run relevant tests
4. run build
5. continue

Do not simply document unresolved errors.

## Rule 12

Keep README updated when architecture or setup changes.

---

# 49. Final Agent Verification

Before declaring the project complete, perform the following manual flow:

```text
1. Open application on mobile viewport.

2. Create a book.

3. Capture/upload 3 English pages.

4. Confirm images are stored in R2.

5. Run OCR.

6. Verify extracted English text.

7. Edit OCR text.

8. Create a chapter.

9. Generate audio.

10. Confirm audio is stored in R2.

11. Play audio.

12. Pause at approximately 30 seconds.

13. Leave the page.

14. Reopen the book.

15. Resume playback.

16. Verify playback resumes near the previous position.

17. Repeat OCR flow with Vietnamese content.

18. Verify Vietnamese OCR.

19. Test dark mode.

20. Test desktop layout.

21. Run all automated tests.

22. Run production build.

23. Deploy to Vercel.

24. Perform production smoke test.

Only after all steps succeed may the agent report:

"PROJECT COMPLETE".
```

---

# 50. Future Roadmap — Do Not Implement Yet

The architecture should allow:

```text
Authentication
       ↓
Multi-user
       ↓
Subscription
       ↓
Usage metering
       ↓
Payment
       ↓
Premium TTS
       ↓
PaddleOCR Worker
       ↓
Read Along
       ↓
Word timestamps
       ↓
Offline audiobook
       ↓
Mobile native app
```

Potential future architecture:

```text
Next.js
    |
API
    |
MongoDB
    |
Redis
    |
Workers
 ├── OCR
 ├── TTS
 ├── FFmpeg
 └── Alignment
    |
R2
```

Do not implement these until required.

---

# FINAL PRODUCT GOAL

The MVP should feel like:

> **YouTube Music for your own books, with a built-in scanner and audiobook generator.**

Primary user journey:

```text
Open app
   ↓
Tap "+"
   ↓
Scan book pages
   ↓
OCR
   ↓
Review text
   ↓
Create chapter
   ↓
Generate audiobook
   ↓
Play
   ↓
Close app
   ↓
Open later
   ↓
Continue listening
```

This user journey has priority over secondary features.

If there is a conflict between adding a new feature and making this flow excellent, prioritize this flow.