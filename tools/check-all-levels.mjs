// Build step: every listed level must exist, pass, and match its index entry.
import { readFileSync } from 'node:fs';
import { checkIndex, checkLevel } from './level-rules.mjs';

const read = (name) => JSON.parse(readFileSync(new URL(`../levels/${name}.json`, import.meta.url), 'utf8'));
const index = read('index');
const bad = checkIndex(index).map((p) => `index.json ${p}`);
if (!bad.length)
  for (const e of index.levels) {
    try {
      const level = read(e.id);
      bad.push(...checkLevel(level, e.id).map((p) => `${e.id}.json ${p}`));
      if (level.name?.en !== e.name.en || level.name?.zh !== e.name.zh) bad.push(`${e.id}.json name: differs from index.json`);
    } catch (err) {
      bad.push(`${e.id}.json ${err.message}`);
    }
  }
if (bad.length) {
  console.log(bad.join('\n'));
  process.exit(1);
}
console.log(`ok: ${index.levels.length} levels`);
