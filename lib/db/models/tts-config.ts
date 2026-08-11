import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITTSConfigDocument extends Document {
  userId: mongoose.Types.ObjectId;
  provider: 'openai' | 'gemini';
  ttsModel: string;
  apiKey: string;
  createdAt: Date;
  updatedAt: Date;
}

const TTSConfigSchema = new Schema<ITTSConfigDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ['openai', 'gemini'],
      required: true,
    },
    ttsModel: {
      type: String,
      required: true,
      trim: true,
    },
    apiKey: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export const TTSConfig: Model<ITTSConfigDocument> =
  mongoose.models.TTSConfig || mongoose.model<ITTSConfigDocument>('TTSConfig', TTSConfigSchema);
