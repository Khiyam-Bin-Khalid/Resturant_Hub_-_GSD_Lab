/**
 * One-off data migration from the monolith's single database to database-per-service.
 *
 *   <prefix>            admins, restaurants, menus, counters, activities   (old, left untouched)
 *   <prefix>_auth        admins
 *   <prefix>_restaurants restaurants, menus, counters
 *   <prefix>_activity    activities
 *
 * Documents keep their _id, so references (restaurant.activeMenu → menus._id) stay valid.
 * Safe to re-run: existing documents are replaced by _id, nothing is deleted.
 *   npm run migrate
 */
import 'dotenv/config';
import mongoose from 'mongoose';

const prefix = process.env.MONGODB_DB_PREFIX || 'restaurant_hub';
const PLAN = {
  [`${prefix}_auth`]: ['admins'],
  [`${prefix}_restaurants`]: ['restaurants', 'menus', 'counters'],
  [`${prefix}_activity`]: ['activities'],
};

const conn = await mongoose.createConnection(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 }).asPromise();
const source = conn.useDb(prefix).db;

for (const [dbName, collections] of Object.entries(PLAN)) {
  const target = conn.useDb(dbName).db;
  for (const name of collections) {
    const docs = await source.collection(name).find().toArray();
    if (docs.length) {
      await target.collection(name).bulkWrite(docs.map((d) => ({ replaceOne: { filter: { _id: d._id }, replacement: d, upsert: true } })));
    }
    console.log(`${prefix}.${name} → ${dbName}.${name}: ${docs.length} document(s)`);
  }
}
await conn.close();
console.log('Migration complete. The original database was not modified.');
