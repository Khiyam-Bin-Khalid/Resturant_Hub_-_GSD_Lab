/**
 * Seeds demo restaurants through the public REST API, exactly as an administrator would:
 * sign in → add restaurant with a 12-month plan → upload menu image (Amazon S3) → publish.
 *
 *   npm run seed                       # against http://localhost:8000
 *   npm run seed -- http://localhost   # against the Docker / Nginx deployment
 *
 * Images live in ../seed/menus (cropped from the reference menu boards in /screens).
 * Restaurants that already exist (same name) are skipped, so it is safe to run twice.
 */
import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.argv[2] || process.env.SEED_API || 'http://localhost:8000').replace(/\/$/, '');
const IMAGES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../seed/menus');

const RESTAURANTS = [
  { name: 'Delicious Grill', menus: ['delicious-grill.jpg'] },
  { name: 'Shawarma Corner', menus: ['shawarma-corner.jpg'] },
  { name: 'Chimney Grill House', menus: ['chimney-grill.jpg'] },
  { name: 'Wings & Greens', menus: ['wings-and-greens.jpg'] },
  { name: 'Seoul Bowl Kitchen', menus: ['seoul-bowl.jpg'] },
  { name: 'Fried Specials Diner', menus: ['fried-specials.jpg'], pause: true },
  // v1 published, v2 left as a draft awaiting review
  { name: 'Noodle & Tea Bar', menus: ['noodle-bar-v1.jpg'], draft: 'noodle-bar-v2.jpg' },
];

let cookie = '';
async function call(method, url, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(BASE + '/api' + url, {
    method,
    headers: { cookie, ...(body && !isForm ? { 'content-type': 'application/json' } : {}) },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url} → ${res.status} ${data.error || data.message || ''}`);
  return data;
}

async function upload(rid, file) {
  const form = new FormData();
  const bytes = await fs.readFile(path.join(IMAGES, file));
  form.append('image', new Blob([bytes], { type: 'image/jpeg' }), file);
  for (let attempt = 1; ; attempt++) {
    try {
      return (await call('POST', `/restaurants/${rid}/menus`, form)).draft;
    } catch (e) {
      if (attempt >= 3) throw e;
      console.warn(`  upload retry ${attempt}: ${e.message}`);
    }
  }
}

await call('POST', '/auth/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
console.log(`Signed in to ${BASE}`);

const existing = new Set((await call('GET', '/restaurants')).restaurants.map((r) => r.name.toLowerCase()));

for (const spec of RESTAURANTS) {
  if (existing.has(spec.name.toLowerCase())) {
    console.log(`= ${spec.name} already exists, skipped`);
    continue;
  }
  const { restaurant } = await call('POST', '/restaurants', { name: spec.name, durationMonths: 12 });
  const rid = restaurant.restaurantId;
  for (const file of spec.menus) {
    const draft = await upload(rid, file);
    await call('POST', `/restaurants/${rid}/menus/${draft.id}/publish`);
  }
  if (spec.draft) await upload(rid, spec.draft);
  if (spec.pause) await call('PATCH', `/restaurants/${rid}/subscription`, { status: 'paused' });
  console.log(`+ ${rid} ${spec.name}${spec.draft ? ' (+ draft)' : ''}${spec.pause ? ' (paused)' : ''}`);
}
console.log('Done.');
