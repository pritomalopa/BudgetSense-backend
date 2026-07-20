import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import User from './models/User';
import Template from './models/Template';
import Transaction from './models/Transaction';
import Budget from './models/Budget';

const TEMPLATES = [
  {
    title: 'Student Survival Budget',
    shortDescription: 'A lean monthly plan for university students living on a tight allowance.',
    fullDescription:
      'Built for students juggling tuition, hostel/mess fees, and social life on a limited monthly allowance. Prioritizes essentials first, leaves a small but real savings cushion, and keeps entertainment guilt-free within its cap.',
    category: 'Student',
    incomeRange: 'Under 20k',
    difficulty: 'Beginner',
    image: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800',
    allocation: [
      { category: 'Bills', percentage: 25 },
      { category: 'Food', percentage: 30 },
      { category: 'Transport', percentage: 10 },
      { category: 'Education', percentage: 15 },
      { category: 'Entertainment', percentage: 10 },
      { category: 'Others', percentage: 10 },
    ],
  },
  {
    title: 'Freelancer Feast-or-Famine Plan',
    shortDescription: 'Smooths out irregular freelance income with a buffer-first approach.',
    fullDescription:
      'Designed for freelancers and gig workers whose income swings month to month. Front-loads an emergency buffer before anything else so a slow month never turns into a crisis, then allocates the rest proportionally.',
    category: 'Freelancer',
    incomeRange: '20k-50k',
    difficulty: 'Intermediate',
    image: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800',
    allocation: [
      { category: 'Bills', percentage: 20 },
      { category: 'Food', percentage: 20 },
      { category: 'Health', percentage: 10 },
      { category: 'Education', percentage: 10 },
      { category: 'Entertainment', percentage: 10 },
      { category: 'Others', percentage: 30 },
    ],
  },
  {
    title: 'Family Household Balance',
    shortDescription: 'A balanced plan for a household covering kids, bills, and future planning.',
    fullDescription:
      'Covers a typical mid-income household budget: fixed bills, groceries, children-related costs folded into education/health, and a dedicated savings slice for long-term goals.',
    category: 'Family',
    incomeRange: '50k-100k',
    difficulty: 'Intermediate',
    image: 'https://images.unsplash.com/photo-1591382386627-349b692688ff?w=800',
    allocation: [
      { category: 'Bills', percentage: 30 },
      { category: 'Food', percentage: 20 },
      { category: 'Transport', percentage: 10 },
      { category: 'Health', percentage: 10 },
      { category: 'Education', percentage: 15 },
      { category: 'Others', percentage: 15 },
    ],
  },
  {
    title: 'Young Professional Growth Plan',
    shortDescription: 'Balances lifestyle spending with aggressive saving in early career years.',
    fullDescription:
      'For early-career professionals who want to enjoy city life without sabotaging long-term wealth building. Keeps discretionary spending real, but treats savings as a non-negotiable "first expense" of the month.',
    category: 'Young Professional',
    incomeRange: '50k-100k',
    difficulty: 'Beginner',
    image: 'https://images.unsplash.com/photo-1573497620053-ea5300f94f21?w=800',
    allocation: [
      { category: 'Bills', percentage: 25 },
      { category: 'Food', percentage: 15 },
      { category: 'Transport', percentage: 10 },
      { category: 'Entertainment', percentage: 15 },
      { category: 'Others', percentage: 35 },
    ],
  },
];

const run = async () => {
  await connectDB();

  const demoEmail = process.env.DEMO_EMAIL || 'demo@budgetsense.ai';
  let demoUser = await User.findOne({ email: demoEmail });
  if (!demoUser) {
    demoUser = await User.create({
      name: 'Demo User',
      email: demoEmail,
      monthlyIncome: 45000,
      currency: 'BDT',
    });
    console.log('Created demo user:', demoUser.email);
  }

  await Template.deleteMany({});
  const created = await Template.insertMany(
    TEMPLATES.map((t) => ({ ...t, createdBy: demoUser!._id }))
  );
  console.log(`Seeded ${created.length} budget templates`);

  // Seed a month of realistic demo transactions so Dashboard/Insights aren't empty on first login
  await Transaction.deleteMany({ user: demoUser._id });
  const month = new Date().toISOString().slice(0, 7);
  const demoTx = [
    { type: 'income', amount: 45000, description: 'Monthly salary', category: 'Income' },
    { type: 'expense', amount: 8500, description: 'Hostel rent', category: 'Bills' },
    { type: 'expense', amount: 6200, description: 'Groceries and mess bill', category: 'Food' },
    { type: 'expense', amount: 2100, description: 'Uber and CNG rides', category: 'Transport' },
    { type: 'expense', amount: 1800, description: 'Mobile and internet bill', category: 'Bills' },
    { type: 'expense', amount: 3200, description: 'New shoes', category: 'Shopping' },
    { type: 'expense', amount: 1500, description: 'Movie and dinner with friends', category: 'Entertainment' },
    { type: 'expense', amount: 900, description: 'Pharmacy', category: 'Health' },
    { type: 'expense', amount: 2500, description: 'Online course subscription', category: 'Education' },
  ];
  await Transaction.insertMany(
    demoTx.map((t) => ({ ...t, user: demoUser!._id, date: new Date(`${month}-10`), aiClassified: true }))
  );
  console.log('Seeded demo transactions for', month);

  await Budget.deleteMany({ user: demoUser._id });
  await Budget.insertMany([
    { user: demoUser._id, category: 'Food', monthlyLimit: 7000, month },
    { user: demoUser._id, category: 'Bills', monthlyLimit: 11000, month },
    { user: demoUser._id, category: 'Entertainment', monthlyLimit: 2000, month },
    { user: demoUser._id, category: 'Shopping', monthlyLimit: 3000, month },
  ]);
  console.log('Seeded demo budgets');

  await mongoose.disconnect();
  console.log('Seed complete.');
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
