import mongoose, { Schema, Document, Model } from 'mongoose';

export const AUDIO_STATUSES = ['NONE', 'GENERATING', 'READY', 'FAILED'] as const;
export type AudioStatus = (typeof AUDIO_STATUSES)[number];

export interface IAudioData {
  status: AudioStatus;
  storageKey?: string;
  duration?: number;
  fileSize?: number;
  format?: string;
  provider?: string;
  voice?: string;
  generatedAt?: Date;
}

export interface IChapterDocument extends Document {
  bookId: mongoose.Types.ObjectId;
  chapterNumber: number;
  title: string;
  text: string;
  language: string;
  audio: IAudioData;
  createdAt: Date;
  updatedAt: Date;
}

const AudioDataSchema = new Schema<IAudioData>(
  {
    status: {
      type: String,
      enum: AUDIO_STATUSES,
      default: 'NONE',
    },
    storageKey: String,
    duration: Number,
    fileSize: Number,
    format: String,
    provider: String,
    voice: String,
    generatedAt: Date,
  },
  { _id: false }
);

const ChapterSchema = new Schema<IChapterDocument>(
  {
    bookId: {
      type: Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
      index: true,
    },
    chapterNumber: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      required: true,
    },
    language: {
      type: String,
      required: true,
      default: 'en',
    },
    audio: {
      type: AudioDataSchema,
      default: () => ({ status: 'NONE' }),
    },
  },
  {
    timestamps: true,
  }
);

ChapterSchema.index({ bookId: 1, chapterNumber: 1 }, { unique: true });
ChapterSchema.index({ bookId: 1, createdAt: -1 });

export const Chapter: Model<IChapterDocument> =
  mongoose.models.Chapter || mongoose.model<IChapterDocument>('Chapter', ChapterSchema);
