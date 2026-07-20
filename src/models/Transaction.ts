import { Schema, model, Document, Types } from 'mongoose';

export const CATEGORIES = [
  'Food',
  'Transport',
  'Bills',
  'Shopping',
  'Entertainment',
  'Health',
  'Education',
  'Income',
  'Others',
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface ITransaction extends Document {
  user: Types.ObjectId;
  type: 'income' | 'expense';
  amount: number;
  description: string;
  category: Category;
  tags: string[];
  date: Date;
  aiClassified: boolean;
  createdAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['income', 'expense'], required: true },
    amount: { type: Number, required: true, min: 0 },
    description: { type: String, required: true, trim: true },
    category: { type: String, enum: CATEGORIES, default: 'Others' },
    tags: [{ type: String, trim: true }],
    date: { type: Date, required: true, default: Date.now },
    aiClassified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

transactionSchema.index({ user: 1, date: -1 });

export default model<ITransaction>('Transaction', transactionSchema);
