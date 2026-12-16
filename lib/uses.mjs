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
  for (const [i, item] of desk.items.entries()) {
    const problem = itemProblem(item);
    if (problem) {
      throw new Error(
        `Desk item ${i + 1} (${item?.name || 'unnamed'}) in ${label}: ${problem}`,
      );
    }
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

// Larger boxes render first so a smaller part drawn over a larger one stays clickable.
export function sortBoxesByArea(items) {
  return items
    .flatMap((item, index) =>
      item.boxes.map((box, b) => ({ item, index, box, first: b === 0 })),
    )
    .sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);
}

export function boxesToImageRects(boxes, width, height) {
  return boxes.map((box) => ({
    x: (box.x / 100) * width,
    y: (box.y / 100) * height,
    width: (box.width / 100) * width,
    height: (box.height / 100) * height,
  }));
}
