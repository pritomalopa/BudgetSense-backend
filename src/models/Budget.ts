import { Schema, model, Document, Types } from 'mongoose';
import { CATEGORIES } from './Transaction';

export interface IBudget extends Document {
  user: Types.ObjectId;
  category: (typeof CATEGORIES)[number];
  monthlyLimit: number;
  month: string; // format YYYY-MM
  createdAt: Date;
}

const budgetSchema = new Schema<IBudget>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, enum: CATEGORIES, required: true },
    monthlyLimit: { type: Number, required: true, min: 0 },
    month: { type: String, required: true },
  },
  { timestamps: true }
);

budgetSchema.index({ user: 1, category: 1, month: 1 }, { unique: true });

export default model<IBudget>('Budget', budgetSchema);
