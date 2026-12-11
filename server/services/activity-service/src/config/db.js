import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);

/** Database-per-service: this service owns its own database on the cluster. */
export async function connectDB() {
  const tag = `[${env.serviceName}]`;
  mongoose.connection.on('connected', () => console.log(`${tag} Connected to MongoDB database "${env.dbName}"`));
  mongoose.connection.on('disconnected', () => console.warn(`${tag} Disconnected from MongoDB`));
  mongoose.connection.on('error', (err) => console.error(`${tag} MongoDB error:`, err.message));
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000, dbName: env.dbName });
}

export const isDBConnected = () => mongoose.connection.readyState === 1;

export async function pingDB() {
  const start = Date.now();
  await mongoose.connection.db.admin().ping();
  return Date.now() - start;
}

export const disconnectDB = () => mongoose.connection.close();
