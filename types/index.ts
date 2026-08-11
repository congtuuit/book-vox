// Book statuses
export type BookStatus = 'DRAFT' | 'PROCESSING' | 'READY' | 'ARCHIVED';

// OCR statuses
export type OCRStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REVIEW_REQUIRED';

// Audio statuses
export type AudioStatus = 'NONE' | 'GENERATING' | 'READY' | 'FAILED';

// Subscription plans
export type PlanId = 'FREE' | 'PRO' | 'PREMIUM';

// Subscription status
export type SubscriptionStatus = 'ACTIVE' | 'CANCELLED' | 'EXPIRED';

// Supported languages
export type SupportedLanguage = 'en' | 'vi';

// OCR result
export interface OCRData {
  status: OCRStatus;
  provider?: string;
  rawText?: string;
  confidence?: number;
  processedAt?: Date;
  error?: string;
}

// Audio metadata
export interface AudioData {
  status: AudioStatus;
  storageKey?: string;
  duration?: number;
  fileSize?: number;
  format?: string;
  provider?: string;
  voice?: string;
  generatedAt?: Date;
}

// Book document interface
export interface IBook {
  _id: string;
  userId: string;
  title: string;
  author?: string;
  description?: string;
  language: SupportedLanguage;
  coverStorageKey?: string;
  status: BookStatus;
  totalPages: number;
  totalChapters: number;
  createdAt: Date;
  updatedAt: Date;
}

// BookPage document interface
export interface IBookPage {
  _id: string;
  bookId: string;
  pageNumber: number;
  imageStorageKey: string;
  ocr: OCRData;
  normalizedText?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Chapter document interface
export interface IChapter {
  _id: string;
  bookId: string;
  chapterNumber: number;
  title: string;
  text: string;
  language: SupportedLanguage;
  audio: AudioData;
  createdAt: Date;
  updatedAt: Date;
}

// PlaybackProgress document interface
export interface IPlaybackProgress {
  _id: string;
  userId: string;
  bookId: string;
  chapterId: string;
  positionSeconds: number;
  durationSeconds: number;
  updatedAt: Date;
}

// User document interface
export interface IUser {
  _id: string;
  email: string;
  name: string;
  avatar?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Subscription document interface
export interface ISubscription {
  _id: string;
  userId: string;
  planId: PlanId;
  status: SubscriptionStatus;
  startedAt: Date;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// API response types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Pagination
export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
