import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BACK_SPEED_CAP,
  commitGitGraph,
  createGitGraph,
  FIRST_IDLE_FORK_MS,
  LIFE_MS,
  MAX_IDLE_LIVE,
  MAX_LIVE,
  MESSAGES,
  NAMES,
  pointerActive,
  resizeGitGraph,
  setAvoidRect,
  stepGitGraph,
} from '../components/splash/git-graph.mjs';

const FRAME = 1 / 60;
const idle = { x: 0, y: 0, vx: 0, vy: 0, active: false };
const seeded = (seed) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
const run = (g, seconds, pointer = idle) => {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    stepGitGraph(
      g,
      FRAME,
      typeof pointer === 'function' ? pointer(i) : pointer,
    );
  }
};

test('one step never advances more than MAX_DT', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(1) });
  stepGitGraph(g, 30, idle);
  assert.equal(g.time, 50);
});

test('HEAD follows an active pointer without overshoot', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(2) });
  const pointer = { x: 600, y: 300, vx: 0, vy: 0, active: true };
  let prev = g.head.x;
  for (let i = 0; i < 120; i++) {
    stepGitGraph(g, FRAME, pointer);
    assert.ok(g.head.x >= prev, `head.x went back at frame ${i}`);
    assert.ok(g.head.x <= 600, `head.x overshot to ${g.head.x}`);
    prev = g.head.x;
  }
});

test('going idle continues from HEAD, in its heading', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(3) });
  run(g, 0.5, (i) => ({
    x: 200 + 600 * i * FRAME,
    y: 300,
    vx: 600,
    vy: 0,
    active: true,
  }));
  assert.equal(g.ghost, null);
  const before = { ...g.head };
  stepGitGraph(g, FRAME, idle);
  assert.ok(
    Math.hypot(g.ghost.x - before.x, g.ghost.y - before.y) < 3,
    'ghost did not start at HEAD',
  );
  assert.ok(Math.abs(g.ghost.ang - Math.atan2(before.vy, before.vx)) < 0.2);
});

test('points and commits older than LIFE_MS are removed', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(4) });
  run(g, 10);
  assert.ok(g.main.pts.length > 0);
  for (const p of [...g.main.pts, ...g.main.commits]) {
    assert.ok(g.time - p.t <= LIFE_MS);
  }
});

test('reduced motion: nothing moves on its own', () => {
  const g = createGitGraph({
    width: 800,
    height: 600,
    random: seeded(5),
    reducedMotion: true,
  });
  const start = { ...g.head };
  run(g, 10);
  assert.ok(Math.hypot(g.head.x - start.x, g.head.y - start.y) < 1);
  assert.equal(g.branches.length, 0);
});

test('a zero-size card produces no NaN and recovers', () => {
  const g = createGitGraph({ width: 0, height: 0, random: seeded(6) });
  const finite = () =>
    assert.ok(Number.isFinite(g.head.x) && Number.isFinite(g.head.y));
  for (let i = 0; i < 60; i++) {
    stepGitGraph(g, FRAME, idle);
    finite();
  }
  resizeGitGraph(g, 800, 600);
  for (let i = 0; i < 60; i++) {
    stepGitGraph(g, FRAME, idle);
    finite();
  }
  assert.ok(g.main.pts.length > 0, 'the graph did not resume after resize');
});

const live = (g) => g.branches.filter((b) => b.state !== 'merged');
const atHead = (g, vx = 0) => ({
  x: g.head.x,
  y: g.head.y,
  vx,
  vy: 0,
  active: true,
});

test('a fast flick forks a branch', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(7) });
  stepGitGraph(g, FRAME, atHead(g, 2500));
  assert.equal(g.branches.length, 1);
  assert.ok(Math.hypot(g.branches[0].vx, g.branches[0].vy) <= 600);
});

test('branches merge back and never exceed MAX_LIVE', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(8) });
  let merged = false;
  for (let i = 0; i < 20 * 60; i++) {
    stepGitGraph(g, FRAME, atHead(g, i % 30 === 0 ? 2500 : 0));
    assert.ok(live(g).length <= MAX_LIVE, `${live(g).length} live branches`);
    if (g.main.commits.some((c) => c.merge)) merged = true;
  }
  assert.ok(merged, 'no branch ever merged');
});

test('a huge hidden gap keeps branch speed under the cap', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(9) });
  stepGitGraph(g, FRAME, atHead(g, 2500));
  stepGitGraph(g, 30, idle);
  for (let i = 0; i < 300; i++) {
    stepGitGraph(g, FRAME, idle);
    for (const b of live(g)) {
      assert.ok(Math.hypot(b.vx, b.vy) <= BACK_SPEED_CAP + 1e-9);
    }
  }
});

test('shrinking the card brings HEAD and branches back inside', () => {
  const g = createGitGraph({ width: 1200, height: 800, random: seeded(10) });
  run(g, 3, (i) => ({
    x: 1100,
    y: 700,
    vx: i % 30 === 0 ? 2500 : 0,
    vy: 0,
    active: true,
  }));
  resizeGitGraph(g, 400, 300);
  run(g, 6);
  const inside = (p) => p.x >= 0 && p.x <= 400 && p.y >= 0 && p.y <= 300;
  assert.ok(inside(g.head), `head at ${g.head.x}, ${g.head.y}`);
  for (const b of live(g)) assert.ok(inside(b), `branch at ${b.x}, ${b.y}`);
});

test('a click commit adds a big commit and a message floater', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(11) });
  stepGitGraph(g, FRAME, idle);
  commitGitGraph(g);
  assert.equal(g.main.commits.at(-1).big, true);
  assert.match(g.floaters[0].text, /^[0-9a-f]{7} {2}\S/);
});

test('reduced motion: branches hold still once the pointer stops', () => {
  const g = createGitGraph({
    width: 800,
    height: 600,
    random: seeded(12),
    reducedMotion: true,
  });
  stepGitGraph(g, FRAME, atHead(g, 2500));
  assert.equal(g.branches.length, 1);
  const before = { x: g.branches[0].x, y: g.branches[0].y };
  run(g, 1);
  const b = g.branches[0];
  assert.ok(Math.hypot(b.x - before.x, b.y - before.y) < 1, 'branch moved');
});

test('branches still merge when HEAD rests at an edge', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(1) });
  const edge = (vx = 0) => ({ x: 2, y: 300, vx, vy: 0, active: true });
  run(g, 1, edge());
  stepGitGraph(g, FRAME, edge(2500));
  assert.equal(g.branches.length, 1);
  let merged = false;
  for (let i = 0; i < 6 * 60 && !merged; i++) {
    stepGitGraph(g, FRAME, edge());
    merged = g.branches[0].state === 'merged';
  }
  assert.ok(merged, 'the branch never merged into HEAD at the edge');
});

test('the idle wanderer stays clear of the heading', () => {
  const g = createGitGraph({ width: 358, height: 709, random: seeded(14) });
  const band = { x: 24, y: 311, w: 310, h: 100 };
  setAvoidRect(g, band);
  const inBand = (p) =>
    p.x >= band.x &&
    p.x <= band.x + band.w &&
    p.y >= band.y &&
    p.y <= band.y + band.h;
  let inside = 0;
  const frames = 30 * 60;
  for (let i = 0; i < frames; i++) {
    stepGitGraph(g, FRAME, idle);
    if (inBand(g.ghost)) inside++;
  }
  assert.ok(
    inside / frames < 0.1,
    `ghost spent ${inside} of ${frames} frames in the band`,
  );
});

test('a short card keeps HEAD on screen while avoiding the heading', () => {
  const g = createGitGraph({ width: 700, height: 230, random: seeded(35) });
  setAvoidRect(g, { x: 150, y: 60, w: 400, h: 110 });
  let off = 0;
  for (let i = 0; i < 60 * 60; i++) {
    stepGitGraph(g, FRAME, idle);
    const { x, y } = g.head;
    if (x < 0 || x > 700 || y < 0 || y > 230) off++;
  }
  assert.equal(off, 0, `HEAD was off the card for ${off} frames`);
});

test('HEAD starts in the free band beside the heading, not behind it', () => {
  const g = createGitGraph({ width: 1300, height: 760, random: seeded(21) });
  const band = { x: 310, y: 310, w: 680, h: 150 };
  setAvoidRect(g, band);
  assert.ok(
    g.head.y < band.y - 40 || g.head.y > band.y + band.h + 40,
    `HEAD started at y=${g.head.y}`,
  );
  assert.ok(g.head.x > 90 && g.head.x < 1300 - 90);
  // Later rects (the typed subheading changes width) must not move HEAD again.
  const placed = { ...g.head };
  run(g, 0.1);
  setAvoidRect(g, { ...band, w: 700 });
  assert.ok(Math.hypot(g.head.x - placed.x, g.head.y - placed.y) < 30);
});

test('a short card with no free band keeps the centered start', () => {
  const g = createGitGraph({ width: 700, height: 230, random: seeded(22) });
  setAvoidRect(g, { x: 150, y: 60, w: 400, h: 110 });
  assert.deepEqual([g.head.x, g.head.y], [350, 115]);
});

test('idle forks wait for main to draw a trail, then stay sparse', () => {
  const g = createGitGraph({ width: 1300, height: 760, random: seeded(23) });
  run(g, FIRST_IDLE_FORK_MS / 1000 - 0.1);
  assert.equal(g.branches.length, 0);
  let most = 0;
  let forked = false;
  for (let i = 0; i < 40 * 60; i++) {
    stepGitGraph(g, FRAME, idle);
    const live = g.branches.filter((b) => b.state !== 'merged').length;
    most = Math.max(most, live);
    forked ||= live > 0;
  }
  assert.ok(forked, 'no idle fork in 40 s');
  assert.ok(most <= MAX_IDLE_LIVE, `${most} live idle branches`);
});

test('commit messages do not repeat until the list is used up', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(31) });
  stepGitGraph(g, FRAME, idle);
  const seen = [];
  for (let i = 0; i < MESSAGES.length * 3; i++) {
    commitGitGraph(g);
    seen.push(g.floaters.at(-1).text.slice(9));
  }
  for (let i = 0; i < 3; i++) {
    const round = seen.slice(i * MESSAGES.length, (i + 1) * MESSAGES.length);
    assert.equal(new Set(round).size, MESSAGES.length);
  }
  for (let i = 1; i < seen.length; i++) {
    assert.notEqual(seen[i], seen[i - 1], `"${seen[i]}" twice in a row`);
  }
});

test('live branches never share a name', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(32) });
  const flick = (i) => ({
    x: 400 + Math.cos(i / 9) * 250,
    y: 300 + Math.sin(i / 7) * 200,
    vx: 2600,
    vy: 900,
    active: true,
  });
  for (let i = 0; i < 60 * 60; i++) {
    stepGitGraph(g, FRAME, flick(i));
    const names = g.branches
      .filter((b) => b.state !== 'merged')
      .map((b) => b.name);
    assert.equal(new Set(names).size, names.length, names.join(', '));
  }
});

test('a merge names its branch the way git does', () => {
  const g2 = createGitGraph({ width: 800, height: 600, random: seeded(33) });
  let text;
  for (let i = 0; i < 30 * 60 && !text; i++) {
    stepGitGraph(g2, FRAME, idle);
    text = g2.floaters.find((f) => f.text.startsWith('Merge'))?.text;
  }
  assert.match(text, /^Merge branch '[a-z]+\/[a-z0-9-]+'$/);
});

test('a branch turns back at the card edge without a sharp corner', () => {
  let turnedAtEdge = 0;
  for (const seed of [41, 42, 43, 44, 45, 46, 47, 48]) {
    const g = createGitGraph({ width: 800, height: 600, random: seeded(seed) });
    const hold = { x: 520, y: 300, vx: 0, vy: 0, active: true };
    run(g, 1, hold);
    stepGitGraph(g, FRAME, { ...hold, vx: 2600, vy: 300 });
    const b = g.branches[0];
    assert.ok(b, 'the flick did not fork');
    const planned = b.outFor;
    let sharpest = 0;
    for (let i = 0; i < 6 * 60 && b.state !== 'merged'; i++) {
      const before = Math.atan2(b.vy, b.vx);
      stepGitGraph(g, FRAME, hold);
      const turn = Math.atan2(b.vy, b.vx) - before;
      sharpest = Math.max(
        sharpest,
        Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))),
      );
      assert.ok(b.x >= 0 && b.x <= 800 && b.y >= 0 && b.y <= 600);
    }
    assert.equal(b.state, 'merged');
    if (b.outFor < planned) turnedAtEdge++;
    assert.ok(
      sharpest < 0.5,
      `seed ${seed}: turned ${sharpest} rad in a frame`,
    );
  }
  assert.ok(turnedAtEdge > 0, 'no seed reached the edge');
});

test('a flick at a nearby edge forks into the card and does not merge at once', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(49) });
  const hold = { x: 760, y: 300, vx: 0, vy: 0, active: true };
  run(g, 1, hold);
  stepGitGraph(g, FRAME, { ...hold, vx: 2600, vy: 0 });
  const b = g.branches[0];
  assert.ok(b.vx < 0, 'the branch still heads out of the card');
  run(g, 0.25, hold);
  assert.notEqual(b.state, 'merged');
  assert.ok(Math.hypot(b.x - g.head.x, b.y - g.head.y) > 30);
});

test('a flick on a phone-width card forks a branch that lives', () => {
  for (const [vx, vy] of [
    [6250, 0],
    [-6250, 0],
    [3000, 3000],
  ]) {
    const g = createGitGraph({ width: 358, height: 709, random: seeded(50) });
    const hold = { x: 179, y: 200, vx: 0, vy: 0, active: true };
    run(g, 1, hold);
    stepGitGraph(g, FRAME, { ...hold, vx, vy });
    const b = g.branches[0];
    assert.ok(b, 'the flick did not fork');
    let far = 0;
    for (let i = 0; i < 20; i++) {
      stepGitGraph(g, FRAME, hold);
      assert.notEqual(b.state, 'merged', `merged on frame ${i}`);
      far = Math.max(far, Math.hypot(b.x - g.head.x, b.y - g.head.y));
    }
    assert.ok(far > 30, `the branch only got ${far} px away`);
  }
});

test('branch names are used evenly, whatever is live', () => {
  for (const seed of [2, 27, 28, 29]) {
    const g = createGitGraph({ width: 800, height: 600, random: seeded(seed) });
    const flick = (i) => ({
      x: 400 + Math.cos(i / 9) * 250,
      y: 300 + Math.sin(i / 7) * 200,
      vx: 2600,
      vy: 900,
      active: true,
    });
    const names = [];
    const seen = new Set();
    for (let i = 0; names.length < NAMES.length * 3 && i < 600 * 60; i++) {
      stepGitGraph(g, FRAME, flick(i));
      for (const b of g.branches) {
        if (!seen.has(b)) {
          seen.add(b);
          names.push(b.name);
        }
      }
    }
    assert.equal(names.length, NAMES.length * 3);
    for (const name of NAMES) {
      const count = names.filter((n) => n === name).length;
      assert.ok(
        count >= 2 && count <= 4,
        `seed ${seed}: ${name} used ${count} times in 3 passes`,
      );
    }
  }
});

test('HEAD cannot coast out of the card after a resize', () => {
  const g = createGitGraph({
    width: 800,
    height: 600,
    random: seeded(51),
    reducedMotion: true,
  });
  run(g, 0.2, { x: 780, y: 580, vx: 0, vy: 0, active: true });
  resizeGitGraph(g, 400, 300);
  run(g, 5);
  assert.ok(
    g.head.x <= 400 && g.head.y <= 300,
    `HEAD at ${g.head.x}, ${g.head.y}`,
  );
});

test('reduced motion: an idle graph leaves no trail to redraw', () => {
  const g = createGitGraph({
    width: 800,
    height: 600,
    random: seeded(52),
    reducedMotion: true,
  });
  run(g, 1, (i) => ({ x: 200 + i * 5, y: 300, vx: 0, vy: 0, active: true }));
  let drawable = 0;
  for (let i = 0; i < 20 * 60; i++) {
    stepGitGraph(g, FRAME, idle);
    if (i > 8 * 60 && g.main.pts.length >= 3) drawable++;
  }
  assert.equal(drawable, 0);
  assert.ok(g.main.pts.length <= 1);
});

test('the pointer stays active for a moment after it stops', () => {
  const g = createGitGraph({ width: 800, height: 600, random: seeded(61) });
  assert.equal(pointerActive(g, true, 2000), true);
  assert.equal(pointerActive(g, true, 3000), false);
  assert.equal(pointerActive(g, false, 10), false);
});

test('reduced motion: the graph stops as soon as the pointer does', () => {
  const g = createGitGraph({
    width: 800,
    height: 600,
    random: seeded(62),
    reducedMotion: true,
  });
  assert.equal(pointerActive(g, true, 100), true);
  assert.equal(pointerActive(g, true, 400), false);
});

test('a flick fork leaves main at an angle, on alternating sides', () => {
  const g = createGitGraph({ width: 1300, height: 760, random: seeded(71) });
  const sides = [];
  for (let n = 0; n < 2; n++) {
    run(g, 0.6, (i) => ({
      x: 200 + n * 300 + i * 6,
      y: 380,
      vx: 360,
      vy: 0,
      active: true,
    }));
    const before = g.branches.length;
    stepGitGraph(g, FRAME, {
      x: 200 + n * 300 + 36 * 6,
      y: 380,
      vx: 2600,
      vy: 0,
      active: true,
    });
    const b = g.branches[before];
    assert.ok(b, 'the flick did not fork');
    const angle = Math.atan2(b.vy, b.vx);
    assert.ok(Math.abs(angle) > 0.4, `fork ${n} left at ${angle} rad`);
    sides.push(Math.sign(angle));
  }
  assert.notEqual(sides[0], sides[1]);
});

test('branches on opposite sides return to HEAD in separate lanes', () => {
  const g = createGitGraph({ width: 1300, height: 760, random: seeded(72) });
  const hold = { x: 400, y: 380, vx: 0, vy: 0, active: true };
  run(g, 1, hold);
  stepGitGraph(g, FRAME, { ...hold, vx: 2600, vy: 0 });
  const a = g.branches[0];
  const twin = { ...a, lane: -a.lane, pts: [], commits: [] };
  g.branches.push(twin);
  for (const b of [a, twin]) {
    Object.assign(b, { x: 800, y: 380, vx: -340, vy: 0, state: 'back' });
    b.outFor = 0;
  }
  let apart = 0;
  for (let i = 0; i < 5 * 60; i++) {
    stepGitGraph(g, FRAME, hold);
    if (a.state === 'back' && twin.state === 'back') {
      apart = Math.max(apart, Math.hypot(a.x - twin.x, a.y - twin.y));
    }
  }
  assert.ok(apart > 40, `the two branches were at most ${apart} px apart`);
  assert.equal(a.state, 'merged');
  assert.equal(twin.state, 'merged');
});

test('a branch merges at 20 fps on a phone-width card', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const g = createGitGraph({ width: 358, height: 709, random: seeded(seed) });
    const hold = { x: 179, y: 354, vx: 0, vy: 0, active: true };
    for (let i = 0; i < 20; i++) stepGitGraph(g, 0.05, hold);
    stepGitGraph(g, 0.05, { ...hold, vx: 2600, vy: 0 });
    const b = g.branches[0];
    assert.ok(b, 'the flick did not fork');
    for (let i = 0; i < 20 * 12 && b.state !== 'merged'; i++) {
      stepGitGraph(g, 0.05, hold);
    }
    assert.equal(b.state, 'merged', `seed ${seed}: no merge in 12 s`);
  }
});

test('idle branches keep merging at 20 fps', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const g = createGitGraph({ width: 358, height: 709, random: seeded(seed) });
    const born = new Map();
    let worst = 0;
    for (let i = 0; i < 20 * 120; i++) {
      stepGitGraph(g, 0.05, idle);
      for (const b of g.branches) {
        if (!born.has(b)) born.set(b, i);
        if (b.state !== 'merged') worst = Math.max(worst, i - born.get(b));
      }
    }
    assert.ok(worst < 20 * 15, `seed ${seed}: a branch lived ${worst / 20} s`);
  }
});

test('on a wide card the idle graph stays in the middle band', () => {
  for (const seed of [3, 4, 5, 6]) {
    const g = createGitGraph({
      width: 1900,
      height: 900,
      random: seeded(seed),
    });
    setAvoidRect(g, { x: 650, y: 380, w: 600, h: 140 });
    assert.ok(g.head.x > 300 && g.head.x < 1600, `HEAD starts at ${g.head.x}`);
    for (let i = 0; i < 90 * 60; i++) {
      stepGitGraph(g, FRAME, idle);
      assert.ok(
        g.head.x > 300 && g.head.x < 1600,
        `seed ${seed}: HEAD drifted to x=${g.head.x}`,
      );
    }
  }
});

test('idle drift returns to the middle band from the edge of a wide card', () => {
  const g = createGitGraph({ width: 1900, height: 900, random: seeded(8) });
  run(g, 1, { x: 1850, y: 200, vx: 0, vy: 0, active: true });
  assert.ok(g.head.x > 1700);
  let jump = 0;
  for (let i = 0; i < 20 * 60; i++) {
    const before = g.head.x;
    stepGitGraph(g, FRAME, idle);
    jump = Math.max(jump, Math.abs(g.head.x - before));
  }
  assert.ok(g.head.x < 1600, `HEAD is still at x=${g.head.x}`);
  assert.ok(jump < 8, `HEAD jumped ${jump} px in one frame`);
});

test('returning branches do not run along the card edge', () => {
  const w = 330;
  const h = 600;
  let onEdge = 0;
  let frames = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const g = createGitGraph({ width: w, height: h, random: seeded(seed) });
    const runs = new Map();
    for (let i = 0; i < 60 * 60; i++) {
      const t = i / 60;
      const flick = i % 70 < 3 ? 2400 : 0;
      stepGitGraph(g, FRAME, {
        x: w * (0.5 + 0.42 * Math.sin(t * 0.9 + seed)),
        y: h * (0.5 + 0.42 * Math.cos(t * 0.7)),
        vx: flick * Math.cos(seed + i),
        vy: flick * Math.sin(seed + i),
        active: true,
      });
      const inside =
        Math.min(g.head.x, g.head.y, w - g.head.x, h - g.head.y) > 40;
      for (const b of g.branches) {
        if (b.state === 'merged') continue;
        frames++;
        const on = b.x <= 0 || b.y <= 0 || b.x >= w || b.y >= h;
        if (on) onEdge++;
        const run = on ? (runs.get(b) ?? 0) + 1 : 0;
        runs.set(b, run);
        assert.ok(
          run < 6 || !inside,
          `seed ${seed}, frame ${i}: a branch ran along the edge`,
        );
      }
    }
  }
  assert.ok(frames > 20000, `only ${frames} branch frames`);
  assert.ok(
    onEdge / frames < 0.001,
    `${onEdge} of ${frames} branch frames were on the edge`,
  );
});

test('a branch merges into a HEAD that sits at the card edge', () => {
  for (const seed of [15, 16, 17, 18]) {
    for (const [x, y, vx, vy] of [
      [2, 80, 0, -2500],
      [328, 300, 2500, 0],
      [165, 598, 1800, 1800],
    ]) {
      const g = createGitGraph({
        width: 330,
        height: 600,
        random: seeded(seed),
      });
      const hold = { x, y, vx: 0, vy: 0, active: true };
      run(g, 1, hold);
      stepGitGraph(g, FRAME, { ...hold, vx, vy });
      const b = g.branches[0];
      assert.ok(b, 'the flick did not fork');
      for (let i = 0; i < 12 * 60 && b.state !== 'merged'; i++) {
        stepGitGraph(g, FRAME, hold);
      }
      assert.equal(b.state, 'merged', `seed ${seed} at ${x},${y}: no merge`);
    }
  }
});
