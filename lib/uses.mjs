const BOX_KEYS = ['x', 'y', 'width', 'height'];

function boxProblem(box, i) {
  for (const key of BOX_KEYS) {
    if (typeof box?.[key] !== 'number' || Number.isNaN(box[key])) {
      return `box ${i} is missing ${key}`;
    }
  }
  const { x, y, width, height } = box;
  if (x < 0 || y < 0 || width <= 0 || height <= 0) {
    return `box ${i} falls outside the image`;
  }
  if (x + width > 100 || y + height > 100) {
    return `box ${i} falls outside the image`;
  }
  return null;
}

function itemProblem(item) {
  if (!item?.name) return 'has no name';
  if (!item.boxes?.length) return 'needs at least one box';
  for (const [i, box] of item.boxes.entries()) {
    const problem = boxProblem(box, i + 1);
    if (problem) return problem;
  }
  return null;
}

// Boxes are percentages of the image, so a bad one would sit off the graphic with no error.
export function validateDesk(desk, label) {
  if (!desk?.items?.length) {
    throw new Error(`Desk in ${label} needs at least one item`);
  }
  const seen = new Map();
  for (const [i, item] of desk.items.entries()) {
    const problem =
      itemProblem(item) ??
      (seen.has(item.name)
        ? `has the same name as item ${seen.get(item.name)}`
        : null);
    if (problem) {
      throw new Error(
        `Desk item ${i + 1} (${item?.name || 'unnamed'}) in ${label}: ${problem}`,
      );
    }
    seen.set(item.name, i + 1);
  }
  if (!desk.image?.src) {
    throw new Error(`Desk in ${label} needs an image`);
  }
}

// A logo renders as a CSS mask, so a wrong path shows an empty tile with no error.
export function validateSoftware(software, label, exists) {
  for (const item of (software?.categories ?? []).flatMap((c) => c.items)) {
    if (item.logo && !item.logo.startsWith('/')) {
      throw new Error(
        `${item.name} in ${label}: logo must start with /: ${item.logo}`,
      );
    }
    if (item.logo && !exists(item.logo)) {
      throw new Error(`${item.name} in ${label}: logo not found: ${item.logo}`);
    }
  }
}

export function filterSoftware(categories, platform) {
  if (platform === 'both') return categories;
  return categories
    .map((category) => ({
      ...category,
      items: category.items.filter((item) =>
        item.platforms?.includes(platform),
      ),
    }))
    .filter((category) => category.items.length > 0);
}

// Buttons stay in item order so Tab follows the list.
// A smaller box gets a higher layer so a part drawn over a larger one stays clickable.
export function orderHotspots(items) {
  const entries = items.flatMap((item, index) =>
    item.boxes.map((box, boxIndex) => ({
      item,
      index,
      boxIndex,
      box,
      first: boxIndex === 0,
    })),
  );
  const byArea = entries
    .map((entry, order) => ({
      order,
      area: entry.box.width * entry.box.height,
    }))
    .sort((a, b) => b.area - a.area || a.order - b.order);
  for (const [rank, { order }] of byArea.entries()) {
    entries[order].layer = rank + 1;
  }
  return entries;
}

export function boxesToImageRects(boxes, width, height) {
  return boxes.map((box) => ({
    x: (box.x / 100) * width,
    y: (box.y / 100) * height,
    width: (box.width / 100) * width,
    height: (box.height / 100) * height,
  }));
}

/** Traces the union of axis-aligned rects as clockwise loops (y down), one per connected shape. */
export function unionLoops(boxes) {
  // Scaled percent boxes that share an edge can miss each other by one ULP, which would split the shape.
  const snap = (value) => Math.round(value * 1e6) / 1e6;
  const rects = boxes.map((r) => ({
    left: snap(r.x),
    top: snap(r.y),
    right: snap(r.x + r.width),
    bottom: snap(r.y + r.height),
  }));
  const xs = [...new Set(rects.flatMap((r) => [r.left, r.right]))].sort(
    (a, b) => a - b,
  );
  const ys = [...new Set(rects.flatMap((r) => [r.top, r.bottom]))].sort(
    (a, b) => a - b,
  );
  const covered = (i, j) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= ys.length - 1) {
      return false;
    }
    const cx = (xs[i] + xs[i + 1]) / 2;
    const cy = (ys[j] + ys[j + 1]) / 2;
    return rects.some(
      (r) => cx > r.left && cx < r.right && cy > r.top && cy < r.bottom,
    );
  };

  const edges = new Map();
  const addEdge = (from, to) => {
    const key = from.join();
    edges.set(key, [...(edges.get(key) ?? []), { from, to }]);
  };
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      if (!covered(i, j)) continue;
      const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
      if (!covered(i, j - 1)) addEdge([x0, y0], [x1, y0]);
      if (!covered(i + 1, j)) addEdge([x1, y0], [x1, y1]);
      if (!covered(i, j + 1)) addEdge([x1, y1], [x0, y1]);
      if (!covered(i - 1, j)) addEdge([x0, y1], [x0, y0]);
    }
  }

  const loops = [];
  for (const list of edges.values()) {
    while (list.length) {
      const start = list.pop();
      const points = [start.from];
      let edge = start;
      while (edge.to.join() !== start.from.join()) {
        points.push(edge.to);
        edge = edges.get(edge.to.join()).pop();
      }
      loops.push(startTopLeft(dropCollinear(points)));
    }
  }
  return loops;
}

function dropCollinear(points) {
  return points.filter((point, k) => {
    const prev = points.at(k - 1);
    const next = points[(k + 1) % points.length];
    return !(
      (prev[0] === point[0] && point[0] === next[0]) ||
      (prev[1] === point[1] && point[1] === next[1])
    );
  });
}

function startTopLeft(points) {
  let first = 0;
  for (const [k, [x, y]] of points.entries()) {
    const [fx, fy] = points[first];
    if (y < fy || (y === fy && x < fx)) first = k;
  }
  return [...points.slice(first), ...points.slice(0, first)];
}

const round2 = (value) => Math.round(value * 100) / 100;

/** One path for the union of the rects, grown by pad, with each corner rounded. */
export function outlinePath(rects, { pad = 0, radius = 0 } = {}) {
  const grown = rects.map((r) => ({
    x: r.x - pad,
    y: r.y - pad,
    width: r.width + pad * 2,
    height: r.height + pad * 2,
  }));
  return unionLoops(grown)
    .map((points) => {
      const corners = points.map((vertex, k) => {
        const prev = points.at(k - 1);
        const next = points[(k + 1) % points.length];
        const toward = (target) => {
          const length = Math.hypot(
            target[0] - vertex[0],
            target[1] - vertex[1],
          );
          return { target, length };
        };
        const a = toward(prev);
        const b = toward(next);
        const r = Math.min(radius, a.length / 2, b.length / 2);
        const at = ({ target, length }) =>
          [0, 1]
            .map((axis) =>
              round2(
                vertex[axis] + ((target[axis] - vertex[axis]) / length) * r,
              ),
            )
            .join(' ');
        return { in: at(a), out: at(b), vertex: vertex.map(round2).join(' ') };
      });
      const [head, ...rest] = corners;
      return [
        `M${head.out}`,
        ...rest.map((c) => `L${c.in} Q${c.vertex} ${c.out}`),
        `L${head.in} Q${head.vertex} ${head.out} Z`,
      ].join(' ');
    })
    .join(' ');
}
