import { Request, Response, NextFunction } from 'express';
import admin from '../config/firebase';
import User from '../models/User';
import { generateToken } from '../utils/generateToken';
import { catchAsync } from '../utils/catchAsync';
import { AppError } from '../utils/AppError';

// Called after the client authenticates with Firebase (email/password OR Google).
// The client sends the Firebase ID token; we verify it and issue our own JWT for API auth.
export const firebaseLogin = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const { idToken } = req.body;
  if (!idToken) return next(new AppError('idToken is required', 400));

  const decoded = await admin.auth().verifyIdToken(idToken);
  const { uid, email, name, picture } = decoded;

  if (!email) return next(new AppError('Firebase account has no email on file', 400));

  let user = await User.findOne({ firebaseUid: uid });
  if (!user) {
    user = await User.findOne({ email });
    if (user) {
      user.firebaseUid = uid;
      await user.save();
    }
  }
  if (!user) {
    user = await User.create({
      name: name || email.split('@')[0],
      email,
      firebaseUid: uid,
      photoURL: picture,
    });
  }

  const token = generateToken(String(user._id));
  res.status(200).json({
    status: 'success',
    token,
    user: { id: user._id, name: user.name, email: user.email, photoURL: user.photoURL, currency: user.currency },
  });
});

// Demo login: lets judges/reviewers explore the app instantly without creating an account.
// Auto-provisions (or reuses) a fixed demo user with pre-seeded transactions (see src/seed.ts).
export const demoLogin = catchAsync(async (_req: Request, res: Response, next: NextFunction) => {
  const demoEmail = process.env.DEMO_EMAIL || 'demo@budgetsense.ai';

  const user = await User.findOne({ email: demoEmail });
  if (!user) {
    return next(
      new AppError('Demo account not found. Run "npm run seed" on the backend first.', 500)
    );
  }

  const token = generateToken(String(user._id));
  res.status(200).json({
    status: 'success',
    token,
    user: { id: user._id, name: user.name, email: user.email, photoURL: user.photoURL, currency: user.currency },
  });
});

export const getMe = catchAsync(async (req: Request, res: Response) => {
  res.status(200).json({ status: 'success', user: req.user });
});

export const updateMe = catchAsync(async (req: Request, res: Response) => {
  const { name, monthlyIncome, currency } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user!._id,
    { $set: { name, monthlyIncome, currency } },
    { new: true, runValidators: true }
  );
  res.status(200).json({ status: 'success', user });
});
