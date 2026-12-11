import os from 'node:os';
import fs from 'node:fs';
import { pingDB } from '../config/db.js';
import { pingStorage } from '../config/cloudinary.js';

/**
 * Lightweight host monitoring: samples real CPU and memory of the machine
 * (the cloud VM when deployed) every 30 s and keeps the last 60 minutes.
 * Health checks (database + object storage) run every minute to compute availability.
 */
const SAMPLE_MS = 30_000;
const MAX_SAMPLES = 120;

const samples = [];
const healthHistory = []; // { at, ok }
let lastHealth = null;
let prevCpu = cpuTimes();

function cpuTimes() {
  let idle = 0;
  let total = 0;
  for (const c of os.cpus()) {
    for (const v of Object.values(c.times)) total += v;
    idle += c.times.idle;
  }
  return { idle, total };
}

// Container-aware memory (cgroup v2) when running inside Docker, host memory otherwise.
function memoryUsage() {
  try {
    const max = fs.readFileSync('/sys/fs/cgroup/memory.max', 'utf8').trim();
    const cur = Number(fs.readFileSync('/sys/fs/cgroup/memory.current', 'utf8').trim());
    if (max !== 'max') {
      const total = Number(max);
      return { used: cur, total, percent: (cur / total) * 100, scope: 'container' };
    }
  } catch {
    /* not in a limited cgroup */
  }
  const total = os.totalmem();
  const used = total - os.freemem();
  return { used, total, percent: (used / total) * 100, scope: 'host' };
}

function takeSample() {
  const now = cpuTimes();
  const idle = now.idle - prevCpu.idle;
  const total = now.total - prevCpu.total;
  prevCpu = now;
  const cpu = total > 0 ? (1 - idle / total) * 100 : 0;
  const mem = memoryUsage();
  samples.push({ at: new Date().toISOString(), cpu: round(cpu), memory: round(mem.percent) });
  if (samples.length > MAX_SAMPLES) samples.shift();
}

export async function runHealthChecks() {
  const check = async (fn) => {
    try {
      return { ok: true, latencyMs: await fn() };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };
  const [database, storage] = await Promise.all([check(pingDB), check(pingStorage)]);
  lastHealth = { at: new Date().toISOString(), api: { ok: true }, database, storage };
  healthHistory.push({ at: Date.now(), ok: database.ok && storage.ok });
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  while (healthHistory.length && healthHistory[0].at < dayAgo) healthHistory.shift();
  return lastHealth;
}

export function startMonitoring() {
  setTimeout(takeSample, 1000).unref();
  setInterval(takeSample, SAMPLE_MS).unref();
  setTimeout(() => runHealthChecks().catch(() => {}), 3000).unref();
  setInterval(() => runHealthChecks().catch(() => {}), 60_000).unref();
}

export function getMetrics() {
  const mem = memoryUsage();
  const ok = healthHistory.filter((h) => h.ok).length;
  return {
    host: {
      hostname: os.hostname(),
      platform: `${os.type()} ${os.release()}`,
      arch: os.arch(),
      cpus: os.cpus().length,
      cpuModel: os.cpus()[0]?.model || '',
      loadAvg: os.loadavg().map(round),
      uptimeSeconds: Math.round(os.uptime()),
      inContainer: fs.existsSync('/.dockerenv'),
    },
    process: {
      uptimeSeconds: Math.round(process.uptime()),
      rssBytes: process.memoryUsage().rss,
      node: process.version,
    },
    memory: { ...mem, percent: round(mem.percent) },
    current: samples.at(-1) || null,
    samples,
    health: lastHealth,
    availability: healthHistory.length ? round((ok / healthHistory.length) * 100, 2) : null,
    healthChecks: healthHistory.length,
  };
}

function round(n, d = 1) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}
