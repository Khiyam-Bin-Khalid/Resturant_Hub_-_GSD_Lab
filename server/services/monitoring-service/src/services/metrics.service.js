import os from 'node:os';
import fs from 'node:fs';
import { env } from '../config/env.js';

/**
 * Host monitoring: samples real CPU and memory of the machine (the cloud VM when deployed)
 * every 30 s and keeps the last 60 minutes.
 */
const SAMPLE_MS = 30_000;
const MAX_SAMPLES = 120;
const samples = [];
let prevCpu = cpuTimes();

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

function cpuTimes() {
  let idle = 0;
  let total = 0;
  for (const c of os.cpus()) {
    for (const v of Object.values(c.times)) total += v;
    idle += c.times.idle;
  }
  return { idle, total };
}

/** Host memory (METRICS_SCOPE=host), or this container's cgroup limit when one is set. */
function memoryUsage() {
  if (env.metricsScope !== 'host') {
    try {
      const max = fs.readFileSync('/sys/fs/cgroup/memory.max', 'utf8').trim();
      const cur = Number(fs.readFileSync('/sys/fs/cgroup/memory.current', 'utf8').trim());
      if (max !== 'max') return { used: cur, total: Number(max), percent: (cur / Number(max)) * 100, scope: 'container' };
    } catch {
      /* not in a limited cgroup */
    }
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
  samples.push({ at: new Date().toISOString(), cpu: round(cpu), memory: round(memoryUsage().percent) });
  if (samples.length > MAX_SAMPLES) samples.shift();
}

export function startSampling() {
  setTimeout(takeSample, 1000).unref();
  setInterval(takeSample, SAMPLE_MS).unref();
}

export function getHostMetrics() {
  const mem = memoryUsage();
  return {
    host: {
      hostname: os.hostname(),
      platform: `${os.type()} ${os.release()}`,
      arch: os.arch(),
      cpus: os.cpus().length,
      cpuModel: os.cpus()[0]?.model || '',
      loadAvg: os.loadavg().map((n) => round(n)),
      uptimeSeconds: Math.round(os.uptime()),
      inContainer: fs.existsSync('/.dockerenv'),
    },
    process: { uptimeSeconds: Math.round(process.uptime()), rssBytes: process.memoryUsage().rss, node: process.version },
    memory: { ...mem, percent: round(mem.percent) },
    current: samples.at(-1) || null,
    samples,
  };
}
