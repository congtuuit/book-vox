import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPlaybackProgressDocument extends Document {
  userId: string;
  bookId: mongoose.Types.ObjectId;
  chapterId: mongoose.Types.ObjectId;
  positionSeconds: number;
  durationSeconds: number;
  updatedAt: Date;
}

const PlaybackProgressSchema = new Schema<IPlaybackProgressDocument>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    bookId: {
      type: Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    chapterId: {
      type: Schema.Types.ObjectId,
      ref: 'Chapter',
      required: true,
    },
    positionSeconds: {
      type: Number,
      required: true,
      default: 0,
    },
    durationSeconds: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
  }
);

PlaybackProgressSchema.index({ userId: 1, bookId: 1 }, { unique: true });
PlaybackProgressSchema.index({ userId: 1, chapterId: 1 });
PlaybackProgressSchema.index({ userId: 1, updatedAt: -1 });

export const PlaybackProgress: Model<IPlaybackProgressDocument> =
  mongoose.models.PlaybackProgress ||
  mongoose.model<IPlaybackProgressDocument>('PlaybackProgress', PlaybackProgressSchema);
