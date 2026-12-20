/**
 * Starts the six real services for tests: own ports, a local MongoDB and an in-memory stand-in for S3.
 * Never uses server/.env values: the database must be on this machine and its name starts with "rh_test".
 */
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../services');
const MONGO = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017';
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(MONGO)) throw new Error('TEST_MONGODB_URI must be a local MongoDB');

const BASE = Number(process.env.TEST_BASE_PORT || 18000);
const SERVICES = ['gateway', 'auth-service', 'restaurant-service', 'display-service', 'activity-service', 'monitoring-service'];
const url = (i) => `http://127.0.0.1:${BASE + i}`;

export const ADMIN = { email: 'admin@test.local', password: 'admin-password' };
export const API = url(0);

function startS3(port) {
  const objects = new Map();
  const server = http.createServer((req, res) => {
    const { pathname, searchParams } = new URL(req.url, 'http://s3');
    const key = decodeURIComponent(pathname.split('/').slice(2).join('/'));
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      if (req.method === 'PUT') objects.set(key, { body, type: req.headers['content-type'] });
      else if (req.method === 'DELETE') objects.delete(key);
      else if (req.method === 'POST') for (const [, k] of body.toString().matchAll(/<Key>(.*?)<\/Key>/g)) objects.delete(k);
      else if (req.method === 'GET' && key) {
        const o = objects.get(key);
        res.writeHead(o ? 200 : 404, o ? { 'content-type': o.type } : {});
        return res.end(o?.body);
      } else if (req.method === 'GET') {
        const list = [...objects.keys()].filter((k) => k.startsWith(searchParams.get('prefix') || ''));
        res.writeHead(200, { 'content-type': 'application/xml' });
        return res.end(`<ListBucketResult>${list.map((k) => `<Contents><Key>${k}</Key></Contents>`).join('')}</ListBucketResult>`);
      }
      res.writeHead(200, { 'content-type': 'application/xml' });
      res.end(req.method === 'POST' ? '<DeleteResult/>' : '');
    });
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok({ server, objects })));
}

export async function startStack({ log = false } = {}) {
  const prefix = `rh_test_${process.pid}`;
  const s3 = await startS3(BASE + 9);
  const db = await mongoose.createConnection(MONGO, { serverSelectionTimeoutMS: 5000 }).asPromise();

  const env = {
    PATH: process.env.PATH,
    NODE_ENV: 'test',
    MONGODB_URI: MONGO,
    MONGODB_DB_PREFIX: prefix,
    JWT_SECRET: 'test-secret',
    INTERNAL_TOKEN: 'test-internal-token',
    ADMIN_EMAIL: ADMIN.email,
    ADMIN_PASSWORD: ADMIN.password,
    CLIENT_ORIGIN: '',
    S3_BUCKET: 'test-bucket',
    AWS_REGION: 'us-east-1',
    AWS_ACCESS_KEY_ID: 'test',
    AWS_SECRET_ACCESS_KEY: 'test',
    AWS_ENDPOINT_URL_S3: url(9),
    S3_PUBLIC_BASE_URL: `${url(9)}/test-bucket`,
    DISPLAY_POLL_SECONDS: '2',
    SUBSCRIPTION_CHECK_CRON: process.env.SUBSCRIPTION_CHECK_CRON || '* * * * * *', // every second
    GATEWAY_URL: url(0),
    AUTH_SERVICE_URL: url(1),
    RESTAURANT_SERVICE_URL: url(2),
    DISPLAY_SERVICE_URL: url(3),
    ACTIVITY_SERVICE_URL: url(4),
    MONITORING_SERVICE_URL: url(5),
  };
  const output = [];
  const children = new Map();
  const start = (name, extra = {}) => {
    const child = spawn(process.execPath, ['src/server.js'], {
      cwd: path.join(root, name),
      env: { ...env, ...extra, PORT: String(BASE + SERVICES.indexOf(name)) },
    });
    for (const s of [child.stdout, child.stderr])
      s.on('data', (d) => {
        output.push(String(d));
        if (log) process.stdout.write(d);
      });
    children.set(name, child);
    return child;
  };
  const stopOne = (name) =>
    new Promise((ok) => {
      const child = children.get(name);
      if (!child || child.exitCode !== null) return ok();
      child.once('exit', ok);
      child.kill('SIGTERM');
    });
  const ready = async () => {
    for (let i = 0; i < 150; i++) {
      const res = await fetch(`${API}/api/health`).catch(() => null);
      if (res?.ok) return;
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error(`services did not start:\n${output.join('')}`);
  };
  const stop = async () => {
    await Promise.all(SERVICES.map(stopOne));
    for (const d of ['auth', 'restaurants', 'activity']) await db.useDb(`${prefix}_${d}`).dropDatabase();
    await db.close();
    s3.server.close();
  };

  SERVICES.forEach((s) => start(s));
  try {
    await ready();
  } catch (err) {
    await stop();
    throw err;
  }
  return { stop, stopOne, start, ready, output, objects: s3.objects, data: db.useDb(`${prefix}_restaurants`).db, authData: db.useDb(`${prefix}_auth`).db };
}

/** A signed-in (or anonymous) API client. */
export class Client {
  cookie = '';
  async call(method, path, body) {
    const form = body instanceof FormData;
    const res = await fetch(`${API}/api${path}`, {
      method,
      headers: { cookie: this.cookie, ...(body && !form ? { 'content-type': 'application/json' } : {}) },
      body: body ? (form ? body : JSON.stringify(body)) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }
  async ok(method, path, body) {
    const r = await this.call(method, path, body);
    if (r.status >= 300) throw new Error(`${method} ${path} → ${r.status} ${r.body.error}`);
    return r.body;
  }
  async login({ email, password }) {
    await this.ok('POST', '/auth/login', { email, password });
    return this;
  }
}

/** Listens to a display's live stream, like a TV does. */
export async function openScreen(rid) {
  const ctrl = new AbortController();
  const res = await fetch(`${API}/api/display/${rid}/stream`, { signal: ctrl.signal });
  const events = [];
  const waiting = [];
  (async () => {
    let buf = '';
    for await (const chunk of res.body) {
      buf += Buffer.from(chunk);
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const data = buf.slice(0, i).match(/^data: (.*)$/m);
        buf = buf.slice(i + 2);
        if (data) events.push(JSON.parse(data[1]));
      }
      for (const check of [...waiting]) check();
    }
  })().catch(() => {});
  return {
    events,
    close: () => ctrl.abort(),
    /** Resolves with the first event (past or future) that matches. */
    until: (match, ms = 6000) =>
      new Promise((ok, fail) => {
        const timer = setTimeout(() => fail(new Error(`no matching display update; last: ${JSON.stringify(events.at(-1))}`)), ms);
        const check = () => {
          const e = events.find(match);
          if (!e) return;
          clearTimeout(timer);
          waiting.splice(waiting.indexOf(check), 1);
          ok(e);
        };
        waiting.push(check);
        check();
      }),
  };
}

export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
export function imageForm(bytes = PNG, name = 'photo.png', type = 'image/png') {
  const form = new FormData();
  form.append('image', new Blob([bytes], { type }), name);
  return form;
}
