import assert from 'node:assert/strict';
import { test } from 'node:test';
import Markdoc from '@markdoc/markdoc';
import { markdocConfig } from '../lib/markdoc-config.mjs';

const findTag = (nodes, name) => {
  for (const node of nodes) {
    if (node?.name === name) return node;
    const found = node?.children && findTag(node.children, name);
    if (found) return found;
  }
  return null;
};

test('an inline image tag renders as an Image with its attributes', () => {
  const ast = Markdoc.parse(
    'Before {% image src="/images/x.png" alt="y" /%} after.',
  );
  const tree = Markdoc.transform(ast.children, markdocConfig);
  const image = findTag(tree, 'Image');
  assert.ok(image, 'no Image tag in the tree');
  assert.equal(image.$$mdtype, 'Tag');
  assert.deepEqual({ ...image.attributes }, { src: '/images/x.png', alt: 'y' });
  assert.deepEqual(image.children, []);
});
