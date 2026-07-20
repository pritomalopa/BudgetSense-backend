import { Schema, model, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  firebaseUid?: string;
  password?: string; // only used for the seeded demo account fallback
  photoURL?: string;
  monthlyIncome?: number;
  currency: string;
  createdAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    firebaseUid: { type: String, unique: true, sparse: true },
    password: { type: String, select: false },
    photoURL: { type: String },
    monthlyIncome: { type: Number, default: 0 },
    currency: { type: String, default: 'BDT' },
  },
  { timestamps: true }
);

export default model<IUser>('User', userSchema);
