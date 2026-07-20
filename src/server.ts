import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import { connectDB } from './config/db';
import { initFirebase } from './config/firebase';
import routes from './routes';
import { errorHandler, notFound } from './middleware/errorHandler';

const app = express();
const PORT = process.env.PORT || 5000;

// ---- Serverless cold-start: connect DB & Firebase on first request ----
let initialized = false;
app.use(async (_req, _res, next) => {
  if (!initialized) {
    try {
      await connectDB();
      initFirebase();
      initialized = true;
    } catch (err) {
      return next(err);
    }
  }
  next();
});

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Basic protection for the AI endpoints since each call costs a Gemini API request
const aiLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, message: 'Too many AI requests, slow down a bit.' });
app.use('/api/ai', aiLimiter);
app.use('/api/transactions/classify-preview', aiLimiter);
app.use('/api/transactions/bulk-classify', aiLimiter);

app.get('/', (_req, res) => res.status(200).json({ status: 'ok', service: 'budgetsense-ai-backend', message: 'API is running. Use /api/* endpoints.' }));
app.get('/api/health', (_req, res) => res.status(200).json({ status: 'ok', service: 'budgetsense-ai-backend' }));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

// Local dev — listen on port. Vercel ignores this and uses the default export.
if (!process.env.VERCEL) {
  app.listen(PORT, () => console.log(`BudgetSense AI backend running on port ${PORT}`));
}

// Vercel serverless entry point
export default app;

