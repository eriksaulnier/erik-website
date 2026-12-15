# Replace the homepage particles with an interactive git graph

*   **Author:** Erik Saulnier
*   **Status:** Implemented
*   **Date:** 2026-11-20

## At a glance

- **Subject:** the homepage splash background, now a tsParticles network, becomes a git graph that the visitor draws with the mouse.
- **Pick:** "Git v2 (polished)" from the prototype at [git-graph-splash-prototype.html](git-graph-splash-prototype.html), tab 2. It is one plain canvas 2D component with no new dependencies, and two tsParticles packages are removed.
- **Size:** a small change, about half a day. It touches `components/splash/` and adds one module and one test file. The splash card also widens on the home route, which touches `components/layout/`. It also damps the heading entry spring, which jitters today.
- **Open:** nothing blocks the build. The calls the builder made are marked *(builder's call)* so the owner can check them.
- **Decision:** approved by the owner on 2026-11-20. The implementation plan follows.

## Intent

The current particle network looks good but feels random, and it has nothing to do with the owner's work. The owner wants something fun to play with using the mouse, tied to programming. A cloud of tech-stack icons was considered and rejected as boring.

Prototype rounds tried an ASCII code lens, circuit traces, an ASCII donut and a structured lane graph. The owner picked the free-drawn git graph: the cursor is `HEAD` on `main`, a fast flick forks a branch, and branches wander off and merge back.

## Goals, non-goals and anti-goals

**Goals**

- The visitor draws `main` with the mouse. A flick forks a named branch, a click makes a commit with a joke message, and branches merge back by themselves.
- The graph reads as a quiet background until someone touches it, and it MUST NOT compete with the heading.
- The motion is smooth at 60 fps on an ordinary laptop. It stays correct after a hidden tab, a page change or a resize.

**Non-goals**

- No change to the typed words, the header, the footer or the page transitions.
- No WebGL, and no new runtime dependency.

**Anti-goals.** The change fails, even if it works, when any of these is true:

- The heading is hard to read over the graph.
- The graph jumps, speeds up or snaps when the visitor comes back to the tab or the page.
- The trail looks jittery or scribbled. The owner rejected an earlier, sharper version as "pretty ugly".

## Constraints

- Next.js 13.3.1 on the Pages Router, built as a static export for Cloudflare. The canvas MUST start only on the client, inside `useEffect`.
- The splash sits inside `main.content`, the rounded `$dark-2` card in `components/layout`. The effect fills that card, not the window.
- Biome lints the build (`biome ci .`). Tests run with `node --test` on `test/*.test.mjs`. A module that the tests import MUST be `.mjs`, because the package has no `"type": "module"`.
- Framer Motion's `AnimatePresence` unmounts the page after its exit animation, so the animation loop MUST stop on unmount.

## Approaches

| Approach | Trade-off | Verdict |
|---|---|---|
| Plain canvas 2D component, with the motion logic in a pure `.mjs` module | No dependency. The logic is testable under `node --test`. The prototype ran at about 3 ms of CPU per frame without a GPU. | **Picked** |
| A tsParticles plugin | It keeps the library's bundle and fights its particle model, because branches are paths, not particles. | Rejected |
| A WebGL library such as Pixi | It adds a dependency to fix a speed problem the effect does not have. | Rejected |

## Design

### Parts

```mermaid
flowchart LR
  Splash["Splash (splash.js)"] --> GG["GitGraph component (git-graph-canvas.js)"]
  GG -->|"creates, steps, resizes"| Sim["createGitGraph() (git-graph.mjs), pure state and update"]
  GG -->|"draws state each frame"| Draw["drawGitGraph() (git-graph-canvas.js)"]
  GG -->|"reads each frame"| Hero["heading and subheading rects (refs from Splash)"]
  Test["test/git-graph.test.mjs"] --> Sim
```

- `components/splash/git-graph.mjs` holds the state and the update step. It has no DOM, React or canvas access. Its inputs are the frame delta, the pointer state, the card size and a random source, so tests can drive it deterministically.
- `components/splash/git-graph-canvas.js` is the React component. Webpack resolves `./git-graph` to the `.mjs` file first, so the component cannot share its name. It owns the `<canvas>`, the `requestAnimationFrame` loop, the pointer listeners, a `ResizeObserver` on the card and the drawing code.
- `components/splash/splash.js` drops `Particles`, renders `<GitGraph>` in its place, and passes refs to the heading and the subheading for the clear zone.
- Removed: `react-tsparticles`, `tsparticles-slim` and `components/splash/particlesjs-config.json`.
- `splash.module.scss` changes the splash background from `$primary-dark` to transparent, so the dark card shows through. The owner chose the dark card over the blue.

### Branch lifecycle

```mermaid
stateDiagram-v2
  [*] --> out: fast flick, or every 3.4 s when idle
  out --> back: after 1.0 to 2.1 s, or near the card edge
  back --> merged: within 16 px of HEAD
  merged --> [*]: trail fades out
```

- **out:** the branch starts at the flick velocity × 0.4, capped at 600 px/s or at the card's shorter side per second, whichever is lower. On a phone-width card the full speed would reach the far edge before the branch can turn. It wanders, and its speed eases toward 220 px/s.
- **Fork at an edge:** a fork aimed at an edge less than 0.35 s away leaves on the mirrored heading, into the card. Otherwise it would turn back at once and merge where it started.
- **Fork angle:** a flick runs along `main`, so a branch on the same heading would be drawn on top of it. A flick fork leaves 0.6 rad off the flick, on alternating sides. That side is the branch's lane.
- **out → back at the edge:** a branch that would cross the 30 px edge margin within 0.35 s starts its return early. It MUST NOT bounce off the edge, because a bounce draws a sharp corner.
- **back:** the branch steers toward `HEAD`. Its speed rises with time in this state and MUST be capped at 1,400 px/s. The cap and the simulation clock below together prevent the hidden-tab speed-up. A branch that points away from `HEAD` makes a U-turn at 6 rad/s and slows toward 340 px/s while it turns. Blending its velocity instead would pass through zero and draw a spike.
- **Return lanes:** a returning branch aims up to 70 px beside `HEAD`, on its lane's side, so branches do not share one approach line. The offset fades out within 320 px of `HEAD` and is gone at 120 px, where the branch steers harder to merge. A branch that still chases `HEAD` 3 s after it turned back gives its lane up and flies straight at it. While a branch keeps its lane, one frame MUST NOT turn it more than 0.3 rad.
- **Edges on the return:** a returning branch MUST NOT run along the card border, where the position clamp draws it as a flat line. Four rules work against it. The merge distance grows with the speed, 16 px plus 0.02 s of travel, because a fast branch that just misses `HEAD` overshoots into the edge behind it. Within 140 px of an edge the U-turn turns toward the inside of the card, whichever side `HEAD` is on. The lane aim point stays 30 px inside the card, except that it reaches out to a `HEAD` that sits nearer the edge. A branch that is nearer an edge than `HEAD` aims up to 200 px further inside. A branch still touches the border when `HEAD` itself sits there. One case is not closed: on a wide card, a branch that chases a `HEAD` moving fast within about 80 px of an edge can still cut into the border for a few frames.
- **merged:** a branch merges only after it has lived 0.3 s, so a branch that turns back right after its fork flies a loop first. The merge test covers the whole step of a frame, not only its end point: a fast branch moves more than the 16 px merge distance in one frame, and one that steps over `HEAD` would circle back faster and miss again. `main` gets a merge commit filled with the branch color, and the text "Merge branch '<name>'" floats up and fades.
- At most 5 branches live at once, and forks are at least 450 ms apart.
- **Idle forks** start 2.4 s after the page loads, so `main` has a trail to fork from. Idle keeps at most 2 live branches.

### Behavior the prototype settled

The prototype file is the reference for every value. These are the ones that matter:

- **HEAD motion.** `HEAD` follows its target through a critically damped spring (ω = 9), so it eases in without overshooting. With the mouse in the card, the target is the pointer.
- **Idle and leaving.** When the pointer has been still for 2.5 s or leaves the card, the target becomes a wanderer that starts at `HEAD`'s position and heading. It moves at 120 px/s, turns gently and steers away from a 90 px margin. `main` MUST continue from where the visitor left it and MUST NOT jump to another path.
- **Trail.** `main` adds a point every 4 px and a commit every 90 px. Points and commits fade over 6 s. Each path is drawn as quadratic curves through the midpoints of its points, in two passes: a 7 px glow at alpha 0.07 and a 1.75 px line at alpha 0.8.
- **Softness.** Every draw is multiplied by `0.6 + 0.4 × activity`, or `0.8 + 0.2 × activity` on a device without hover. Activity rises toward 1 while the pointer moves and decays slowly to 0. The whole graph fades in over 0.7 s.
- **Card width.** On the home route the layout column widens from 1300 px to 1900 px, so the card runs to the screen edges with the page padding. The header and footer contents stay in their own column and do not move. The column animates its width over 0.45 s when the route changes, while the pages cross-fade. Under reduced motion the width changes at once. The cap is there because on an ultrawide screen an uncapped card leaves the heading alone in the middle. The idle wanderer stays in the middle 1300 px of a wider card, so the idle graph stays near the heading. Only the pointer takes `HEAD` to the sides.
- **First paint.** `HEAD` starts in the larger free band beside the heading, at 30% to 40% of the middle band (see **Card width**), and its first sweep runs toward the far side. At the card center it sat behind the clear zone, and the visitor saw almost nothing. A card with no free band keeps the centered start.
- **Text.** Hashes on `main` commits fade over 2.5 s. Branch names sit at each live branch's head, and the label `HEAD -> main` follows `HEAD`. A click commit shows a dim hash and a joke message. The six branch colors stay.
- **Label collisions.** Labels have a priority: commit and merge messages, then `HEAD -> main`, then branch names, then hashes. A label fades out within 14 px of a higher label or of the heading text. Labels MUST NOT move to dodge each other, because a label that changes position flickers. A label that does not fit to the right of its dot goes to the left of it. All but the hashes have a dark backing, so a line behind them does not cut the text. `components/splash/label-layout.mjs` holds the fade rule.
- **Messages and names.** Each list is drawn from a shuffled bag, so a message does not repeat until the list is used up. No two live branches share a name. A name that is in use stays in the bag for a later fork.
- **Feedback.** A new commit pops in over 0.18 s with a small overshoot. A click commit and a merge send out one ring over 0.6 s.
- **Clear zone.** A soft elliptical gradient erases about 90% of the graph behind each heading line (about 80% on a narrow card). The radii scale with the line. The rects are the text boxes, read from a `Range` every frame, because the headings are full-width blocks and the typed subheading changes width.

### Time and lifecycle

- **Simulation clock.** Every age, fade and timer uses a clock that only advances by the clamped frame delta (at most 50 ms). The wall clock MUST NOT reach the simulation. This fixes the bug the owner found in the prototype, where branches charged off after a tab switch.
- **Hidden tab.** On `visibilitychange` back to visible, the loop resets its last timestamp, so the first frame is one normal step.
- **Page change.** On unmount, the component cancels the frame, disconnects the observer and removes its listeners. Coming back to the homepage starts a fresh, empty graph.
- **Resize.** The card size feeds the simulation. The canvas backing size is `size × devicePixelRatio`, capped at 2. State is kept across a resize.

### Heading entry

The heading letters and the subheading use `{ type: 'spring', stiffness: 300 }` with Framer Motion's default damping of 10. That gives a damping ratio of about 0.29. Measured in the dev server, each letter overshoots from +15 px to −5.2 px, swings to +2.1 px and then to −0.8 px. Its horizontal scale wobbles 1.07 → 0.97 → 1.01 over about 600 ms, and then it snaps to rest. The owner sees this as jitter.

- Both springs MUST set `damping: 26`, a damping ratio of about 0.75. The letter then settles with less than 0.5 px of overshoot and does not swing back.
- The stagger (0.1 s per letter), the start offsets (`y: 15`, `scaleX: 0.8`) and the subheading delay stay as they are.
- The check: sample the first letter's transform on every frame, as the measurement above did. The translate MUST NOT change sign more than once.

### Calls the builder made

- *(builder's call)* With `prefers-reduced-motion: reduce`, the idle wanderer and its automatic forks are off. The graph moves only while the visitor moves the pointer, and it stops 0.25 s after the pointer does, not after the usual 2.5 s. The fade-outs stay. The commit pop and the rings are off, and a message fades in place without rising. Once the graph has settled, the canvas is not drawn again until something changes.
- *(builder's call)* Touch uses the same pointer events. The splash sets `touch-action: pinch-zoom`: a drag in any direction draws, a pinch still zooms, and a tap commits. The layout uses `100svh`, so the homepage fits the visible viewport and the footer needs no scroll. On a phone the idle wanderer runs, so the card is not empty.
- *(builder's call)* The canvas sits in a wrapper `<div aria-hidden="true">` and is decoration only. Biome rejects `aria-hidden` on the canvas itself. The heading stays the accessible content.
- *(builder's call)* Branch names, commit messages and colors are constants in `git-graph.mjs`. They do not go into Keystatic content.

## Testing

`test/git-graph.test.mjs` drives the pure module with a seeded random source:

- After a simulated hidden gap, the clamped frame step keeps every branch speed at or below the cap.
- When the pointer goes idle, `HEAD`'s next target starts at its last position. No jump larger than one frame of motion occurs.
- Branches reach `merged`, and the live count never goes above 5.
- Points and commits older than 6 simulated seconds are removed.
- `HEAD` starts outside the heading, and the first idle fork waits for the trail.
- Messages do not repeat within a pass of the list, live branch names are unique, and names are used evenly.
- A flick on a phone-width card, or at a nearby edge, forks a branch that does not merge at once.
- A flick fork leaves `main` at an angle on alternating sides, and branches on opposite sides return in separate lanes.
- Branches still merge at 20 fps, after a flick and while idle.
- Returning branches do not run along the card edge on a phone-width card, and a branch still merges into a `HEAD` that sits at the edge.
- On a wide card the idle graph starts and stays in the middle band, and comes back to it from an edge without a jump.
- A branch that reaches the card edge turns back with no sharp corner and stays inside the card.

`test/label-layout.test.mjs` covers the label fade rule.

The owner checks the look by hand in the dev server. The checklist: the trail is smooth, the heading is clear, the graph continues where it was after a tab switch, and it starts fresh after a page change.

## Left to the builder

- Splitting the drawing code into helpers, and naming them.
- Whether the random source is injected as a function or as a seed.
- The exact clear-zone padding, as long as the heading stays readable at every breakpoint.
