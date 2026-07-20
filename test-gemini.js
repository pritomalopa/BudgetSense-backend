// Standalone diagnostic script — isolates whether the Gemini key/setup works,
// independent of the rest of the app. Run from the backend folder: node test-gemini.js
require('dotenv/config');
const { GoogleGenAI } = require('@google/genai');

async function main() {
  const key = process.env.GEMINI_API_KEY;
  console.log('--- BudgetSense AI: Gemini connectivity check ---');
  console.log('GEMINI_API_KEY loaded:', !!key);
  console.log('Key preview:', key ? `${key.slice(0, 6)}...${key.slice(-4)}` : '(not set)');

  if (!key) {
    console.log('\n❌ GEMINI_API_KEY is not being read from .env — check the .env file is in the backend root and the server/script was restarted after editing it.');
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: key });
    const res = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: 'Reply with exactly one word: hello',
    });
    console.log('\n✅ SUCCESS — Gemini responded:', res.text);
  } catch (err) {
    console.log('\n❌ Gemini call failed. Full error below — copy this and share it:\n');
    console.error(err);
  }
}

main();
