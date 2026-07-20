import { GoogleGenAI } from '@google/genai';
import { CATEGORIES } from '../models/Transaction';
import { classifyLocally } from './localClassifier';

// Current (2026) Gemini free-tier model — swap here if you have paid-tier access to a newer model.
// Using 3.1-flash-lite: high free-tier RPD (~1000+/day) and optimized for classification/extraction tasks.
const MODEL = 'gemini-3.1-flash-lite';

let ai: GoogleGenAI | null = null;

const getClient = (): GoogleGenAI => {
  if (!ai) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error('GEMINI_API_KEY is not set in the environment');
    ai = new GoogleGenAI({ apiKey: key });
  }
  return ai;
};

// Translates Gemini's ApiError into something the client can show to the user
// (instead of a raw JSON blob). Logs the full error for the developer.
const toFriendlyAiError = (err: unknown): Error => {
  const raw = err instanceof Error ? err.message : String(err);
  // The @google/genai SDK throws ApiError objects whose .message is a JSON string
  let parsed: any = null;
  try { parsed = JSON.parse(raw); } catch { /* not JSON */ }

  const code: number | undefined = parsed?.error?.code;
  const status: string | undefined = parsed?.error?.status;
  const reason: string | undefined = parsed?.error?.details?.[0]?.quotaMetric;
  const retryDelay: string | undefined =
    parsed?.error?.details?.find((d: any) => d['@type']?.includes('RetryInfo'))?.retryDelay;

  console.error('[aiService] Gemini call failed:', { code, status, reason, raw: raw.slice(0, 300) });

  if (code === 429 || status === 'RESOURCE_EXHAUSTED') {
    const msg = retryDelay
      ? `Gemini rate limit hit. Please retry in ${retryDelay}.`
      : 'Gemini rate limit hit. Please wait a minute and try again.';
    return new Error(msg);
  }
  if (code === 401 || code === 403) {
    return new Error('Gemini API key is invalid or expired. Update GEMINI_API_KEY in the backend .env.');
  }
  if (code === 400 && /API key not valid/i.test(raw)) {
    return new Error('Gemini API key is invalid. Update GEMINI_API_KEY in the backend .env.');
  }
  return new Error('AI service is unavailable right now. Please try again in a moment.');
};

// Strips markdown code fences that Gemini sometimes wraps JSON responses in
const cleanJson = (raw: string): string => raw.replace(/```json/gi, '').replace(/```/g, '').trim();

// Retries a Gemini call once if it hits a 429 (RESOURCE_EXHAUSTED) rate limit,
// waiting for the server-suggested delay (clamped to 1-15 s, default 5 s).
const withRateLimitRetry = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    let parsed: any = null;
    try { parsed = JSON.parse(raw); } catch { /* not JSON */ }

    // The @google/genai SDK sets .status on ApiError, but also embeds it in the JSON message
    const code = parsed?.error?.code ?? (err as any)?.status;
    if (code !== 429) throw err;

    const retryDelayStr: string | undefined = parsed?.error?.details?.find(
      (d: any) => d['@type']?.includes('RetryInfo')
    )?.retryDelay;
    const seconds = retryDelayStr ? parseInt(retryDelayStr, 10) : 5;
    const waitMs = Math.min(Math.max(seconds, 1), 15) * 1000;

    console.warn(`[aiService] 429 hit, retrying once after ${waitMs}ms`);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    return fn();
  }
};

/* ------------------------------------------------------------------ */
/*  Feature A: AI Auto Classification & Tagging                        */
/* ------------------------------------------------------------------ */

export interface ClassificationResult {
  category: (typeof CATEGORIES)[number];
  tags: string[];
  confidence: number;
  fromAi: boolean;
}

// Tiny in-memory cache so the same description doesn't burn quota on every retry.
// Key: lowercased description + amount (rounded). Value: ClassificationResult.
const classifyCache = new Map<string, ClassificationResult>();
const CACHE_MAX = 500;

export const classifyTransaction = async (description: string, amount: number): Promise<ClassificationResult> => {
  const prompt = `You are a financial transaction classifier for a Bangladeshi personal finance app.
Classify the following transaction into exactly one category from this list: ${CATEGORIES.join(', ')}.
Also produce 1-3 short lowercase tags (single words or short phrases) that describe the transaction.

Transaction description: "${description}"
Amount: ${amount} BDT

Respond ONLY with raw JSON in this exact shape, no markdown, no extra text:
{"category": "<one of the allowed categories>", "tags": ["tag1", "tag2"], "confidence": <number between 0 and 1>}`;

  // Cache check — same description has been classified recently, skip the API call
  const cacheKey = `${description.toLowerCase().trim()}::${Math.round(amount)}`;
  const cached = classifyCache.get(cacheKey);
  if (cached) return cached;

  let response;
  try {
    response = await withRateLimitRetry(() =>
      getClient().models.generateContent({ model: MODEL, contents: prompt })
    );
  } catch (err) {
    // Don't throw — fall back to the local keyword classifier so the user
    // still gets a sensible category even when the AI is rate-limited or the
    // key is bad. Mark `fromAi: false` so the UI can show it differently.
    console.warn('[aiService] classifyTransaction: Gemini failed, using local fallback. Reason:', (err as Error).message);
    const local = classifyLocally(description);
    const result: ClassificationResult = { ...local, fromAi: false };
    classifyCache.set(cacheKey, result);
    return result;
  }
  const text = cleanJson(response.text ?? '');

  try {
    const parsed = JSON.parse(text);
    const category = CATEGORIES.includes(parsed.category) ? parsed.category : 'Others';
    const result: ClassificationResult = {
      category,
      tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 3) : [],
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
      fromAi: true,
    };
    classifyCache.set(cacheKey, result);
    return result;
  } catch {
    // Malformed AI response — use the local fallback so we still return a real category
    const local = classifyLocally(description);
    const result: ClassificationResult = { ...local, fromAi: false };
    classifyCache.set(cacheKey, result);
    return result;
  }
};

/* ------------------------------------------------------------------ */
/*  Feature B: AI Data Analyzer                                        */
/* ------------------------------------------------------------------ */

export interface TransactionAggregate {
  totalIncome: number;
  totalExpense: number;
  byCategory: { category: string; amount: number; count: number }[];
  transactionCount: number;
  periodLabel: string;
}

export interface AiInsightResult {
  summary: string;
  topCategories: { category: string; amount: number }[];
  savingsRateCommentary: string;
  anomalies: string[];
  recommendations: string[];
}

export const generateSpendingInsights = async (agg: TransactionAggregate): Promise<AiInsightResult> => {
  const prompt = `You are a personal finance analyst reviewing one user's aggregated spending data for ${agg.periodLabel}.
Data (already aggregated, in BDT):
Total income: ${agg.totalIncome}
Total expense: ${agg.totalExpense}
Transaction count: ${agg.transactionCount}
Spending by category: ${JSON.stringify(agg.byCategory)}

Write a short, encouraging but honest analysis. Respond ONLY with raw JSON in this exact shape, no markdown:
{
  "summary": "<2-3 sentence plain-language overview of the month>",
  "topCategories": [{"category": "<name>", "amount": <number>}],
  "savingsRateCommentary": "<1-2 sentences about savings rate = (income-expense)/income>",
  "anomalies": ["<short flag about any unusual/high spending, empty array if none>"],
  "recommendations": ["<actionable tip 1>", "<actionable tip 2>", "<actionable tip 3>"]
}`;

  let response;
  try {
    response = await withRateLimitRetry(() =>
      getClient().models.generateContent({ model: MODEL, contents: prompt })
    );
  } catch (err) {
    throw toFriendlyAiError(err);
  }
  const text = cleanJson(response.text ?? '');

  try {
    return JSON.parse(text) as AiInsightResult;
  } catch {
    return {
      summary: 'AI analysis could not be generated this time. Please try again.',
      topCategories: agg.byCategory.slice(0, 3).map((c) => ({ category: c.category, amount: c.amount })),
      savingsRateCommentary: 'Not available.',
      anomalies: [],
      recommendations: [],
    };
  }
};

/* ------------------------------------------------------------------ */
/*  Feature C (stretch): AI Chat Assistant                             */
/* ------------------------------------------------------------------ */

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const chatWithAssistant = async (
  history: ChatMessage[],
  contextSummary: string
): Promise<string> => {
  const systemInstruction = `You are BudgetSense AI's in-app financial assistant. You only discuss the user's personal finances,
budgeting, and this app's features. Be concise (2-5 sentences unless asked for detail), practical, and never give
regulated investment/tax advice - suggest a professional for that instead. Here is the user's current financial context:
${contextSummary}`;

  const chat = getClient().chats.create({
    model: MODEL,
    history: history.slice(0, -1).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    })),
    config: { systemInstruction },
  });

  const lastMessage = history[history.length - 1];
  let response;
  try {
    response = await withRateLimitRetry(() =>
      chat.sendMessage({ message: lastMessage.content })
    );
  } catch (err) {
    throw toFriendlyAiError(err);
  }
  return response.text ?? '';
};
