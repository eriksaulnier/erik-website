// The plant is drawn in the art but is decoration, not a desk item.
const DECORATIONS = new Set(['Plant']);

export function readDeskSpecs(svg) {
  const match = svg.match(
    /<metadata id="desk-metadata">([\s\S]*?)<\/metadata>/,
  );
  if (!match) {
    throw new Error('Desk SVG has no <metadata id="desk-metadata"> element');
  }
  const { canvas, hotspotSpecs } = JSON.parse(match[1]);
  if (!canvas?.width || !canvas?.height || !hotspotSpecs?.length) {
    throw new Error('Desk metadata needs a canvas size and hotspotSpecs');
  }
  return {
    canvas,
    specs: hotspotSpecs.filter((spec) => !DECORATIONS.has(spec.name)),
  };
}

// Click areas carry opacity 0, so the target is forced opaque to give it pixels to measure.
export function isolateElement(svg, id) {
  if (!/^[A-Za-z][\w-]*$/.test(id)) {
    throw new Error(`Desk SVG id "${id}" is not a plain CSS id`);
  }
  if (!svg.includes(`id="${id}"`)) {
    throw new Error(`Desk SVG has no element with id "${id}"`);
  }
  const style = `<style>*{visibility:hidden!important}clipPath *,mask *,#${id},#${id} *{visibility:visible!important}#${id}{opacity:1!important}</style>`;
  return svg.replace(/<svg\b[^>]*>/, (tag) => `${tag}${style}`);
}

// Half coverage marks the shape's edge, so anti-aliased fringe does not widen the box.
export function alphaBounds({ data, width, height }) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 128) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return null;
  return { x: left, y: top, width: right + 1 - left, height: bottom + 1 - top };
}

const round = (value) => Math.round(value * 100) / 100;

// Width and height come from the rounded edges, so a box at the edge never sums past 100.
export function boxFromBounds(bounds, canvas, region = [0, 0, 1, 1]) {
  const [rx, ry, rw, rh] = region;
  const left = bounds.x + rx * bounds.width;
  const top = bounds.y + ry * bounds.height;
  const x = round((left / canvas.width) * 100);
  const y = round((top / canvas.height) * 100);
  const right = round(((left + rw * bounds.width) / canvas.width) * 100);
  const bottom = round(((top + rh * bounds.height) / canvas.height) * 100);
  return { x, y, width: round(right - x), height: round(bottom - y) };
}

// render takes an SVG string and resolves to RGBA pixels: { data, width, height }.
export async function measureDesk(svg, render) {
  const { canvas, specs } = readDeskSpecs(svg);
  const items = [];
  for (const spec of specs) {
    const boxes = [];
    for (const ref of spec.refs) {
      const pixels = await render(isolateElement(svg, ref.id));
      if (pixels.width !== canvas.width || pixels.height !== canvas.height) {
        throw new Error(
          `Desk SVG rendered at ${pixels.width}x${pixels.height} but desk-metadata says ${canvas.width}x${canvas.height}. Make the <svg> width and height match the metadata canvas`,
        );
      }
      const bounds = alphaBounds(pixels);
      if (!bounds) {
        throw new Error(`${spec.name}: element "${ref.id}" draws nothing`);
      }
      boxes.push(boxFromBounds(bounds, canvas, ref.region));
    }
    items.push({ name: spec.name, boxes });
  }
  return items;
}

export function formatDeskBoxes(items) {
  return items
    .map(
      ({ name, boxes }) =>
        `- name: ${JSON.stringify(name)}\n  boxes:\n${boxes
          .map(
            ({ x, y, width, height }) =>
              `    - { x: ${x}, y: ${y}, width: ${width}, height: ${height} }\n`,
          )
          .join('')}`,
    )
    .join('');
}
