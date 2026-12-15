// Pure simulation for the homepage git graph. No DOM or canvas access, so node --test can drive it.
// All ages use state.time, which advances only by the clamped frame delta, never the wall clock,
// so a hidden tab cannot build up a time jump.

export const MAX_DT = 0.05;
export const LIFE_MS = 6000;
export const MAX_LIVE = 5;
export const MAX_IDLE_LIVE = 2;
// The first idle fork waits until main has a trail to fork from.
export const FIRST_IDLE_FORK_MS = 2400;
export const BACK_SPEED_CAP = 1400;

const SPRING = 9;
const POINT_SPACING = 4;
const MAIN_COMMIT_SPACING = 90;
const FLOATER_MS = 2200;
const GHOST_SPEED = 120;
const GHOST_MARGIN = 90;
const IDLE_BAND = 1300;
const AVOID_PAD = 40;
const AVOID_ROOM = 60;
const FLICK_SPEED = 1800;
const FORK_GAP_MS = 450;
const IDLE_FORK_GAP_MS = 3400;
const FORK_SPEED_CAP = 600;
const MIN_BRANCH_S = 0.3;
const FORK_ANGLE = 0.6;
const LANE_OFFSET = 70;
const LANE_NEAR = 120;
const LANE_FADE = 200;
const LANE_STEER = 5;
const LANE_S = 2;
const MAX_SWING = 0.3;
const OUT_SPEED = 220;
const MERGE_DISTANCE = 16;
const MERGE_REACH_S = 0.02;
const EDGE = 30;
const EDGE_SOFT = 140;
const EDGE_BIAS = 200;
// An outbound branch starts its return this long before it would cross the edge margin.
const EDGE_LOOKAHEAD_S = 0.35;
const U_TURN_RATE = 6;
const BRANCH_COMMIT_SPACING = 80;

export const COLORS = [
  '#fcc419',
  '#ff8787',
  '#63e6be',
  '#e599f7',
  '#ffa94d',
  '#a9e34b',
];
export const NAMES = [
  'feat/dark-mode',
  'fix/typo',
  'spike/webgl',
  'chore/deps',
  'feat/konami-code',
  'refactor/all-of-it',
  'hotfix/friday-deploy',
  'feat/cat-gifs',
  'fix/the-fix',
  'fix/off-by-one',
  'feat/one-more-thing',
  'chore/rename-things',
  'perf/premature',
  'test/in-prod',
  'revert/revert-revert',
  'docs/someday',
];
export const MESSAGES = [
  'fix typo',
  'actually fix typo',
  'wip',
  'it works on my machine',
  'add tests (finally)',
  'remove console.log',
  'refactor everything',
  'bump deps',
  'please work',
  'ship it',
  'revert "ship it"',
  'center the div',
  'make the linter happy',
  'fix flaky test (maybe)',
  'address review comments',
  'delete dead code',
  'TODO: remove this',
  'final_final_v2',
  'blame the cache',
  'tabs, not spaces',
];

export function createGitGraph({
  width,
  height,
  random = Math.random,
  reducedMotion = false,
}) {
  return {
    time: 0,
    width,
    height,
    random,
    reducedMotion,
    head: { x: width / 2, y: height / 2, vx: 0, vy: 0, dist: 0 },
    ghost: null,
    activity: 0,
    main: { color: '#ffffff', pts: [], commits: [] },
    branches: [],
    floaters: [],
    lastFork: Number.NEGATIVE_INFINITY,
    avoid: null,
    placed: false,
    bags: new Map(),
    colorIndex: 0,
  };
}

const clampInto = (p, w, h) => {
  p.x = Math.min(Math.max(p.x, 0), w);
  p.y = Math.min(Math.max(p.y, 0), h);
};

// HEAD keeps following a pointer that has just stopped, so a pause does not hand the graph to the
// idle wanderer. Under reduced motion that grace is short: branches must not keep moving after
// the visitor has stopped.
export function pointerActive(state, inside, sinceMoveMs) {
  return inside && sinceMoveMs < (state.reducedMotion ? 250 : 2500);
}

export function resizeGitGraph(state, width, height) {
  state.width = width;
  state.height = height;
  // Pull everything inside the new card, or a shrink strands HEAD and branches off-screen.
  clampInto(state.head, width, height);
  if (state.ghost) clampInto(state.ghost, width, height);
  for (const b of state.branches) clampInto(b, width, height);
}

export function setAvoidRect(state, rect) {
  state.avoid = rect;
  if (rect && !state.placed) {
    state.placed = true;
    placeHead(state);
  }
}

// HEAD starts in the larger free band beside the heading. At the card center it would spend the
// first seconds behind the heading's clear zone, where the visitor cannot see it.
function placeHead(state) {
  const { head, avoid: a, width: w, height: h } = state;
  const above = a.y - AVOID_PAD;
  const below = h - (a.y + a.h) - AVOID_PAD;
  if (Math.max(above, below) < AVOID_ROOM) return;
  const band = Math.min(w, IDLE_BAND);
  head.x = (w - band) / 2 + band * (0.3 + 0.1 * state.random());
  head.y = above >= below ? a.y / 2 : (a.y + a.h + h) / 2;
}

// Draws from a shuffled copy of the list, so nothing repeats until the whole list has been used.
// `allowed` can refuse items. A refused item stays in the bag for a later draw.
function draw(state, list, allowed = () => true) {
  const bag = state.bags.get(list) ?? { items: [], last: undefined };
  state.bags.set(list, bag);
  let i = bag.items.findLastIndex(allowed);
  if (i < 0) {
    const fresh = [...list];
    for (let k = fresh.length - 1; k > 0; k--) {
      const j = Math.floor(state.random() * (k + 1));
      [fresh[k], fresh[j]] = [fresh[j], fresh[k]];
    }
    // The next draw comes off the end. A refill must not start with the item just shown.
    if (!bag.items.length && fresh.length > 1 && fresh.at(-1) === bag.last) {
      fresh.reverse();
    }
    bag.items = [...fresh, ...bag.items];
    i = Math.max(bag.items.findLastIndex(allowed), 0);
  }
  bag.last = bag.items.splice(i, 1)[0];
  return bag.last;
}

function branchName(state) {
  const live = new Set(
    state.branches.filter((b) => b.state !== 'merged').map((b) => b.name),
  );
  return draw(state, NAMES, (name) => !live.has(name));
}

export function commitGitGraph(state) {
  const { head, time, random } = state;
  const id = hash(random);
  state.main.commits.push({
    x: head.x,
    y: head.y,
    t: time,
    big: true,
    hash: id,
  });
  state.floaters.push({
    x: head.x + 12,
    y: head.y - 12,
    t: time,
    text: `${id}  ${draw(state, MESSAGES)}`,
    dim: id.length,
    color: '#fff',
  });
}

// `lane` is the side of main the branch keeps to: 1 or -1, the sign of its turn off main.
function fork(state, vx, vy, lane) {
  const { head, time, random } = state;
  const speed = Math.hypot(vx, vy);
  // On a phone-width card the full speed would reach the far edge before the branch can turn.
  const cap = Math.min(FORK_SPEED_CAP, Math.min(state.width, state.height));
  const scale = speed > cap ? cap / speed : 1;
  // A fork aimed at a nearby edge would turn back at once and merge where it started. It leaves
  // on the mirrored heading, into the card.
  const { width: w, height: h } = state;
  const nx = head.x + vx * scale * EDGE_LOOKAHEAD_S;
  const ny = head.y + vy * scale * EDGE_LOOKAHEAD_S;
  const flipX = nx < EDGE || nx > w - EDGE ? -1 : 1;
  const flipY = ny < EDGE || ny > h - EDGE ? -1 : 1;
  state.lastFork = time;
  state.main.commits.push({
    x: head.x,
    y: head.y,
    t: time,
    hash: hash(random),
  });
  state.branches.push({
    x: head.x,
    y: head.y,
    vx: vx * scale * flipX,
    vy: vy * scale * flipY,
    // A mirrored heading is on the other side of main.
    lane: lane * flipX * flipY,
    color: COLORS[state.colorIndex++ % COLORS.length],
    name: branchName(state),
    born: time,
    outFor: 1 + random() * 1.1,
    seed: random() * 100,
    state: 'out',
    pts: [{ x: head.x, y: head.y, t: time }],
    commits: [],
    dist: 0,
  });
}

function maybeFork(state, pointer) {
  const { time, head, random } = state;
  const liveCount = state.branches.filter((b) => b.state !== 'merged').length;
  if (time - state.lastFork <= FORK_GAP_MS || liveCount >= MAX_LIVE) return;
  if (pointer.active) {
    if (Math.hypot(pointer.vx, pointer.vy) > FLICK_SPEED) {
      // A flick runs along main. A branch on the same heading would be drawn on top of it, so
      // each fork leaves at an angle, on alternating sides.
      state.lane = -(state.lane ?? -1);
      const a = FORK_ANGLE * state.lane;
      const vx = pointer.vx * 0.4;
      const vy = pointer.vy * 0.4;
      fork(
        state,
        vx * Math.cos(a) - vy * Math.sin(a),
        vx * Math.sin(a) + vy * Math.cos(a),
        state.lane,
      );
    }
  } else if (
    !state.reducedMotion &&
    time > FIRST_IDLE_FORK_MS &&
    liveCount < MAX_IDLE_LIVE &&
    time - state.lastFork > IDLE_FORK_GAP_MS
  ) {
    const side = random() < 0.5 ? 1 : -1;
    fork(
      state,
      -head.vy * side * 0.8 + (random() - 0.5) * 120,
      head.vx * side * 0.8 + (random() - 0.5) * 120,
      side,
    );
  }
}

function moveBranch(state, b, dt) {
  const { head, time } = state;
  const age = (time - b.born) / 1000;
  if (b.state === 'out') {
    const turn = Math.sin(time / 280 + b.seed) * 2 * dt;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    [b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c];
    const speed = Math.hypot(b.vx, b.vy) || 1;
    const next = speed + (OUT_SPEED - speed) * (1 - Math.exp(-dt * 1.4));
    b.vx *= next / speed;
    b.vy *= next / speed;
    const { width: w, height: h } = state;
    const nx = b.x + b.vx * EDGE_LOOKAHEAD_S;
    const ny = b.y + b.vy * EDGE_LOOKAHEAD_S;
    // The branch turns back before it reaches the edge, where a bounce would draw a sharp corner.
    const leaving = nx < EDGE || nx > w - EDGE || ny < EDGE || ny > h - EDGE;
    if (age > b.outFor || leaving) {
      b.state = 'back';
      b.outFor = Math.min(b.outFor, age);
    }
  } else {
    const hx = head.x - b.x;
    const hy = head.y - b.y;
    const d = Math.hypot(hx, hy) || 1;
    // Branches that all steer straight at HEAD share one approach line. Each aims beside HEAD,
    // on its own side. The offset is gone near HEAD, where a side aim would orbit and not merge.
    const near = Math.min(1, Math.max(0, (d - LANE_NEAR) / LANE_FADE));
    // A branch that still chases HEAD after a while gives its lane up and flies straight at it.
    const keep = Math.min(1, Math.max(0, LANE_S + 1 - (age - b.outFor)));
    const offset = (LANE_OFFSET * near * keep * b.lane) / d;
    // The aim stays in the card. Beside a HEAD at the edge it would lead the branch into the edge,
    // where the clamp draws it as a flat line along the border.
    const { width: w, height: h } = state;
    // The bounds reach out to a HEAD that sits at the edge, or the branch could never merge.
    const into = (v, at, size) =>
      Math.min(Math.max(v, Math.min(EDGE, at)), Math.max(size - EDGE, at));
    // A branch that chases a fast HEAD along an edge cuts the corner into the border. The nearer
    // it is to an edge than HEAD is, the further inside it aims.
    const soft = (gap) => Math.max(0, 1 - gap / EDGE_SOFT);
    const inside = (at, to, size) =>
      (Math.max(0, soft(at) - soft(to)) -
        Math.max(0, soft(size - at) - soft(size - to))) *
      EDGE_BIAS;
    const dx =
      into(b.x + hx + hy * offset, head.x, w) - b.x + inside(b.x, head.x, w);
    const dy =
      into(b.y + hy - hx * offset, head.y, h) - b.y + inside(b.y, head.y, h);
    const aim = Math.hypot(dx, dy) || 1;
    const want = Math.min(BACK_SPEED_CAP, 340 + (age - b.outFor) * 500);
    const off = Math.atan2(b.vx * dy - b.vy * dx, b.vx * dx + b.vy * dy);
    if (Math.abs(off) > 2) {
      // Blending a velocity that points away from HEAD passes through zero and draws a spike.
      // The branch makes a U-turn until HEAD is roughly ahead.
      // Near an edge it turns toward the inside of the card, whichever side HEAD is on.
      const near = (gap) => Math.max(0, 1 - gap / EDGE_SOFT);
      const nx = near(b.x) - near(w - b.x);
      const ny = near(b.y) - near(h - b.y);
      const inward = Math.sign(b.vx * ny - b.vy * nx);
      const turn = (inward || Math.sign(off || 1)) * U_TURN_RATE * dt;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      // It slows down as it turns, or a fast branch circles HEAD in a wide orbit.
      const speed = Math.hypot(b.vx, b.vy) || 1;
      const slow = (speed + (340 - speed) * (1 - Math.exp(-dt * 4))) / speed;
      [b.vx, b.vy] = [
        (b.vx * c - b.vy * s) * slow,
        (b.vx * s + b.vy * c) * slow,
      ];
    } else {
      // It steers harder on the last stretch, or it comes in from the side, misses and circles.
      const k = 1 - Math.exp(-dt * (3.5 + LANE_STEER * (1 - near) * keep));
      const vx = b.vx + ((dx / aim) * want - b.vx) * k;
      const vy = b.vy + ((dy / aim) * want - b.vy) * k;
      // A slow branch that blends toward a fast aim can swing round in one frame.
      const swing = Math.atan2(b.vx * vy - b.vy * vx, b.vx * vx + b.vy * vy);
      // The limit goes with the lane. At a low frame rate it would hold a branch in orbit.
      const most = keep > 0 ? MAX_SWING : Math.PI;
      const fix = Math.max(-most, Math.min(most, swing)) - swing;
      b.vx = vx * Math.cos(fix) - vy * Math.sin(fix);
      b.vy = vx * Math.sin(fix) + vy * Math.cos(fix);
    }
  }
  const ox = b.x;
  const oy = b.y;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  clampInto(b, state.width, state.height);
  // A branch that turns back right after its fork is still at HEAD. It must fly a loop first.
  if (b.state === 'back' && age > MIN_BRANCH_S) {
    // A fast branch covers more than the merge distance in one frame, so the whole step counts.
    // A branch that steps over HEAD would circle back at a higher speed and miss again.
    const sx = b.x - ox;
    const sy = b.y - oy;
    const along =
      ((head.x - ox) * sx + (head.y - oy) * sy) / (sx * sx + sy * sy || 1);
    const t = Math.max(0, Math.min(1, along));
    // A fast branch that just misses HEAD overshoots into the card edge behind it, so the catch
    // distance grows with the speed.
    const reach = MERGE_DISTANCE + Math.hypot(b.vx, b.vy) * MERGE_REACH_S;
    if (Math.hypot(ox + sx * t - head.x, oy + sy * t - head.y) < reach) {
      merge(state, b);
      return;
    }
  }
  b.dist += Math.hypot(b.x - ox, b.y - oy);
  addPoint(b, b.x, b.y, time);
  if (b.dist > BRANCH_COMMIT_SPACING) {
    b.dist = 0;
    b.commits.push({ x: b.x, y: b.y, t: time });
  }
}

function merge(state, b) {
  const { head, time } = state;
  b.state = 'merged';
  addPoint(b, head.x, head.y, time);
  state.main.commits.push({
    x: head.x,
    y: head.y,
    t: time,
    merge: true,
    color: b.color,
  });
  state.floaters.push({
    x: head.x + 12,
    y: head.y - 12,
    t: time,
    text: `Merge branch '${b.name}'`,
    color: b.color,
  });
}

function hash(random) {
  return Math.floor(random() * 0xfffffff)
    .toString(16)
    .padStart(7, '0');
}

function addPoint(path, x, y, t) {
  const last = path.pts[path.pts.length - 1];
  if (!last || Math.hypot(x - last.x, y - last.y) > POINT_SPACING) {
    path.pts.push({ x, y, t });
  }
}

function expire(list, time, life) {
  while (list.length && time - list[0].t > life) list.shift();
}

function wander(state, dt) {
  const { head } = state;
  if (!state.ghost) {
    const speed = Math.hypot(head.vx, head.vy);
    state.ghost = {
      x: head.x,
      y: head.y,
      // From rest, the first sweep runs along the card toward its far side.
      ang:
        speed > 5
          ? Math.atan2(head.vy, head.vx)
          : (head.x < state.width / 2 ? 0 : Math.PI) +
            (state.random() - 0.5) * 0.7,
      seed: state.random() * 100,
    };
  }
  const g = state.ghost;
  g.ang += Math.sin(state.time / 1100 + g.seed) * 0.9 * dt;
  const { width: w, height: h, avoid: a } = state;
  const turnToward = (target, rate) => {
    const diff = Math.atan2(Math.sin(target - g.ang), Math.cos(target - g.ang));
    g.ang += diff * Math.min(1, dt * rate);
  };
  // Avoid only toward a side with room. On a short card the heading fills the height, and
  // steering away from it would push the ghost off the card.
  const roomAbove = a ? a.y - AVOID_PAD >= AVOID_ROOM : false;
  const roomBelow = a ? h - (a.y + a.h) - AVOID_PAD >= AVOID_ROOM : false;
  const side = !a
    ? null
    : g.y < a.y + a.h / 2
      ? roomAbove
        ? 'above'
        : roomBelow
          ? 'below'
          : null
      : roomBelow
        ? 'below'
        : roomAbove
          ? 'above'
          : null;
  // "Home" is the middle of the free area on the avoid side, so the edge rule never steers the
  // ghost back into the heading.
  const homeY =
    side === 'above' ? a.y / 2 : side === 'below' ? (a.y + a.h + h) / 2 : h / 2;
  // On a wide card the idle graph stays near the heading. Only the pointer takes it to the sides.
  const inset = Math.max(0, (w - IDLE_BAND) / 2) + GHOST_MARGIN;
  if (
    g.x < inset ||
    g.x > w - inset ||
    g.y < GHOST_MARGIN ||
    g.y > h - GHOST_MARGIN
  ) {
    turnToward(Math.atan2(homeY - g.y, w / 2 - g.x), 1.6);
  }
  if (
    side &&
    g.x > a.x - AVOID_PAD &&
    g.x < a.x + a.w + AVOID_PAD &&
    g.y > a.y - AVOID_PAD &&
    g.y < a.y + a.h + AVOID_PAD
  ) {
    turnToward(side === 'above' ? -Math.PI / 2 : Math.PI / 2, 4);
  }
  g.x = Math.min(Math.max(g.x + Math.cos(g.ang) * GHOST_SPEED * dt, 0), w);
  g.y = Math.min(Math.max(g.y + Math.sin(g.ang) * GHOST_SPEED * dt, 0), h);
  return g;
}

function moveHead(state, dt, pointer) {
  const { head } = state;
  let target;
  if (pointer.active) {
    state.ghost = null;
    target = pointer;
  } else if (state.reducedMotion) {
    target = head;
  } else {
    target = wander(state, dt);
  }
  // Critically damped spring: HEAD eases in without overshoot or kinks.
  head.vx +=
    ((target.x - head.x) * SPRING * SPRING - head.vx * 2 * SPRING) * dt;
  head.vy +=
    ((target.y - head.y) * SPRING * SPRING - head.vy * 2 * SPRING) * dt;
  const ox = head.x;
  const oy = head.y;
  head.x += head.vx * dt;
  head.y += head.vy * dt;
  // After a shrink HEAD still has its speed, and under reduced motion nothing pulls it back.
  const { width: w, height: h } = state;
  if ((head.x <= 0 && head.vx < 0) || (head.x >= w && head.vx > 0)) head.vx = 0;
  if ((head.y <= 0 && head.vy < 0) || (head.y >= h && head.vy > 0)) head.vy = 0;
  clampInto(head, w, h);
  head.dist += Math.hypot(head.x - ox, head.y - oy);
}

export function stepGitGraph(state, dt, pointer) {
  const step = Math.min(Math.max(dt, 0), MAX_DT);
  state.time += step * 1000;
  const { time } = state;

  const rate = pointer.active ? 4 : 0.8;
  state.activity +=
    ((pointer.active ? 1 : 0) - state.activity) * (1 - Math.exp(-step * rate));

  if (state.width > 0 && state.height > 0) {
    moveHead(state, step, pointer);
    const { head, main } = state;
    addPoint(main, head.x, head.y, time);
    if (head.dist > MAIN_COMMIT_SPACING) {
      head.dist = 0;
      main.commits.push({
        x: head.x,
        y: head.y,
        t: time,
        hash: hash(state.random),
      });
    }
    maybeFork(state, pointer);
    // Under reduced motion the graph moves only while the visitor does.
    const frozen = state.reducedMotion && !pointer.active;
    for (const b of state.branches) {
      if (b.state !== 'merged' && !frozen) moveBranch(state, b, step);
    }
  }

  expire(state.main.pts, time, LIFE_MS);
  expire(state.main.commits, time, LIFE_MS);
  expire(state.floaters, time, FLOATER_MS);
  for (const b of state.branches) {
    expire(b.pts, time, LIFE_MS);
    expire(b.commits, time, LIFE_MS);
  }
  state.branches = state.branches.filter(
    (b) => b.state !== 'merged' || b.pts.length > 1,
  );
}
