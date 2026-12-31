import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import sharp from 'sharp';
import { getPage, publicFile } from '../lib/content.mjs';
import {
  alphaBounds,
  boxFromBounds,
  formatDeskBoxes,
  isolateElement,
  measureDesk,
  readDeskSpecs,
} from '../lib/desk-art.mjs';

const blockOf = async (slug, discriminant) =>
  (await getPage(slug)).blocks.find(
    (block) => block.discriminant === discriminant,
  ).value;

const desk = await blockOf('about/uses', 'desk');
const USES_SVG = publicFile(desk.image.src);
const CALLOUT_SVG = publicFile((await blockOf('about', 'callout')).image.src);

const render = async (svg) => {
  const { data, info } = await sharp(Buffer.from(svg))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

const tinySvg = (
  metadata,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100">
  <metadata id="desk-metadata">${JSON.stringify(metadata)}</metadata>
  <rect id="bg" width="200" height="100" fill="#111" />
  <g id="lamp" data-item="Lamp"><rect x="20" y="10" width="40" height="20" fill="#fff" /></g>
  <rect id="lamp-click-area" x="100" y="50" width="50" height="40" opacity="0" />
  <g id="plant" data-item="Plant"><rect x="160" y="0" width="10" height="10" fill="#0f0" /></g>
</svg>`;

const tinyMetadata = {
  canvas: { width: 200, height: 100 },
  hotspotSpecs: [
    { name: 'Lamp', refs: [{ id: 'lamp' }, { id: 'lamp-click-area' }] },
    { name: 'Plant', refs: [{ id: 'plant' }] },
  ],
};

test('readDeskSpecs reads hotspotSpecs and drops the plant', () => {
  const { canvas, specs } = readDeskSpecs(tinySvg(tinyMetadata));
  assert.deepEqual(canvas, { width: 200, height: 100 });
  assert.deepEqual(
    specs.map((spec) => spec.name),
    ['Lamp'],
  );
});

test('readDeskSpecs fails when the metadata is missing', () => {
  assert.throws(
    () => readDeskSpecs('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
    /desk-metadata/,
  );
});

test('isolateElement fails for an id the SVG does not have', () => {
  assert.throws(
    () => isolateElement(tinySvg(tinyMetadata), 'missing'),
    /no element with id "missing"/,
  );
});

test('alphaBounds finds the half-covered pixels', () => {
  const width = 4;
  const height = 3;
  const data = new Uint8Array(width * height * 4);
  data[(1 * width + 1) * 4 + 3] = 255;
  data[(2 * width + 2) * 4 + 3] = 128;
  data[(0 * width + 3) * 4 + 3] = 40;
  assert.deepEqual(alphaBounds({ data, width, height }), {
    x: 1,
    y: 1,
    width: 2,
    height: 2,
  });
});

test('boxFromBounds turns pixels into percent and applies a region', () => {
  const canvas = { width: 200, height: 100 };
  const bounds = { x: 20, y: 10, width: 40, height: 20 };
  assert.deepEqual(boxFromBounds(bounds, canvas), {
    x: 10,
    y: 10,
    width: 20,
    height: 20,
  });
  assert.deepEqual(boxFromBounds(bounds, canvas, [0.5, 0, 0.5, 0.5]), {
    x: 20,
    y: 10,
    width: 10,
    height: 10,
  });
});

test('boxFromBounds keeps a box that reaches the edge inside 100', () => {
  const box = boxFromBounds(
    { x: 48, y: 32, width: 1488, height: 992 },
    { width: 1536, height: 1024 },
  );
  assert.equal(box.x + box.width, 100);
  assert.equal(box.y + box.height, 100);
});

test('measureDesk fails when the render size differs from the metadata canvas', async () => {
  const half = async (svg) => {
    const { data, width, height } = await render(svg);
    return { data, width: width / 2, height };
  };
  await assert.rejects(
    measureDesk(tinySvg(tinyMetadata), half),
    /rendered at 100x100 but desk-metadata says 200x100/,
  );
});

test('measureDesk renders each part alone, hidden click areas included', async () => {
  assert.deepEqual(await measureDesk(tinySvg(tinyMetadata), render), [
    {
      name: 'Lamp',
      boxes: [
        { x: 10, y: 10, width: 20, height: 20 },
        { x: 50, y: 50, width: 25, height: 40 },
      ],
    },
  ]);
});

test('formatDeskBoxes prints the uses.yaml box format', () => {
  assert.equal(
    formatDeskBoxes([
      { name: 'Lamp', boxes: [{ x: 10, y: 10.5, width: 20, height: 20 }] },
    ]),
    `- name: "Lamp"
  boxes:
    - { x: 10, y: 10.5, width: 20, height: 20 }
`,
  );
});

test('the uses and callout desk SVGs are byte-identical', () => {
  assert.ok(readFileSync(USES_SVG).equals(readFileSync(CALLOUT_SVG)));
});

test('the desk SVG items match the uses.yaml items', async () => {
  const svg = readFileSync(USES_SVG, 'utf8');
  const { items } = desk;
  const fromSpecs = readDeskSpecs(svg).specs.map((spec) => spec.name);
  const fromParts = [
    ...new Set([...svg.matchAll(/data-item="([^"]+)"/g)].map((m) => m[1])),
  ].filter((name) => name !== 'Plant');
  const names = items.map((item) => item.name);
  assert.deepEqual(fromSpecs, names);
  assert.deepEqual(fromParts.sort(), [...names].sort());
});

test('every uses.yaml box matches the measured SVG bounds', async () => {
  const svg = readFileSync(USES_SVG, 'utf8');
  const { items } = desk;
  const measured = await measureDesk(svg, render);
  for (const [i, item] of items.entries()) {
    assert.equal(item.boxes.length, measured[i].boxes.length, item.name);
    for (const [b, box] of item.boxes.entries()) {
      for (const key of ['x', 'y', 'width', 'height']) {
        const drift = Math.abs(box[key] - measured[i].boxes[b][key]);
        assert.ok(
          drift <= 0.25,
          `${item.name} box ${b + 1} ${key} is ${box[key]}, measured ${measured[i].boxes[b][key]}`,
        );
      }
    }
  }
});
