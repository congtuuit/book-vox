import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITTSConfigDocument extends Document {
  userId: string;
  provider: 'openai' | 'gemini' | 'edge';
  ttsModel: string;
  apiKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TTSConfigSchema = new Schema<ITTSConfigDocument>(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ['openai', 'gemini', 'edge'],
      required: true,
    },
    ttsModel: {
      type: String,
      required: true,
      trim: true,
    },
    apiKey: {
      type: String,
      required: false,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export const TTSConfig: Model<ITTSConfigDocument> =
  mongoose.models.TTSConfig || mongoose.model<ITTSConfigDocument>('TTSConfig', TTSConfigSchema);
