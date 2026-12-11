import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);

export async function connectDB() {
  mongoose.connection.on('connected', () => console.log('[db] Connected to MongoDB'));
  mongoose.connection.on('disconnected', () => console.warn('[db] Disconnected from MongoDB'));
  mongoose.connection.on('error', (err) => console.error('[db] Error:', err.message));

  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 15000,
    dbName: process.env.MONGODB_DB || 'restaurant_hub',
  });
}

export async function pingDB() {
  const start = Date.now();
  await mongoose.connection.db.admin().ping();
  return Date.now() - start;
}
