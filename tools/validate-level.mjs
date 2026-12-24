#!/usr/bin/env node
// Usage: node tools/validate-level.mjs levels/<id>.json
// Prints "ok" and exits 0, or names every problem and exits 1.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { checkLevel } from './level-rules.mjs';

const fail = (lines) => {
  for (const line of lines) console.log(line);
  process.exit(1);
};

const file = process.argv[2];
if (!file || process.argv.length > 3) fail(['usage: node tools/validate-level.mjs levels/<id>.json']);
if (!file.endsWith('.json')) fail([`${file}: the file name must end with .json`]);

let raw;
try {
  raw = readFileSync(file, 'utf8');
} catch (e) {
  fail([`${file}: cannot be read (${e.code ?? e.message})`]);
}
let data;
try {
  data = JSON.parse(raw);
} catch (e) {
  fail([`${file}: is not valid JSON (${e.message})`]);
}
const problems = checkLevel(data, basename(file, '.json'));
if (problems.length) fail(problems);
console.log('ok');
