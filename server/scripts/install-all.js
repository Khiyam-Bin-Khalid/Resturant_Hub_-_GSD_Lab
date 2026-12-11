/** Installs the dependencies of every microservice (each is an independent npm project). */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../services');
for (const name of fs.readdirSync(dir)) {
  if (!fs.existsSync(path.join(dir, name, 'package.json'))) continue;
  console.log(`\n▶ ${name}`);
  execSync('npm install --no-fund --no-audit', { cwd: path.join(dir, name), stdio: 'inherit' });
}
