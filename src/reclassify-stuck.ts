// One-time migration: reclassify any expense transactions currently in "Others"
// using the local keyword classifier, so dashboards aren't blank when the
// Gemini API is unavailable. Safe to re-run; non-"Others" rows are left alone.
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import Transaction from './models/Transaction';
import { classifyLocally } from './services/localClassifier';

const run = async () => {
  await connectDB();

  const stuck = await Transaction.find({ type: 'expense', category: 'Others' });
  console.log(`Found ${stuck.length} expense(s) in "Others" — reclassifying locally`);

  let updated = 0;
  for (const t of stuck) {
    const local = classifyLocally(t.description);
    if (local.category !== 'Others') {
      t.category = local.category;
      t.tags = local.tags;
      t.aiClassified = false;
      await t.save();
      updated++;
      console.log(`  ✓ "${t.description}" -> ${local.category} (${local.tags.join(', ') || 'no tags'})`);
    } else {
      console.log(`  · "${t.description}" — no keyword match, leaving as Others`);
    }
  }

  console.log(`\nDone. ${updated}/${stuck.length} transactions reclassified.`);
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
