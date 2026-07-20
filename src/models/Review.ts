import { Schema, model, Document, Types } from 'mongoose';

export interface IReview extends Document {
  template: Types.ObjectId;
  user: Types.ObjectId;
  rating: number;
  comment: string;
  createdAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    template: { type: Schema.Types.ObjectId, ref: 'Template', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

reviewSchema.index({ template: 1, user: 1 }, { unique: true });

export default model<IReview>('Review', reviewSchema);
