# Uses Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `/about/uses` with an interactive desk (clickable boxes over an image, details card) and a software section filtered by Both / macOS / Windows.

**Architecture:** Two new Keystatic page blocks, `desk` and `software`, rendered through the existing `blockComponents` map. Pure helpers in `lib/uses.mjs` validate desk boxes at build time and filter software by platform. The desk graphic is an ordinary image field, so a later graphic swap is a content change only.

**Tech Stack:** Next 13.3 (pages router), React 18, SCSS modules, Framer Motion 10, react-icons 4.8, Keystatic 0.6.10, `node --test`.

## Status: record of the build

This plan is the record of how the uses page was built in PR #19. Its tasks are kept as written. The spec, `docs/designs/uses-page.md`, describes what ships, and this plan does not. The build diverged from it in these places:

- **Chips:** the chips show below the `mobile-up` breakpoint and on any touch screen (`any-pointer: coarse`), not only below the breakpoint.
- **Card heading:** the item name in the details card is an `h3`, not an `h2`.
- **Selection:** nothing is selected on load, and the card shows a hint, not the first item. The selection clears on a click on empty art, a click outside the block, Escape, or a second click on the item or chip.
- **Spotlight:** the dim fades in on a pick. An SVG mask cuts one merged hole per item, and one merged outline ring follows it (`outlinePath`). Hover draws a fainter ring. Nothing uses a box shadow, on the boxes or on the stage.
- **Content:** `content/pages/about/uses.yaml` is edited in place. The `docs/designs/uses-page-content.yaml` fixture that Task 2 copies was removed.
- **Software logos:** software items have an optional `logo` image, and `validateSoftware` fails the build on a logo path that is not root-relative or does not exist.
- **Callout:** a `callout` block on the about page, titled "My desk and setup", links to the uses page.
- **Items:** the desk has 20 items, not 18.
- **Art:** the desk graphic is a layered SVG with `data-item` attributes and `hotspotSpecs` metadata, edited by hand. `scripts/measure-desk.mjs` measures its click boxes.

**Spec:** `docs/designs/uses-page.md`. Read it before starting. The mockup the spec calls "A" is described there in enough detail. You do not need the canvas.

## Global Constraints

- No new dependencies.
- Run `mise trust && mise install && mise exec -- pnpm install` first if `node_modules` is missing.
- Commit subjects use Conventional Commits, imperative, lowercase, ≤72 chars, no trailing period.
- Every text file ends with a newline. Biome formats JS: run `pnpm format` before each commit.
- Comments explain why, never what.
- Fail fast: validation errors throw with a message that names the page and the item.
- Reduced motion MUST be honored: use `useAllowsMotion` from `lib/motion-preference.js` and a `prefers-reduced-motion` media query for CSS animation.
- Every control is a real `<button>` with `aria-pressed` where it toggles. Touch targets are ≥44 px except the image boxes, which have the chip fallback.
- No placeholder copy (`[Model to confirm]`, `TBD`) on the page. Blank fields are omitted.

## Review Focus

1. **A box that falls outside the image** (for example `x: 95, width: 10`) should fail the build with the item's name, not render off-image. Task 1 pins it.
2. **An item with two boxes** (the speakers) should highlight both boxes when selected and show one dot. Task 3 pins it.
3. **A software filter that empties a category** (macOS hides Apps) should drop the heading, not show an empty card. Task 1 pins it.
4. **A blank `link`, `description` or `specs`** should leave no empty row, label or link in the card. Task 3 pins it.
5. **Reduced motion** should stop the dot pulse and make the card swap instant. Task 3 pins it in the browser check.

---

### Task 1: Pure helpers `validateDesk` and `filterSoftware`

**Files:**
- Create: `lib/uses.mjs`
- Test: `test/uses.test.mjs`

**Interfaces:**
- Produces: `validateDesk(desk: {items: Item[]}, label: string): void`, which throws `Error` on the first bad item. `Item = {name: string, boxes: {x, y, width, height: number}[]}`.
- Produces: `filterSoftware(categories: {label, items: {platforms: string[]}[]}[], platform: 'both' | 'macos' | 'windows'): same shape`. It never mutates its input.
- Produces: `sortBoxesByArea(items: Item[]): {item: Item, index: number, box: Box, first: boolean}[]`. It flattens every box, sorts largest area first (a stable sort), and keeps `first: true` on each item's first box (used for the dot).

- [ ] **Step 1: Write the failing tests** in `test/uses.test.mjs`. Use `node:test` and `node:assert/strict`, as `test/content.test.mjs` does:
  - `validateDesk accepts a valid desk`: one item `{name: 'PC', boxes: [{x: 10, y: 10, width: 20, height: 20}]}`, so it does not throw.
  - `validateDesk rejects an item with no name`: `assert.throws(..., /about\/uses.*item 1/)`.
  - `validateDesk rejects an item with no boxes`: `boxes: []` throws `/Speakers.*box/`.
  - `validateDesk rejects a box past the right edge`: `{x: 95, width: 10, y: 0, height: 10}` throws `/Speakers.*outside the image/`.
  - `validateDesk rejects a missing or negative value`: `{x: -1, ...}` and a box missing `height` both throw.
  - `filterSoftware keeps everything for both`: deepEqual input.
  - `filterSoftware drops items and empty categories`: categories `[{label: 'Terminal', items: [mac, win]}, {label: 'Apps', items: [win]}]` with `'macos'` gives `[{label: 'Terminal', items: [mac]}]`.
  - `filterSoftware does not mutate input`: deepEqual against a `structuredClone` taken before the call.
  - `sortBoxesByArea puts small boxes last and marks first boxes`: two items, the first with boxes of area 100 and 400 and the second with one box of area 50. The output areas are `[400, 100, 50]`, and `first` is true only on item 0's area-100 box and item 1's box.

- [ ] **Step 2: Run and see them fail**

Run: `mise exec -- node --test test/uses.test.mjs`
Expected: FAIL, `Cannot find module '../lib/uses.mjs'`.

- [ ] **Step 3: Implement the three functions in `lib/uses.mjs`.** Error format: `` `Desk item ${n} (${name}) in ${label}: ${reason}` ``, with `n` counted from 1 and the name `unnamed` when it is missing. The reasons are `has no name`, `needs at least one box`, `box ${i} is missing ${key}`, and `box ${i} falls outside the image`.

- [ ] **Step 4: Run and see them pass**

Run: `mise exec -- node --test test/uses.test.mjs`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add lib/uses.mjs test/uses.test.mjs
git commit -m "feat: add desk validation and software filter helpers"
```

### Task 2: Schema, loader and content

**Files:**
- Modify: `keystatic.config.mjs` (the `blocks` field around line 125. Add `desk` and `software` after `experience`.)
- Modify: `lib/content.mjs` (`transformBlocks` and `getPage`)
- Modify: `content/pages/about/uses.yaml` (replace the whole file)
- Delete: `public/images/pages/about/uses/desk-2023.png`
- Modify: `test/content.test.mjs`

**Interfaces:**
- Consumes: `validateDesk` from Task 1.
- Produces: page props where `blocks[0]` is `{discriminant: 'desk', value: {title, intro, image: {src, alt, width, height, blurDataURL, placeholder}, items}}` and `blocks[1]` is `{discriminant: 'software', value: {title, categories}}`.

- [ ] **Step 1: Write the failing test.** In `test/content.test.mjs`:
  - Change `getPage turns Markdoc bodies into plain JSON trees` to read `getPage('about')`. Drop the `Image` lookup and the `desk-2023.png` assertion. Keep the array and JSON round-trip checks.
  - Add `uses page loads a desk block and a software block`: `blocks.map(b => b.discriminant)` deepEquals `['desk', 'software']`. `blocks[0].value.items.length` is 18. `blocks[0].value.items[0].name` is `'Desktop PC'`. The speakers item has 2 boxes. `blocks[1].value.categories.length` is 8.

- [ ] **Step 2: Run and see it fail**

Run: `mise exec -- node --test test/content.test.mjs`
Expected: FAIL. The discriminants are `content`.

- [ ] **Step 3: Add the schemas.** In `desk`:
  - `title` and `intro` are `fields.text`.
  - `image` uses the existing `image('Image', 'pages')` helper.
  - `items` is `fields.array(fields.object({...}))` with `itemLabel` set to the name.
  - Each item has `name` (required), `category`, `description` (multiline), `link` (`fields.url`), `boxes` and `specs`.
  - `boxes` is an array of `{x, y, width, height}`, each `fields.number({validation: {min: 0, max: 100, isRequired: true}})`, with array validation `length: {min: 1}`.
  - `specs` is an array of `{label, value}`.

  In `software`:
  - `title` is `fields.text`.
  - `categories` is an array of `{label, items}`.
  - Each item has `name` (required), `note`, `icon` (with the description "react-icons name, for example SiDocker; blank shows initials"), `link` and `platforms`.
  - `platforms` is `fields.multiselect` with options `macos` labeled "macOS" and `windows` labeled "Windows", defaulting to both.

- [ ] **Step 4: Validate on load.** `getPage(slug)` passes `slug` to `transformBlocks(blocks, slug)`. For a `desk` block, that calls `validateDesk(block.value, \`pages/${slug}\`)` and returns the block unchanged.

- [ ] **Step 5: Replace the content.** Copy `docs/designs/uses-page-content.yaml` byte for byte to `content/pages/about/uses.yaml`. Delete `desk-2023.png`. The stand-in image already exists at `public/images/pages/about/uses/blocks/0/value/image/src.svg`. Do not move it.

- [ ] **Step 6: Run the whole suite**

Run: `mise exec -- pnpm test`
Expected: all pass. That includes `resolveImages` reading the SVG, through the `[...slug]` page props in the next task's build check.

- [ ] **Step 7: Commit**

```bash
git add keystatic.config.mjs lib/content.mjs content/pages/about/uses.yaml test/content.test.mjs public/images/pages/about/uses
git commit -m "feat: add desk and software blocks to the uses page content"
```

### Task 3: `DeskBlock` component

**Files:**
- Create: `components/blocks/desk-block/index.js`, `desk-block.js`, `desk-block.module.scss`. Follow the folder shape of `components/blocks/technology-block/`.
- Modify: `components/blocks/index.js` (register `desk: DeskBlock`)

**Interfaces:**
- Consumes: `sortBoxesByArea` from Task 1, and the `desk` value shape from Task 2.
- Produces: `export default function DeskBlock({ data: { title, intro, image, items } })`.

- [ ] **Step 1: Build the stage.** It is a `position: relative; overflow: hidden; border-radius: 10px` wrapper:
  - Render `next/image` with the resolved `image` props, `sizes="(min-width: 75em) 1136px, 100vw"`, and `alt`.
  - Over it, render one `<button>` per `sortBoxesByArea(items)` entry, absolutely positioned with `left/top/width/height` in `%`.
  - Each button has `aria-label={item.name}`, `aria-pressed`, and `onClick` that selects `index`.
  - Selected state is `useState(0)`, so the first item is selected on load.
- [ ] **Step 2: Style the highlight.** Use the mockup values:
  - **Hover and focus-visible:** `outline: 2px solid rgba(116,192,252,0.85); outline-offset: 3px; background: rgba(116,192,252,0.08)`.
  - **Selected:** `box-shadow: 0 0 0 9999px rgba(0,0,0,0.55)` with the same outline. Apply the shadow only on the item's first box. Apply the outline on all its boxes, so the speakers dim the image once and ring both.
  - **Unselected first boxes:** a 10 px `#74c0fc` dot at top center (`top: -5px`) that pulses with `box-shadow` 0 → 10 px over 2.4 s. The animation is `none` under `prefers-reduced-motion: reduce`.
- [ ] **Step 3: Build the details card.** It sits under the stage:
  - Background is `$dark-2` and padding is 24 px 28 px.
  - Show the category in uppercase, 12 px, color `#74c0fc`. Show the name as an `h2` and the description as a `p`.
  - Show `Product page →` only when `link` is set.
  - Show `specs` as a `dl` grid (`110px 1fr`) only when it is non-empty.
  - Wrap the content in Framer `AnimatePresence mode="wait"`, keyed by index, with an opacity fade of 0.15 s. Use `transition={{ duration: allowsMotion ? 0.15 : 0 }}` from `useAllowsMotion()`.
  - If `intro` is set, render it above the stage. Style it like the mockup: 18 px, `#a9b1ba`.
- [ ] **Step 4: Add the phone fallback.** Below the `mobile-up` breakpoint (`@include mobile-up` hides it, from `styles/_mixins.scss`), render a wrapping row of chip buttons, one per item in YAML order, with `min-height: 44px` and `aria-pressed`. Clicking a chip selects that item.
- [ ] **Step 5: Check it in a browser.** Run `pnpm dev:site`, open `/about/uses` in Orca's browser (load the `orca-cli` skill), and check each of these:
  1. Each box selects its item. The speakers ring both boxes.
  2. Tab reaches every box, and Enter selects it.
  3. At 375 px wide the chips appear, and at 1280 px they are hidden.
  4. With reduced motion emulated, the dots are still and the card swap is instant.
  5. A blank item, such as Logitech light, shows only the category and the name.
- [ ] **Step 6: Commit**

```bash
git add components/blocks/desk-block components/blocks/index.js
git commit -m "feat: add the interactive desk block"
```

### Task 4: `SoftwareBlock` component

**Files:**
- Create: `components/blocks/software-block/index.js`, `software-block.js`, `software-block.module.scss`
- Modify: `components/blocks/index.js` (register `software: SoftwareBlock`)

**Interfaces:**
- Consumes: `filterSoftware` from Task 1, the `software` value shape from Task 2, and `DynamicIcon` from `components/icon.js`.
- Produces: `export default function SoftwareBlock({ data: { title, categories } })`.

- [ ] **Step 1: Build the header row.** Put the title `h2` on the left and three pill buttons on the right: `Both`, `macOS`, `Windows`, mapping to `both`, `macos` and `windows`. They sit in a `role="group" aria-label="Filter by platform"`, each with `aria-pressed` and `min-height: 44px`. The selected pill uses `$primary` (`#1971c2`). The others are transparent with a `$dark-3` border. The default is `both`.
- [ ] **Step 2: Build the grid.** Use `grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 20px`, with one `$dark-2` card per category from `filterSoftware(categories, platform)`:
  - Each card has the uppercase category label and a list of items.
  - An item has a 40 px tile: `DynamicIcon` when `icon` is set, otherwise the first two letters of the name on a color cycled from `['#1971c2','#0c8599','#2f9e44','#e8590c','#ae3ec9','#c2255c','#5c7cfa','#868e96']`.
  - Then the name, as a link when `link` is set. Then `macOS` and `Windows` badges on `$dark-3`, and the note when it is set.
- [ ] **Step 3: Check it in a browser.** Check each of these:
  1. macOS hides Windows Terminal, WSL2 Ubuntu and the whole Apps card.
  2. Windows hides Ghostty.
  3. Both shows all 8 categories.
- [ ] **Step 4: Commit**

```bash
git add components/blocks/software-block components/blocks/index.js
git commit -m "feat: add the software block with a platform filter"
```

### Task 5: Full verification

- [ ] **Step 1:** Run `mise exec -- pnpm test`. Expected: all pass.
- [ ] **Step 2:** Run `mise exec -- pnpm build`. Expected: `biome ci` is clean, `next build` succeeds, and `/about/uses` is listed as a static page.
- [ ] **Step 3:** Run `mise exec -- pnpm dev:admin`. In Keystatic, open Pages › about/uses and check that both blocks load and the 18 items list by name. Do **not** save, because a save may rewrite paths.
- [ ] **Step 4:** Report the evidence: the command output for steps 1 and 2, and what the browser checks in Tasks 3 and 4 showed. Name anything you did not check.
