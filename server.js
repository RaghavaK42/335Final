import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './expressApp.js';
if (!process.env.MONGODB_URI) {
  console.error(
    'Missing MONGODB_URI. Copy .env.example to .env and set your MongoDB connection string.',
  );
  process.exit(1);
}
try {
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  createApp().listen(process.env.PORT || 3000, () =>
    console.log(
      `Budget Millionaire is running at http://localhost:${process.env.PORT || 3000}`,
    ),
  );
} catch {
  console.error(
    'MongoDB connection failed. Check MONGODB_URI, your database user, and Atlas Network Access.',
  );
  process.exit(1);
}
