// Labels fade and never move to dodge each other, because a label that hops between positions flickers.

const CLEARANCE = 14;

function gap(a, b) {
  const dx = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w), 0);
  const dy = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h), 0);
  return Math.hypot(dx, dy);
}

const nearness = (a, b) => 1 - Math.min(1, gap(a, b) / CLEARANCE);

// `boxes` is in priority order, highest first. Returns one alpha multiplier per box.
export function labelAlphas(boxes, avoid) {
  const alphas = [];
  for (let i = 0; i < boxes.length; i++) {
    let alpha = avoid ? 1 - nearness(boxes[i], avoid) : 1;
    // Weighted by the higher label's own alpha, so a hidden label hides nothing.
    for (let j = 0; j < i && alpha > 0; j++) {
      alpha *= 1 - alphas[j] * nearness(boxes[i], boxes[j]);
    }
    alphas.push(alpha);
  }
  return alphas;
}
