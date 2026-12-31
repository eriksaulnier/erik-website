import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';

const require = createRequire(import.meta.url);

const contentFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return contentFiles(path);
    return /\.(ya?ml|json)$/.test(entry.name) ? [path] : [];
  });

// components/icon.js picks the family from the first two letters, so a typo only shows as a blank icon.
test('every icon name in content exists in react-icons', () => {
  const missing = [];
  let checked = 0;
  for (const path of contentFiles('content')) {
    const text = readFileSync(path, 'utf8');
    for (const [, name] of text.matchAll(
      /["']?icon["']?\s*:\s*["']?([A-Za-z0-9]+)/g,
    )) {
      const family = name.slice(0, 2).toLowerCase();
      checked += 1;
      if (!require(`react-icons/${family}/index.js`)[name]) {
        missing.push(`${name} in ${path}`);
      }
    }
  }
  assert.ok(checked > 0, 'found no icon names in content');
  assert.deepEqual(missing, []);
});
