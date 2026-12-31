import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  getGlobal,
  getHome,
  getPage,
  listPageSlugs,
  listProjects,
  isPublicFile,
  publicFile,
} from '../lib/content.mjs';
import { decodeEmail } from '../lib/email.mjs';
import { resolveImages } from '../lib/images.mjs';

test('listPageSlugs returns every published page, including nested slugs', async () => {
  assert.deepEqual((await listPageSlugs()).sort(), ['about', 'about/uses']);
});

test('getPage returns null for a page that does not exist', async () => {
  assert.equal(await getPage('nope'), null);
});

test('getPage turns Markdoc bodies into plain JSON trees', async () => {
  const page = await getPage('about');
  const body = page.blocks[0].value.body;
  assert.ok(Array.isArray(body));
  assert.deepEqual(JSON.parse(JSON.stringify(body)), body);
});

test('uses page loads a desk block and a software block', async () => {
  const { blocks } = await getPage('about/uses');
  assert.deepEqual(
    blocks.map((b) => b.discriminant),
    ['desk', 'software'],
  );
  const { items } = blocks[0].value;
  assert.equal(items.length, 20);
  assert.equal(items[0].name, 'Desktop PC');
  assert.equal(
    items.find((i) => i.name === 'Vanatoo Transparent Zero').boxes.length,
    2,
  );
  assert.equal(blocks[1].value.categories.length, 8);
});

test('listProjects with featuredOnly drops unfeatured projects and sorts newest first', async () => {
  const all = await listProjects();
  const featured = await listProjects({ featuredOnly: true });
  assert.equal(all.length, 7);
  assert.equal(featured.length, 2);
  assert.ok(!all.some((p) => p.draft));
  const dates = featured.map((p) => p.publish_date);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('home and global singletons load', async () => {
  assert.ok((await getHome()).typed_words.length > 0);
  assert.equal(
    (await getGlobal()).thumbnail.src,
    '/images/site/thumbnail/src.png',
  );
});

test('getGlobal exposes only the encoded footer email', async () => {
  const { email } = (await getGlobal()).footer;
  assert.notEqual(email, 'hello@eriksaulnier.com');
  assert.ok(!email.includes('@'));
  assert.equal(decodeEmail(email), 'hello@eriksaulnier.com');
});

test('about page ends with a callout that links to the uses page', async () => {
  const { blocks } = await getPage('about');
  const callout = blocks.at(-1);
  assert.equal(callout.discriminant, 'callout');
  assert.equal(callout.value.link, '/about/uses');
  assert.ok(callout.value.title);
  const resolved = await resolveImages(callout.value.image, 'pages/about');
  assert.ok(resolved.width > 0);
});

test('uses page software has logos for Ghostty, Zen and Claude Code', async () => {
  const { blocks } = await getPage('about/uses');
  const items = blocks[1].value.categories.flatMap((c) => c.items);
  for (const name of ['Ghostty', 'Zen', 'Claude Code']) {
    const item = items.find((i) => i.name === name);
    assert.match(item.logo, /^\/images\/pages\/about\/uses\/.+\.svg$/, name);
  }
});

test('publicFile resolves a root-relative path inside public/', () => {
  assert.equal(
    publicFile('/images/logo.svg'),
    join(process.cwd(), 'public', 'images', 'logo.svg'),
  );
});

test('publicFile rejects a path that is not root-relative', () => {
  assert.throws(
    () => publicFile('images/logo.svg'),
    /images\/logo\.svg must start with \//,
  );
});

test('publicFile rejects a protocol-relative path', () => {
  assert.throws(
    () => publicFile('//cdn.example.com/logo.svg'),
    /\/\/cdn\.example\.com\/logo\.svg loads from another host/,
  );
});

test('isPublicFile is false for a folder in public/', () => {
  assert.equal(isPublicFile('/images'), false);
  assert.equal(isPublicFile('/images/'), false);
});

test('publicFile rejects public/ itself', () => {
  assert.throws(() => publicFile('/'), /\/ does not name a file in public\//);
  assert.throws(
    () => publicFile('/images/..'),
    /\/images\/\.\. does not name a file in public\//,
  );
});

test('publicFile rejects a path that escapes public/', () => {
  assert.throws(
    () => publicFile('/../package.json'),
    /\/\.\.\/package\.json resolves outside public\//,
  );
});
