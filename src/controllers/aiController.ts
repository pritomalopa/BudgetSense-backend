import { Request, Response } from 'express';
import Transaction from '../models/Transaction';
import AiReport from '../models/AiReport';
import { catchAsync } from '../utils/catchAsync';
import { generateSpendingInsights, chatWithAssistant, TransactionAggregate, ChatMessage } from '../services/aiService';

// Builds the aggregated (not raw) snapshot we hand to the LLM - keeps prompts small & private
const buildAggregate = async (userId: string, month: string): Promise<TransactionAggregate> => {
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);

  const transactions = await Transaction.find({ user: userId, date: { $gte: start, $lt: end } });

  const totalIncome = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const byCategoryMap = new Map<string, { amount: number; count: number }>();
  transactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      const entry = byCategoryMap.get(t.category) || { amount: 0, count: 0 };
      entry.amount += t.amount;
      entry.count += 1;
      byCategoryMap.set(t.category, entry);
    });

  const byCategory = Array.from(byCategoryMap.entries()).map(([category, v]) => ({ category, ...v }));

  return {
    totalIncome,
    totalExpense,
    byCategory,
    transactionCount: transactions.length,
    periodLabel: month,
  };
};

// AI Data Analyzer feature: generate (or return cached) monthly insight report
export const getMonthlyInsights = catchAsync(async (req: Request, res: Response) => {
  const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
  const force = req.query.refresh === 'true';

  if (!force) {
    const cached = await AiReport.findOne({ user: req.user!._id, periodLabel: month });
    if (cached) {
      return res.status(200).json({ status: 'success', cached: true, report: cached });
    }
  }

  const aggregate = await buildAggregate(String(req.user!._id), month);

  if (aggregate.transactionCount === 0) {
    return res.status(200).json({
      status: 'success',
      cached: false,
      report: null,
      message: 'No transactions found for this period yet.',
    });
  }

  const insight = await generateSpendingInsights(aggregate);

  const report = await AiReport.findOneAndUpdate(
    { user: req.user!._id, periodLabel: month },
    {
      summary: insight.summary,
      topCategories: insight.topCategories,
      savingsRateCommentary: insight.savingsRateCommentary,
      anomalies: insight.anomalies,
      recommendations: insight.recommendations,
      rawStatsSnapshot: aggregate as unknown as Record<string, unknown>,
    },
    { new: true, upsert: true }
  );

  res.status(200).json({ status: 'success', cached: false, report });
});

// AI Chat Assistant (stretch feature)
export const chatMessage = catchAsync(async (req: Request, res: Response) => {
  const { history } = req.body as { history: ChatMessage[] };
  const month = new Date().toISOString().slice(0, 7);
  const aggregate = await buildAggregate(String(req.user!._id), month);

  const contextSummary = `This month so far - income: ${aggregate.totalIncome} BDT, expenses: ${aggregate.totalExpense} BDT, top categories: ${JSON.stringify(
    aggregate.byCategory.slice(0, 5)
  )}`;

  const reply = await chatWithAssistant(history, contextSummary);
  res.status(200).json({ status: 'success', reply });
});
