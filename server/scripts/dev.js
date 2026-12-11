/**
 * Runs every microservice locally with one command, each with a coloured name prefix.
 * Each service is an independent npm project: run `npm run install:all` first.
 *   npm run dev              # with --watch (restart a service when its code changes)
 *   npm start                # without watch
 * The React dev server (client: npm run dev) proxies /api to the gateway on :8000.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const watch = !process.argv.includes('--no-watch');

const SERVICES = [
  ['auth-service', 33],
  ['restaurant-service', 32],
  ['display-service', 36],
  ['activity-service', 35],
  ['monitoring-service', 34],
  ['gateway', 93],
];
const width = Math.max(...SERVICES.map(([n]) => n.length));

const children = SERVICES.map(([name, color]) => {
  const args = [...(watch ? ['--watch', '--watch-path', 'src'] : []), 'src/server.js'];
  const child = spawn(process.execPath, args, { cwd: path.join(root, 'services', name), env: process.env });
  const tag = `\x1b[${color}m${name.padEnd(width)}\x1b[0m │ `;
  const pipe = (stream, out) => {
    let buf = '';
    stream.on('data', (d) => {
      buf += d;
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const l of lines) out.write(tag + l + '\n');
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code, sig) => console.log(`${tag}exited (${sig || code})`));
  return child;
});

const stop = () => {
  for (const c of children) c.kill('SIGTERM');
  setTimeout(() => process.exit(0), 1500).unref();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
