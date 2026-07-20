import { Schema, model, Document, Types } from 'mongoose';

export interface IAiReport extends Document {
  user: Types.ObjectId;
  periodLabel: string; // e.g. "2026-06"
  summary: string;
  topCategories: { category: string; amount: number }[];
  savingsRateCommentary: string;
  anomalies: string[];
  recommendations: string[];
  rawStatsSnapshot: Record<string, unknown>;
  createdAt: Date;
}

const aiReportSchema = new Schema<IAiReport>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    periodLabel: { type: String, required: true },
    summary: { type: String, required: true },
    topCategories: [{ category: String, amount: Number }],
    savingsRateCommentary: { type: String, required: true },
    anomalies: [{ type: String }],
    recommendations: [{ type: String }],
    rawStatsSnapshot: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

aiReportSchema.index({ user: 1, periodLabel: 1 }, { unique: true });

export default model<IAiReport>('AiReport', aiReportSchema);
