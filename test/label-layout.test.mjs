import assert from 'node:assert/strict';
import { test } from 'node:test';
import { labelAlphas } from '../components/splash/label-layout.mjs';

const box = (x, y, w = 80, h = 12) => ({ x, y, w, h });

test('labels that are far apart keep full strength', () => {
  assert.deepEqual(labelAlphas([box(0, 0), box(300, 200)], null), [1, 1]);
});

test('a label under a higher-priority label disappears', () => {
  const [first, second] = labelAlphas([box(100, 100), box(120, 104)], null);
  assert.equal(first, 1);
  assert.equal(second, 0);
});

test('a nearby label fades in proportion to the gap', () => {
  const [, near] = labelAlphas([box(0, 0), box(0, 12 + 7)], null);
  assert.ok(near > 0 && near < 1, `alpha ${near}`);
  const [, nearer] = labelAlphas([box(0, 0), box(0, 12 + 3)], null);
  assert.ok(nearer < near);
});

test('a label hidden by a higher one does not hide the labels below it', () => {
  const alphas = labelAlphas(
    [box(100, 100), box(100, 100), box(100, 130)],
    null,
  );
  assert.deepEqual(alphas, [1, 0, 1]);
});

test('no label is drawn over the heading', () => {
  const heading = { x: 200, y: 200, w: 400, h: 100 };
  const [inside, clear] = labelAlphas([box(300, 240), box(300, 20)], heading);
  assert.equal(inside, 0);
  assert.equal(clear, 1);
});
