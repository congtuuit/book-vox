import mongoose, { Schema, Document, Model } from 'mongoose';

export const BOOK_STATUSES = ['DRAFT', 'PROCESSING', 'READY', 'ARCHIVED'] as const;
export type BookStatus = (typeof BOOK_STATUSES)[number];

export const SUPPORTED_LANGUAGES = ['en', 'vi'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export interface IBookDocument extends Document {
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

const BookSchema = new Schema<IBookDocument>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    language: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'en',
    },
    coverStorageKey: {
      type: String,
    },
    status: {
      type: String,
      enum: BOOK_STATUSES,
      default: 'DRAFT',
    },
    totalPages: {
      type: Number,
      default: 0,
    },
    totalChapters: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

BookSchema.index({ userId: 1, createdAt: -1 });
BookSchema.index({ userId: 1, title: 'text' }, { language_override: 'none' });

export const Book: Model<IBookDocument> =
  mongoose.models.Book || mongoose.model<IBookDocument>('Book', BookSchema);
