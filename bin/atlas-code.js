#!/usr/bin/env node
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distEntry = path.resolve(__dirname, '../dist/index.js');
const srcEntry = path.resolve(__dirname, '../src/index.ts');

let child;
if (fs.existsSync(distEntry)) {
  child = spawn('node', [distEntry, ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: process.env,
  });
} else {
  child = spawn('npx', ['tsx', srcEntry, ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: process.env,
  });
}

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
