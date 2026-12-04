import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  boxesToImageRects,
  filterSoftware,
  sortBoxesByArea,
  validateDesk,
  validateSoftware,
} from '../lib/uses.mjs';

test('validateDesk accepts a valid desk', () => {
  const desk = {
    items: [
      {
        name: 'PC',
        boxes: [{ x: 10, y: 10, width: 20, height: 20 }],
      },
    ],
  };
  assert.doesNotThrow(() => validateDesk(desk, 'about/uses'));
});

test('validateDesk rejects a desk with no items', () => {
  assert.throws(
    () => validateDesk({ items: [] }, 'about/uses'),
    /about\/uses.*at least one item/,
  );
});

test('validateDesk rejects an item with no name', () => {
  const desk = {
    items: [
      {
        name: '',
        boxes: [{ x: 10, y: 10, width: 20, height: 20 }],
      },
    ],
  };
  assert.throws(
    () => validateDesk(desk, 'about/uses'),
    /item 1.*about\/uses.*has no name/,
  );
});

test('validateDesk rejects an item with no boxes', () => {
  const desk = {
    items: [{ name: 'Speakers', boxes: [] }],
  };
  assert.throws(() => validateDesk(desk, 'about/uses'), /Speakers.*box/);
});

test('validateDesk rejects a box past the right edge', () => {
  const desk = {
    items: [
      {
        name: 'Speakers',
        boxes: [{ x: 95, y: 0, width: 10, height: 10 }],
      },
    ],
  };
  assert.throws(
    () => validateDesk(desk, 'about/uses'),
    /Speakers.*outside the image/,
  );
});

test('validateDesk rejects a box past the bottom edge', () => {
  const desk = {
    items: [
      {
        name: 'Chair',
        boxes: [{ x: 0, y: 80, width: 10, height: 25 }],
      },
    ],
  };
  assert.throws(
    () => validateDesk(desk, 'about/uses'),
    /Chair.*outside the image/,
  );
});

test('validateDesk rejects a missing or negative value', () => {
  assert.throws(
    () =>
      validateDesk(
        {
          items: [
            {
              name: 'Mouse',
              boxes: [{ x: -1, y: 10, width: 10, height: 10 }],
            },
          ],
        },
        'about/uses',
      ),
    /Mouse.*outside the image/,
  );

  assert.throws(
    () =>
      validateDesk(
        {
          items: [
            {
              name: 'Mouse',
              boxes: [{ x: 10, y: 10, width: 10 }],
            },
          ],
        },
        'about/uses',
      ),
    /Mouse.*missing height/,
  );
});

test('filterSoftware keeps everything for both', () => {
  const categories = [
    {
      label: 'Terminal',
      items: [
        { name: 'Ghostty', platforms: ['macos'] },
        { name: 'Windows Terminal', platforms: ['windows'] },
      ],
    },
    {
      label: 'Apps',
      items: [{ name: 'Obsidian', platforms: ['windows'] }],
    },
  ];
  assert.deepEqual(filterSoftware(categories, 'both'), categories);
});

test('filterSoftware drops items and empty categories', () => {
  const mac = { name: 'Ghostty', platforms: ['macos'] };
  const win = { name: 'Windows Terminal', platforms: ['windows'] };
  const categories = [
    { label: 'Terminal', items: [mac, win] },
    { label: 'Apps', items: [win] },
  ];
  assert.deepEqual(filterSoftware(categories, 'macos'), [
    { label: 'Terminal', items: [mac] },
  ]);
});

test('filterSoftware does not mutate input', () => {
  const categories = [
    {
      label: 'Terminal',
      items: [
        { name: 'Ghostty', platforms: ['macos'] },
        { name: 'Windows Terminal', platforms: ['windows'] },
      ],
    },
    {
      label: 'Apps',
      items: [{ name: 'Obsidian', platforms: ['windows'] }],
    },
  ];
  const snapshot = structuredClone(categories);
  filterSoftware(categories, 'macos');
  assert.deepEqual(categories, snapshot);
});

test('sortBoxesByArea puts small boxes last and marks first boxes', () => {
  const firstItem = {
    name: 'Speakers',
    boxes: [
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 20, y: 0, width: 20, height: 20 },
    ],
  };
  const secondItem = {
    name: 'Mouse',
    boxes: [{ x: 50, y: 50, width: 5, height: 10 }],
  };
  const result = sortBoxesByArea([firstItem, secondItem]);

  assert.deepEqual(
    result.map((entry) => entry.box.width * entry.box.height),
    [400, 100, 50],
  );
  assert.deepEqual(
    result.map((entry) => ({ index: entry.index, first: entry.first })),
    [
      { index: 0, first: false },
      { index: 0, first: true },
      { index: 1, first: true },
    ],
  );
  assert.equal(result[0].item, firstItem);
  assert.equal(result[1].item, firstItem);
  assert.equal(result[2].item, secondItem);
});

test('boxesToImageRects turns percent boxes into image units, one per box', () => {
  assert.deepEqual(
    boxesToImageRects(
      [
        { x: 25, y: 10, width: 5, height: 20 },
        { x: 70, y: 10, width: 5, height: 20 },
      ],
      1200,
      600,
    ),
    [
      { x: 300, y: 60, width: 60, height: 120 },
      { x: 840, y: 60, width: 60, height: 120 },
    ],
  );
});

const softwareWithLogo = (logo) => ({
  categories: [{ label: 'Terminal', items: [{ name: 'Ghostty', logo }] }],
});

test('validateSoftware rejects a logo file that does not exist', () => {
  assert.throws(
    () =>
      validateSoftware(
        softwareWithLogo('/images/missing.svg'),
        'pages/about/uses',
        () => false,
      ),
    /Ghostty in pages\/about\/uses: logo not found: \/images\/missing\.svg/,
  );
});

test('validateSoftware accepts items with no logo or a logo that exists', () => {
  validateSoftware(softwareWithLogo(''), 'pages/about/uses', () => false);
  validateSoftware(
    softwareWithLogo('/images/ghostty.svg'),
    'pages/about/uses',
    () => true,
  );
});

test('validateSoftware rejects a logo path that is not root-relative', () => {
  assert.throws(
    () =>
      validateSoftware(
        softwareWithLogo('images/ghostty.svg'),
        'pages/about/uses',
        () => true,
      ),
    /Ghostty in pages\/about\/uses: logo must start with \/: images\/ghostty\.svg/,
  );
});
