import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  boxesToImageRects,
  filterSoftware,
  orderHotspots,
  outlinePath,
  unionLoops,
  validateDesk,
  validateSoftware,
} from '../lib/uses.mjs';

test('validateDesk accepts a valid desk', () => {
  const desk = {
    image: { src: '/images/desk.svg' },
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

test('orderHotspots keeps item order and layers smaller boxes on top', () => {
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
  const result = orderHotspots([firstItem, secondItem]);

  assert.deepEqual(
    result.map(({ index, boxIndex, first, box, layer }) => ({
      index,
      boxIndex,
      first,
      area: box.width * box.height,
      layer,
    })),
    [
      { index: 0, boxIndex: 0, first: true, area: 100, layer: 2 },
      { index: 0, boxIndex: 1, first: false, area: 400, layer: 1 },
      { index: 1, boxIndex: 0, first: true, area: 50, layer: 3 },
    ],
  );
  assert.equal(result[0].item, firstItem);
  assert.equal(result[2].item, secondItem);
});

test('orderHotspots gives equal boxes their own layers in item order', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const result = orderHotspots([
    { name: 'A', boxes: [box] },
    { name: 'B', boxes: [box] },
  ]);
  assert.deepEqual(
    result.map((entry) => entry.layer),
    [1, 2],
  );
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

const deskWith = (overrides) => ({
  image: { src: '/images/desk.svg' },
  items: [{ name: 'PC', boxes: [{ x: 10, y: 10, width: 20, height: 20 }] }],
  ...overrides,
});

test('validateDesk rejects a desk with no image', () => {
  assert.throws(
    () => validateDesk(deskWith({ image: { src: '' } }), 'about/uses'),
    /Desk in about\/uses needs an image/,
  );
  assert.throws(
    () => validateDesk(deskWith({ image: undefined }), 'about/uses'),
    /Desk in about\/uses needs an image/,
  );
});

test('validateDesk rejects two items with the same name', () => {
  const box = { x: 10, y: 10, width: 20, height: 20 };
  const desk = deskWith({
    items: [
      { name: 'Mouse', boxes: [box] },
      { name: 'PC', boxes: [box] },
      { name: 'Mouse', boxes: [box] },
    ],
  });
  assert.throws(
    () => validateDesk(desk, 'about/uses'),
    /Desk item 3 \(Mouse\) in about\/uses: has the same name as item 1/,
  );
});

const rect = (x, y, width, height) => ({ x, y, width, height });

test('unionLoops traces one box as one clockwise loop', () => {
  assert.deepEqual(unionLoops([rect(0, 0, 10, 5)]), [
    [
      [0, 0],
      [10, 0],
      [10, 5],
      [0, 5],
    ],
  ]);
});

test('unionLoops merges overlapping boxes into one outline', () => {
  const loops = unionLoops([rect(0, 0, 10, 10), rect(5, 5, 10, 10)]);
  assert.equal(loops.length, 1);
  assert.deepEqual(loops[0], [
    [0, 0],
    [10, 0],
    [10, 5],
    [15, 5],
    [15, 15],
    [5, 15],
    [5, 10],
    [0, 10],
  ]);
});

test('unionLoops merges boxes that only share an edge', () => {
  const loops = unionLoops([rect(0, 0, 10, 10), rect(10, 0, 10, 10)]);
  assert.deepEqual(loops, [
    [
      [0, 0],
      [20, 0],
      [20, 10],
      [0, 10],
    ],
  ]);
});

test('unionLoops keeps separate boxes as separate loops', () => {
  assert.equal(unionLoops([rect(0, 0, 10, 10), rect(30, 0, 10, 10)]).length, 2);
});

test('outlinePath pads each box and rounds every corner', () => {
  const d = outlinePath([rect(10, 10, 20, 10)], { pad: 2, radius: 3 });
  assert.equal(d.match(/M/g).length, 1);
  assert.equal(d.match(/Q/g).length, 4);
  assert.match(d, /^M11 8 /);
  assert.match(d, /Z$/);
});

test('outlinePath shrinks the radius to fit a short edge', () => {
  const d = outlinePath([rect(0, 0, 4, 40)], { radius: 10 });
  assert.match(d, /^M2 0 /);
});

test('unionLoops merges edge-sharing boxes despite scaling drift', () => {
  const rects = boxesToImageRects(
    [
      { x: 0.1, y: 10, width: 0.5, height: 10 },
      { x: 0.6, y: 10, width: 10, height: 10 },
    ],
    1536,
    1024,
  );
  assert.equal(unionLoops(rects).length, 1);
});

const subpaths = (d) => d.match(/M/g).length;
const corners = (d) => d.match(/Q/g).length;

test('outlinePath draws overlapping boxes as one outline', () => {
  const d = outlinePath([rect(0, 0, 10, 10), rect(5, 5, 10, 10)], {
    radius: 1,
  });
  assert.equal(subpaths(d), 1);
  assert.equal(corners(d), 8);
});

test('outlinePath draws separate boxes as separate subpaths', () => {
  const d = outlinePath([rect(0, 0, 10, 10), rect(30, 0, 10, 10)], {
    radius: 1,
  });
  assert.equal(subpaths(d), 2);
  assert.equal(corners(d), 8);
});

test('outlinePath bridges a gap smaller than twice the pad', () => {
  const boxes = [rect(0, 0, 10, 10), rect(13, 0, 10, 10)];
  assert.equal(subpaths(outlinePath(boxes)), 2);
  const d = outlinePath(boxes, { pad: 2 });
  assert.equal(subpaths(d), 1);
  assert.match(d, /^M-2 -2 /);
});

test('outlinePath draws a ring of boxes as an outer and an inner loop', () => {
  const ring = [
    rect(0, 0, 30, 10),
    rect(0, 20, 30, 10),
    rect(0, 10, 10, 10),
    rect(20, 10, 10, 10),
  ];
  const d = outlinePath(ring);
  assert.equal(subpaths(d), 2);
  assert.equal(corners(d), 8);
  assert.match(d, /M0 0 /);
  assert.match(d, /M10 10 /);
});
