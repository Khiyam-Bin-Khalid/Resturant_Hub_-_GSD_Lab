import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { Admin } from '../models/admin.model.js';

/** Creates or updates the administrator account from ADMIN_EMAIL / ADMIN_PASSWORD (run on start-up). */
export async function ensureAdmin() {
  const passwordHash = await bcrypt.hash(env.admin.password, 12);
  await Admin.findOneAndUpdate(
    { email: env.admin.email },
    { $set: { passwordHash, name: env.admin.name } },
    { upsert: true },
  );
  console.log(`[${env.serviceName}] Administrator account ready: ${env.admin.email}`);
}

/** Returns the admin when the credentials are correct, otherwise null. */
export async function authenticate(email, password) {
  const admin = await Admin.findOne({ email });
  if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) return null;
  admin.lastLoginAt = new Date();
  await admin.save();
  return admin;
}
