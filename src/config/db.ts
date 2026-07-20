import mongoose from 'mongoose';

export const connectDB = async (): Promise<void> => {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || 'budgetsense';

  if (!uri) {
    throw new Error('MONGODB_URI is not set in the environment');
  }

  try {
    await mongoose.connect(uri, { dbName });
    console.log(`MongoDB connected -> db: ${dbName}`);
  } catch (err) {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
  }
};
