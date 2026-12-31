import { useEffect, useRef } from 'react';
import {
  commitGitGraph,
  createGitGraph,
  LIFE_MS,
  MAX_DT,
  pointerActive,
  resizeGitGraph,
  setAvoidRect,
  stepGitGraph,
} from './git-graph.mjs';
import { labelAlphas } from './label-layout.mjs';
import styles from './splash.module.scss';

const BG = '#1e2021';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const TAP_SLOP = 6;
const NARROW = 600;
const INTRO_MS = 700;
const HASH_S = 2.5;
const POP_S = 0.18;
const PULSE_S = 0.6;
// A resting HEAD always keeps one trail point, so an empty trail is not the test for stillness.
const DRAWABLE_PTS = 3;

export default function GitGraph({ clearRefs }) {
  const canvasRef = useRef(null);
  // Splash passes a new array each render. A ref keeps the effect from restarting the graph.
  const clearRefsRef = useRef(clearRefs);
  clearRefsRef.current = clearRefs;

  useEffect(() => {
    const canvas = canvasRef.current;
    const card = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Without hover the graph is idle most of the time, so it must not sit at half strength.
    const touchQuery = window.matchMedia('(hover: none)');
    let dpr = 1;
    let drawnStill = null;
    const state = createGitGraph({
      width: card.clientWidth,
      height: card.clientHeight,
      reducedMotion: motionQuery.matches,
    });
    const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false };
    let inside = false;
    let lastMove = Number.NEGATIVE_INFINITY;
    let lastEvent = 0;
    let press = null;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = card.clientWidth;
      const h = card.clientHeight;
      canvas.width = Math.ceil(w * dpr);
      canvas.height = Math.ceil(h * dpr);
      resizeGitGraph(state, w, h);
      // Setting the canvas size clears it, even to the same size.
      drawnStill = null;
    };
    resize();
    const paint = (zones) => {
      drawGitGraph(ctx, state, {
        dpr,
        heading: unionRect(zones),
        zones,
        idleFloor: touchQuery.matches ? 0.8 : 0.6,
      });
    };
    // The observer runs after the frame is drawn and before it is shown. A card that changes
    // width on every frame would show the cleared canvas each time, so the resize draws it again.
    const observer = new ResizeObserver(() => {
      resize();
      paint(cardRects(card, clearRefsRef.current));
    });
    observer.observe(card);

    const local = (e) => {
      const r = card.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, r };
    };
    const onMove = (e) => {
      const now = performance.now();
      const { x, y, r } = local(e);
      const isInside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      if (inside && isInside) {
        const dt = Math.max(1, now - lastEvent) / 1000;
        pointer.vx = pointer.vx * 0.65 + ((x - pointer.x) / dt) * 0.35;
        pointer.vy = pointer.vy * 0.65 + ((y - pointer.y) / dt) * 0.35;
      }
      pointer.x = x;
      pointer.y = y;
      lastEvent = now;
      inside = isInside;
      if (isInside) lastMove = now;
    };
    // A touch has no hover moves, so the press itself moves the pointer. Starting from the last
    // touch position would read as a huge flick and fork a branch on every new touch.
    const onDown = (e) => {
      const { x, y } = local(e);
      press = { x, y };
      pointer.x = x;
      pointer.y = y;
      pointer.vx = 0;
      pointer.vy = 0;
      lastEvent = performance.now();
      lastMove = lastEvent;
      inside = true;
    };
    const onCancel = () => {
      press = null;
    };
    const onUp = (e) => {
      const { x, y } = local(e);
      if (press && Math.hypot(x - press.x, y - press.y) < TAP_SLOP) {
        commitGitGraph(state);
      }
      press = null;
    };
    const onMotionChange = () => {
      state.reducedMotion = motionQuery.matches;
    };

    let frame = 0;
    let last = performance.now();
    // The first frame after a hidden tab is one normal step, not the whole time away.
    const onVisibility = () => {
      if (!document.hidden) last = performance.now();
    };
    const loop = (now) => {
      const dt = Math.min(Math.max(now - last, 0) / 1000, MAX_DT);
      last = now;
      const decay = Math.exp(-dt * 6);
      pointer.vx *= decay;
      pointer.vy *= decay;
      pointer.active = pointerActive(
        state,
        inside,
        performance.now() - lastMove,
      );
      const zones = cardRects(card, clearRefsRef.current);
      const heading = unionRect(zones);
      setAvoidRect(state, heading);
      stepGitGraph(state, dt, pointer);
      // Under reduced motion the settled graph does not change, so the frame is not drawn again.
      const still = isStill(state, pointer)
        ? `${canvas.width},${canvas.height},${zones.map((z) => [z.x, z.y, z.w, z.h].map(Math.round))}`
        : null;
      if (still === null || still !== drawnStill) {
        paint(zones);
      }
      drawnStill = still;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    window.addEventListener('pointermove', onMove);
    card.addEventListener('pointerdown', onDown);
    card.addEventListener('pointerup', onUp);
    card.addEventListener('pointercancel', onCancel);
    motionQuery.addEventListener('change', onMotionChange);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerdown', onDown);
      card.removeEventListener('pointerup', onUp);
      card.removeEventListener('pointercancel', onCancel);
      motionQuery.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // The wrapper carries aria-hidden: Biome treats a bare canvas as interactive and rejects it there.
  return (
    <div className={styles.background} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}

// The headings are blocks as wide as the card. A range gives the box of the text alone, so the
// graph and its labels keep the free space beside a short line.
function textRect(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect();
}

function isStill(state, pointer) {
  return (
    state.reducedMotion &&
    !pointer.active &&
    state.time > INTRO_MS &&
    state.activity < 0.001 &&
    state.floaters.length === 0 &&
    state.main.pts.length < DRAWABLE_PTS &&
    state.main.commits.length === 0 &&
    state.branches.every(
      (b) => b.pts.length < DRAWABLE_PTS && b.commits.length === 0,
    )
  );
}

function cardRects(card, refs) {
  const base = card.getBoundingClientRect();
  return (refs || [])
    .map((ref) => ref?.current && textRect(ref.current))
    .filter((r) => r && r.width > 0)
    .map((r) => ({
      x: r.left - base.left,
      y: r.top - base.top,
      w: r.width,
      h: r.height,
    }));
}

function unionRect(rects) {
  if (!rects.length) return null;
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const w = Math.max(...rects.map((r) => r.x + r.w)) - x;
  const h = Math.max(...rects.map((r) => r.y + r.h)) - y;
  return { x, y, w, h };
}

// The labels use one monospace stack, so one measured character gives every label's width.
const charWidths = new Map();
function charWidth(ctx, size) {
  if (!charWidths.has(size)) {
    ctx.font = `${size}px ${MONO}`;
    charWidths.set(size, ctx.measureText('0').width);
  }
  return charWidths.get(size);
}

function drawGitGraph(ctx, state, { dpr, heading, zones, idleFloor }) {
  const { time, main, branches, width } = state;
  const intro = Math.min(1, time / INTRO_MS);
  const soft = (idleFloor + (1 - idleFloor) * state.activity) * intro;
  const fade = (t) => Math.max(0, 1 - (time - t) / LIFE_MS) ** 0.6;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  for (const b of branches) drawPath(ctx, b.pts, b.color, fade, soft);
  drawPath(ctx, main.pts, main.color, fade, soft);
  // Under reduced motion a commit appears at full size, with no pulse.
  const now = state.reducedMotion ? Number.POSITIVE_INFINITY : time;
  for (const b of branches) {
    for (const c of b.commits) drawCommit(ctx, c, b.color, fade, soft, now);
  }
  for (const c of main.commits) {
    drawCommit(ctx, c, main.color, fade, soft, now);
  }

  for (const b of branches) {
    if (b.state === 'merged') continue;
    ctx.globalAlpha = soft;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const { head } = state;
  ctx.globalAlpha = soft;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(head.x, head.y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BG;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 2.5, 0, Math.PI * 2);
  ctx.fill();

  drawLabels(ctx, state, soft, heading);
  ctx.globalAlpha = 1;

  for (const zone of zones) clearZone(ctx, zone, width < NARROW);
}

// Labels in priority order. A label fades out where it would sit on a higher one or on the heading.
function drawLabels(ctx, state, soft, heading) {
  const { time, head, main, branches, floaters, width, height } = state;
  const labels = [];
  const add = (text, ax, dx, y, size, color, alpha, backed = true, dim = 0) => {
    if (alpha <= 0) return;
    const w = text.length * charWidth(ctx, size);
    // A label that does not fit to the right of its anchor goes to the left of it. Clamping it
    // into the card would put it on top of its own dot.
    const x = ax + dx + w > width - 4 ? ax - dx - w : ax + dx;
    const left = Math.max(4, Math.min(x, width - w - 4));
    const top = Math.max(4, Math.min(y - size, height - size - 8));
    labels.push({
      text,
      size,
      color,
      alpha,
      backed,
      dim,
      x: left,
      y: top,
      w,
      h: size,
    });
  };

  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    const age = (time - f.t) / 1000;
    const alpha = Math.min(1, (2.2 - age) / 0.7) * Math.min(1, age * 6) * 0.9;
    // Under reduced motion a message fades in place.
    const rise = state.reducedMotion ? 0 : age * 18;
    add(f.text, f.x - 12, 12, f.y - rise, 12, f.color, alpha, true, f.dim);
  }
  // After the floaters: the visitor's own commit message outranks the label that follows HEAD.
  add('HEAD -> main', head.x, 12, head.y + 20, 11, '#fff', 0.6);
  for (const b of branches) {
    if (b.state !== 'merged') add(b.name, b.x, 9, b.y - 9, 11, b.color, 0.75);
  }
  for (let i = main.commits.length - 1; i >= 0; i--) {
    const c = main.commits[i];
    const age = (time - c.t) / 1000;
    if (age >= HASH_S) break;
    // A click commit shows its hash in the floater.
    if (!c.hash || c.big) continue;
    add(c.hash, c.x, 9, c.y + 4, 10, '#fff', 0.5 * (1 - age / HASH_S), false);
  }

  const alphas = labelAlphas(labels, heading);
  let font = 0;
  for (let i = 0; i < labels.length; i++) {
    const l = labels[i];
    const alpha = l.alpha * alphas[i] * soft;
    if (alpha < 0.01) continue;
    if (l.size !== font) {
      font = l.size;
      ctx.font = `${font}px ${MONO}`;
    }
    if (l.backed) {
      ctx.globalAlpha = Math.min(1, alpha * 1.2) * 0.9;
      ctx.fillStyle = BG;
      ctx.fillRect(l.x - 3, l.y, l.w + 6, l.size + 4);
    }
    ctx.fillStyle = l.color;
    // The hash of a commit message is quieter than the message, as in `git log --oneline`.
    if (l.dim) {
      ctx.globalAlpha = alpha * 0.55;
      ctx.fillText(l.text.slice(0, l.dim), l.x, l.y + l.size);
    }
    ctx.globalAlpha = alpha;
    ctx.fillText(
      l.text.slice(l.dim),
      l.x + l.dim * charWidth(ctx, l.size),
      l.y + l.size,
    );
  }
}

// Quadratic curves through the midpoints, so the sampled trail reads as one smooth stroke.
function drawPath(ctx, pts, color, fade, soft) {
  if (pts.length < DRAWABLE_PTS) return;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  for (const [width, alpha] of [
    [7, 0.07],
    [1.75, 0.8],
  ]) {
    ctx.lineWidth = width;
    for (let i = 1; i < pts.length - 1; i += 6) {
      const end = Math.min(i + 6, pts.length - 1);
      ctx.globalAlpha = fade(pts[i].t) * alpha * soft;
      ctx.beginPath();
      ctx.moveTo((pts[i - 1].x + pts[i].x) / 2, (pts[i - 1].y + pts[i].y) / 2);
      for (let m = i; m < end; m++) {
        ctx.quadraticCurveTo(
          pts[m].x,
          pts[m].y,
          (pts[m].x + pts[m + 1].x) / 2,
          (pts[m].y + pts[m + 1].y) / 2,
        );
      }
      // The curve stops at the last midpoint. A merge can add its final point some way off, and
      // the stroke has to reach the merge commit.
      if (end === pts.length - 1) ctx.lineTo(pts[end].x, pts[end].y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawCommit(ctx, c, color, fade, soft, now) {
  const alpha = fade(c.t) * 0.85 * soft;
  if (alpha <= 0) return;
  const age = (now - c.t) / 1000;
  const radius = c.merge ? 5 : c.big ? 6.5 : 3.5;
  const stroke = c.merge ? '#fff' : color;
  // A new commit pops in with a small overshoot. Without it the dot appears from nothing.
  const p = Math.min(1, age / POP_S) - 1;
  const pop = 1 + 2.4 * p * p * p + 1.4 * p * p;
  ctx.lineWidth = 1.75;
  if ((c.big || c.merge) && age < PULSE_S) {
    const out = 1 - (1 - age / PULSE_S) ** 3;
    ctx.globalAlpha = alpha * 0.6 * (1 - age / PULSE_S);
    ctx.strokeStyle = c.merge ? c.color : stroke;
    ctx.beginPath();
    ctx.arc(c.x, c.y, radius + 3 + out * 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(c.x, c.y, radius * pop, 0, Math.PI * 2);
  ctx.fillStyle = c.merge ? c.color : BG;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// A soft elliptical hole behind each heading line, so the graph never fights the text. The radii
// scale with the line, or the ends of a long line fall on the faded rim. On a narrow card the text
// spans the full width, so the hole is tighter and lighter or it erases the band.
function clearZone(ctx, { x, y, w, h }, narrow) {
  const strength = narrow ? 0.82 : 0.9;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(w * 0.6 + (narrow ? 16 : 60), h * 0.6 + (narrow ? 24 : 45));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(0,0,0,${strength})`);
  g.addColorStop(0.85, `rgba(0,0,0,${strength * 0.9})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
