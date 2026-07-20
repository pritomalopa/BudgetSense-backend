import { Schema, model, Document, Types } from 'mongoose';

export interface IAllocationItem {
  category: string;
  percentage: number;
}

export interface ITemplate extends Document {
  title: string;
  shortDescription: string;
  fullDescription: string;
  category: 'Student' | 'Freelancer' | 'Family' | 'Young Professional' | 'Retirement' | 'Other';
  incomeRange: 'Under 20k' | '20k-50k' | '50k-100k' | '100k+';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  image: string;
  allocation: IAllocationItem[];
  createdBy: Types.ObjectId;
  avgRating: number;
  reviewCount: number;
  createdAt: Date;
}

const templateSchema = new Schema<ITemplate>(
  {
    title: { type: String, required: true, trim: true },
    shortDescription: { type: String, required: true, trim: true, maxlength: 160 },
    fullDescription: { type: String, required: true },
    category: {
      type: String,
      enum: ['Student', 'Freelancer', 'Family', 'Young Professional', 'Retirement', 'Other'],
      required: true,
    },
    incomeRange: {
      type: String,
      enum: ['Under 20k', '20k-50k', '50k-100k', '100k+'],
      required: true,
    },
    difficulty: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
    image: { type: String, required: true },
    allocation: [
      {
        category: { type: String, required: true },
        percentage: { type: Number, required: true, min: 0, max: 100 },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    avgRating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

templateSchema.index({ title: 'text', shortDescription: 'text' });

export default model<ITemplate>('Template', templateSchema);
