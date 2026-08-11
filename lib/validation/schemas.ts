import { z } from 'zod/v4';

// === Book Schemas ===

export const createBookSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  author: z.string().max(200).optional(),
  description: z.string().max(2000).optional(),
  language: z.enum(['en', 'vi']).default('en'),
});

export const updateBookSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  author: z.string().max(200).optional(),
  description: z.string().max(2000).optional(),
  language: z.enum(['en', 'vi']).optional(),
  status: z.enum(['DRAFT', 'PROCESSING', 'READY', 'ARCHIVED']).optional(),
});

// === Chapter Schemas ===

export const createChapterSchema = z.object({
  bookId: z.string().min(1, 'Book ID is required'),
  title: z.string().min(1, 'Title is required').max(200),
  text: z.string().min(1, 'Text is required'),
  chapterNumber: z.number().int().positive().optional(),
  language: z.enum(['en', 'vi']).default('en'),
});

export const updateChapterSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  text: z.string().min(1).optional(),
  chapterNumber: z.number().int().positive().optional(),
  language: z.enum(['en', 'vi']).optional(),
});

// === OCR Schemas ===

export const ocrRequestSchema = z.object({
  pageId: z.string().min(1, 'Page ID is required'),
  language: z.enum(['en', 'vi', 'auto']).default('auto'),
});

export const updateOCRTextSchema = z.object({
  normalizedText: z.string().min(1, 'Text is required'),
});

// === TTS Schemas ===

export const generateAudioSchema = z.object({
  chapterId: z.string().min(1, 'Chapter ID is required'),
  voice: z.string().default('default'),
  speed: z.number().min(0.5).max(3.0).default(1.0),
  language: z.enum(['en', 'vi']).default('en'),
});

// === Playback Schemas ===

export const updatePlaybackSchema = z.object({
  bookId: z.string().min(1),
  chapterId: z.string().min(1),
  positionSeconds: z.number().min(0),
  durationSeconds: z.number().min(0),
});

// === Page Upload Schema ===

export const pageUploadSchema = z.object({
  bookId: z.string().min(1, 'Book ID is required'),
  pageNumber: z.number().int().positive(),
});

// === Pagination Schema ===

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
});

// === Search Schema ===

export const searchSchema = z.object({
  q: z.string().min(1).max(200),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// === Type Exports ===

export type CreateBookInput = z.infer<typeof createBookSchema>;
export type UpdateBookInput = z.infer<typeof updateBookSchema>;
export type CreateChapterInput = z.infer<typeof createChapterSchema>;
export type UpdateChapterInput = z.infer<typeof updateChapterSchema>;
export type OCRRequestInput = z.infer<typeof ocrRequestSchema>;
export type UpdateOCRTextInput = z.infer<typeof updateOCRTextSchema>;
export type GenerateAudioInput = z.infer<typeof generateAudioSchema>;
export type UpdatePlaybackInput = z.infer<typeof updatePlaybackSchema>;
export type PageUploadInput = z.infer<typeof pageUploadSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
export type SearchInput = z.infer<typeof searchSchema>;
