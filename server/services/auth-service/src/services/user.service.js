import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { ROLES, User } from '../models/user.model.js';
import { HttpError } from '../utils/httpError.js';
import { callService } from '../utils/serviceClient.js';
import { logActivity } from './activity.client.js';

const hash = (password) => bcrypt.hash(password, 12);

/** Creates or updates the super admin from ADMIN_EMAIL / ADMIN_PASSWORD (run on start-up). */
export async function ensureAdmin() {
  await User.findOneAndUpdate(
    { email: env.admin.email },
    {
      $set: {
        passwordHash: await hash(env.admin.password),
        name: env.admin.name,
        role: ROLES.ADMIN,
        restaurantId: null,
        active: true,
      },
    },
    { upsert: true },
  );
  console.log(`[${env.serviceName}] Administrator account ready: ${env.admin.email}`);
}

/** Returns the user when the credentials are correct, otherwise null. */
export async function authenticate(email, password) {
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;
  if (!user.active) throw new HttpError(403, 'This account is deactivated. Contact the administrator.');
  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

export const findUser = (id) => User.findById(id).catch(() => null);

/* ---------- Restaurant manager accounts (super admin only) ---------- */

export function listManagers({ restaurantId } = {}) {
  const filter = { role: ROLES.MANAGER };
  if (restaurantId) filter.restaurantId = String(restaurantId).toUpperCase();
  return User.find(filter).sort({ restaurantId: 1, createdAt: 1 });
}

async function findManager(id) {
  const manager = await User.findOne({ _id: id, role: ROLES.MANAGER }).catch(() => null);
  if (!manager) throw new HttpError(404, 'Manager account not found');
  return manager;
}

export async function createManager({ name, email, password, restaurantId }) {
  await callService('restaurant', `/internal/restaurants/${encodeURIComponent(restaurantId)}`); // 404 when it doesn't exist
  let manager;
  try {
    manager = await User.create({ name, email, passwordHash: await hash(password), role: ROLES.MANAGER, restaurantId });
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, 'An account with this email already exists.');
    throw err;
  }
  await logActivity(restaurantId, 'Manager account created', email);
  return manager;
}

export async function updateManager(id, { name, password, active }) {
  const manager = await findManager(id);
  const changes = [];
  if (name !== undefined && name !== manager.name) {
    manager.name = name;
    changes.push('name');
  }
  if (password !== undefined) {
    manager.passwordHash = await hash(password);
    manager.tokenVersion += 1;
    changes.push('password reset');
  }
  if (active !== undefined && active !== manager.active) {
    manager.active = active;
    if (!active) manager.tokenVersion += 1;
    changes.push(active ? 'activated' : 'deactivated');
  }
  if (changes.length) {
    await manager.save();
    await logActivity(manager.restaurantId, 'Manager account updated', `${manager.email} · ${changes.join(', ')}`, 'Applied');
  }
  return manager;
}

export async function deleteManager(id) {
  const manager = await findManager(id);
  await manager.deleteOne();
  await logActivity(manager.restaurantId, 'Manager account deleted', manager.email, 'Applied');
}

/** The restaurant was deleted: its logins go with it. */
export const deleteManagersOf = (restaurantId) => User.deleteMany({ role: ROLES.MANAGER, restaurantId });
