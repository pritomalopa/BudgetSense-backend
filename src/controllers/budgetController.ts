import { Request, Response, NextFunction } from 'express';
import Budget from '../models/Budget';
import Transaction from '../models/Transaction';
import { catchAsync } from '../utils/catchAsync';
import { AppError } from '../utils/AppError';

export const getBudgets = catchAsync(async (req: Request, res: Response) => {
  const { month } = req.query;
  const filter: Record<string, unknown> = { user: req.user!._id };
  if (month) filter.month = month;

  const budgets = await Budget.find(filter);

  // attach live "spent so far" per category for progress bars
  const withProgress = await Promise.all(
    budgets.map(async (b) => {
      const start = new Date(`${b.month}-01T00:00:00.000Z`);
      const end = new Date(start);
      end.setMonth(end.getMonth() + 1);
      const agg = await Transaction.aggregate([
        {
          $match: {
            user: b.user,
            category: b.category,
            type: 'expense',
            date: { $gte: start, $lt: end },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      const spent = agg[0]?.total || 0;
      return { ...b.toObject(), spent, percentUsed: b.monthlyLimit ? Math.min(100, (spent / b.monthlyLimit) * 100) : 0 };
    })
  );

  res.status(200).json({ status: 'success', budgets: withProgress });
});

export const upsertBudget = catchAsync(async (req: Request, res: Response) => {
  const { category, monthlyLimit, month } = req.body;
  const budget = await Budget.findOneAndUpdate(
    { user: req.user!._id, category, month },
    { $set: { monthlyLimit } },
    { new: true, upsert: true, runValidators: true }
  );
  res.status(200).json({ status: 'success', budget });
});

export const deleteBudget = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const budget = await Budget.findOneAndDelete({ _id: req.params.id, user: req.user!._id });
  if (!budget) return next(new AppError('Budget not found', 404));
  res.status(204).json({ status: 'success', data: null });
});
