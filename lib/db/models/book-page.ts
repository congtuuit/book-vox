import mongoose, { Schema, Document, Model } from 'mongoose';

export const OCR_STATUSES = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REVIEW_REQUIRED'] as const;
export type OCRStatus = (typeof OCR_STATUSES)[number];

export interface IOCRData {
  status: OCRStatus;
  provider?: string;
  rawText?: string;
  confidence?: number;
  processedAt?: Date;
  error?: string;
}

export interface IBookPageDocument extends Document {
  bookId: mongoose.Types.ObjectId;
  pageNumber: number;
  imageStorageKey: string;
  ocr: IOCRData;
  normalizedText?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OCRDataSchema = new Schema<IOCRData>(
  {
    status: {
      type: String,
      enum: OCR_STATUSES,
      default: 'PENDING',
    },
    provider: String,
    rawText: String,
    confidence: Number,
    processedAt: Date,
    error: String,
  },
  { _id: false }
);

const BookPageSchema = new Schema<IBookPageDocument>(
  {
    bookId: {
      type: Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
      index: true,
    },
    pageNumber: {
      type: Number,
      required: true,
    },
    imageStorageKey: {
      type: String,
      required: true,
    },
    ocr: {
      type: OCRDataSchema,
      default: () => ({ status: 'PENDING' }),
    },
    normalizedText: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

BookPageSchema.index({ bookId: 1, pageNumber: 1 }, { unique: true });

export const BookPage: Model<IBookPageDocument> =
  mongoose.models.BookPage || mongoose.model<IBookPageDocument>('BookPage', BookPageSchema);
