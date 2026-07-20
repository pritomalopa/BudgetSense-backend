import { Request, Response, NextFunction } from 'express';
import Transaction from '../models/Transaction';
import { catchAsync } from '../utils/catchAsync';
import { AppError } from '../utils/AppError';
import { classifyTransaction } from '../services/aiService';

export const getTransactions = catchAsync(async (req: Request, res: Response) => {
  const { month, category, type } = req.query;
  const filter: Record<string, unknown> = { user: req.user!._id };

  if (category) filter.category = category;
  if (type) filter.type = type;
  if (month) {
    const start = new Date(`${month}-01T00:00:00.000Z`);
    const end = new Date(start);
    end.setMonth(end.getMonth() + 1);
    filter.date = { $gte: start, $lt: end };
  }

  const transactions = await Transaction.find(filter).sort({ date: -1 });
  res.status(200).json({ status: 'success', results: transactions.length, transactions });
});

// AI Auto-Classification & Tagging fires here: if the client doesn't send a category,
// we ask Gemini to classify the transaction from its description before saving.
// If the AI call fails, the service automatically falls back to a local keyword
// classifier — so the transaction still gets a real, sensible category, and the
// `aiClassified` flag reflects whether AI was actually used.
export const createTransaction = catchAsync(async (req: Request, res: Response) => {
  const { type, amount, description, date, category, tags } = req.body;

  let finalCategory = category;
  let finalTags = tags || [];
  let aiClassified = false;

  if (!category && type === 'expense') {
    const classification = await classifyTransaction(description, amount);
    finalCategory = classification.category;
    finalTags = classification.tags;
    aiClassified = classification.fromAi;
  }

  const transaction = await Transaction.create({
    user: req.user!._id,
    type,
    amount,
    description,
    date: date || new Date(),
    category: finalCategory || 'Others',
    tags: finalTags,
    aiClassified,
  });

  res.status(201).json({ status: 'success', transaction });
});

// Lets the frontend request a fresh AI suggestion without saving yet (used for the
// "AI suggests..." preview chip before the user confirms the transaction).
export const previewClassification = catchAsync(async (req: Request, res: Response) => {
  const { description, amount } = req.body;
  const result = await classifyTransaction(description, amount);
  res.status(200).json({ status: 'success', suggestion: result });
});

export const updateTransaction = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const transaction = await Transaction.findOneAndUpdate(
    { _id: req.params.id, user: req.user!._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!transaction) return next(new AppError('Transaction not found', 404));
  res.status(200).json({ status: 'success', transaction });
});

export const deleteTransaction = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const transaction = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.user!._id });
  if (!transaction) return next(new AppError('Transaction not found', 404));
  res.status(204).json({ status: 'success', data: null });
});

// Bulk classification for CSV-imported transactions (AI Auto-Classification "bulk" requirement)
// `classifyTransaction` internally falls back to the local keyword classifier when
// Gemini is unavailable, so this never silently produces "Others" rows.
export const bulkClassify = catchAsync(async (req: Request, res: Response) => {
  const { rows } = req.body as { rows: { description: string; amount: number }[] };
  const results = await Promise.all(rows.map((r) => classifyTransaction(r.description, r.amount)));
  res.status(200).json({ status: 'success', results });
});
