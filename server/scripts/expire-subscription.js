/**
 * Demo helper: ends a restaurant's current subscription now, as if its time had passed, to show the
 * expired screen, the admin notification and the renewal without waiting months.
 * Changes the database in server/.env (MONGODB_URI, MONGODB_DB_PREFIX).
 *   npm run demo:expire -- REST001
 */
import 'dotenv/config';
import mongoose from 'mongoose';

const restaurantId = String(process.argv[2] || '').toUpperCase();
if (!/^REST\d{3,}$/.test(restaurantId)) {
  console.error('Usage: npm run demo:expire -- REST001');
  process.exit(1);
}
const dbName = `${process.env.MONGODB_DB_PREFIX || 'restaurant_hub'}_restaurants`;
const conn = await mongoose.createConnection(process.env.MONGODB_URI, { dbName, serverSelectionTimeoutMS: 15000 }).asPromise();
const now = new Date();
const found = await conn.db.collection('subscriptions').updateOne({ restaurantId, isCurrent: true, endDate: { $gt: now } }, { $set: { endDate: now } });
if (found.matchedCount) await conn.db.collection('restaurants').updateOne({ restaurantId }, { $set: { subscriptionEndsAt: now } });
await conn.close();
if (!found.matchedCount) {
  console.error(`${restaurantId} has no running subscription in ${dbName}.`);
  process.exit(1);
}
console.log(`${restaurantId} (${dbName}) ends now. Its display switches off within a minute.`);
