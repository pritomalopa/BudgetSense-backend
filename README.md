# BudgetSense AI — Backend

Express + TypeScript + MongoDB API powering BudgetSense AI, a personal finance tracker with
two Agentic AI features: **AI Auto-Classification & Tagging** (transactions) and an
**AI Data Analyzer** (monthly spending insights), plus an optional AI Chat Assistant.

## Setup

```bash
npm install
cp .env.example .env   # then fill in real values
npm run seed            # creates the demo account + sample templates/transactions/budgets
npm run dev              # starts on http://localhost:5000
```

## Environment variables (.env)

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `DB_NAME` | Database name (don't rely on the URI's default — set this explicitly) |
| `JWT_SECRET` | Long random string used to sign session tokens — `.env.example` already has a freshly generated one, but generate your own for anything beyond local dev with `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | From your Firebase service account JSON (Project settings → Service accounts → Generate new private key) |
| `GEMINI_API_KEY` | Get one free at https://aistudio.google.com/app/apikey — sign in with a Google account, click "Create API key". New keys are auto-created as restricted "auth" keys, which is what you want (Google now blocks unrestricted "Standard" keys). Free tier covers this project easily. |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | Used by the frontend's "Try Demo Account" button |

## API overview

- `POST /api/auth/firebase-login` — verify a Firebase ID token, issue our own JWT
- `POST /api/auth/demo-login` — instant demo session
- `GET/PATCH /api/auth/me` — profile
- `GET/POST/PATCH/DELETE /api/transactions` — CRUD; `POST` auto-classifies via AI when no category is sent
- `POST /api/transactions/classify-preview` — get an AI suggestion without saving
- `POST /api/transactions/bulk-classify` — classify a batch (CSV import)
- `GET/POST/DELETE /api/budgets` — monthly category budgets with live spent-so-far
- `GET /api/templates`, `GET /api/templates/:id`, `GET /api/templates/:id/related` — public template listing/details
- `GET /api/templates/mine/list`, `POST/PATCH/DELETE /api/templates` — protected create/manage
- `GET/POST/DELETE /api/templates/:templateId/reviews` — template ratings & reviews
- `GET /api/ai/insights?month=YYYY-MM` — AI Data Analyzer report (cached per month, `?refresh=true` to force regenerate)
- `POST /api/ai/chat` — AI chat assistant

## Deployment (Vercel)

1. Push this folder as its own repo.
2. Import into Vercel, set the env vars above in Project Settings.
3. Vercel auto-detects the Node build; make sure the start command is `npm run build && npm start` or use a `vercel.json` if you prefer serverless functions.
4. Update the frontend's `VITE_API_URL` to the deployed backend URL.
