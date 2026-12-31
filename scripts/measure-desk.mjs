// Usage: node scripts/measure-desk.mjs [path/to/desk.svg]
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { getPage, publicFile } from '../lib/content.mjs';
import { formatDeskBoxes, measureDesk } from '../lib/desk-art.mjs';

const deskImage = async () => {
  const desk = (await getPage('about/uses')).blocks.find(
    (block) => block.discriminant === 'desk',
  );
  return publicFile(desk.value.image.src);
};

const path = process.argv[2] ?? (await deskImage());

const render = async (svg) => {
  const { data, info } = await sharp(Buffer.from(svg))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

const items = await measureDesk(readFileSync(path, 'utf8'), render);
process.stdout.write(formatDeskBoxes(items));
