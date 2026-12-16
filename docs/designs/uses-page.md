# Uses page overhaul

## At a glance

- **Subject:** replace the `/about/uses` list page with an interactive desk and a software section split by platform. The layout is mockup A from the [mockup canvas](https://claude.ai/artifact/8U1WZGVDuBNj7tYxKh3pzi).
- **Pick:** build now with the hand-drawn SVG as a stand-in graphic. The click areas are data, so a new graphic after the move needs no code change.
- **Size:** two new page blocks, their Keystatic schemas, one helper module with tests, and new page content. About a day.
- **Open:** seven hardware facts still need confirming (see Open facts). The page ships with those fields left blank, never with placeholder text.
- **Decision asked:** approve this design. Implementation planning comes next.

## Why

The current page is three Markdoc blocks: a 2023 desk photo and two flat bullet lists. The desk has changed since then, and the page says nothing about software. The owner wants something between the current page and roe.dev/uses. The desk becomes something you click to explore, and the software section shows what runs on macOS and what runs on Windows.

## Goals

- Click, tap or keyboard-select any item on the desk graphic to see its name, what it is and a link.
- The desktop PC item shows its full build.
- The software section can be filtered by **Both / macOS / Windows**.
- The graphic can be replaced by uploading a new image in Keystatic and editing the click boxes, without touching code.

## Non-goals

- The final graphic. The owner will make a better one after the move, probably with ChatGPT. The stand-in only has to be clean and correct.
- A visual box editor in Keystatic. Boxes are four numbers per item.
- Mockups B and C. The owner picked A.

## Anti-goals

- Placeholder copy such as `[Model to confirm]` on the live page.
- Click targets that only work with a mouse, or that are too small to hit on a phone with no fallback.
- Ignoring reduced motion. The site already honors it (#14).

## Constraints

- Next 13.3 pages router, SCSS modules, Framer Motion 10, and react-icons, all already in the repo. No new dependencies.
- Content lives in Keystatic YAML under `content/pages/about/uses.yaml` as `{discriminant, value}` blocks. Page rendering goes through `blockComponents` in `components/blocks/index.js`.
- An image field MUST store its file inside the entry's own folder, or the admin deletes the reference on save (`docs/designs/keystatic-spike.md`, result 2).
- `resolveImages` adds `width`, `height` and `blurDataURL` to every `{src: '/images/…'}` object through sharp. The stand-in is an SVG, so sharp must read SVG. librsvg in sharp's prebuilt binaries does, but the build is the check.
- Prompt is Starship on both machines, not Powerlevel10k.

## Approaches

| Approach | Trade-off | Verdict |
|---|---|---|
| Build now, and store click boxes as data over any image | The stand-in SVG becomes a flat image, so the highlight is an overlay rather than a recolored part | **Picked.** The graphic swap is content-only. |
| Ship software and the hardware list now, and add the desk later | Nothing thrown away, but the page ships without its main feature | Rejected |
| Wait for the new graphic | Nothing to build twice, nothing shipped | Rejected |

The mockup drew highlights inside the SVG by recoloring parts. A generated raster image has no parts, so the shipped version draws every highlight as an overlay. The stand-in and the final graphic then behave the same.

## How it fits together

```mermaid
flowchart LR
  Y[uses.yaml<br/>desk + software blocks] --> K[Keystatic schema<br/>keystatic.config.mjs]
  Y --> G[getPage + resolveImages<br/>build time]
  G --> V[validateDesk<br/>lib/uses.mjs]
  V --> D[DeskBlock<br/>image, hotspot buttons, details card]
  G --> S[SoftwareBlock<br/>platform filter, grouped cards]
  S --> F[filterSoftware<br/>lib/uses.mjs]
```

`validateDesk` runs at build time and fails the build with a message that names the item. `filterSoftware` is a pure function, so it can be unit-tested.

## Desk block (`discriminant: desk`)

### Content shape

```yaml
- discriminant: desk
  value:
    title: Desk                      # optional heading
    intro: Click anything on the desk.
    image: { src: /images/pages/about/uses/blocks/0/value/image/src.svg, alt: "Illustration of the desk setup" }
    items:
      - name: Desktop PC
        category: Computer           # free text, shown above the name
        description: NZXT H5 Flow, under the desk. Windows 11 with WSL2.
        link: ''                     # optional
        boxes:                       # one or more, percent of the image
          - { x: 71.5, y: 70.9, width: 8.7, height: 20 }
        specs:                       # optional label/value rows
          - { label: CPU, value: AMD Ryzen 9 5900X }
```

The first item is selected on load. Order the list with that in mind. The builder sets the starting order, with the PC first because its build table makes the best first impression.

### Behavior

- Each item renders as a `<button>` that sits absolutely over the image at each of its `boxes`. Each button has `aria-label` set to the name and `aria-pressed` set to its selected state. Selecting an item updates the details card under the image.
- **Selected highlight:** a spotlight. An SVG mask over the image dims everything except the selected item's boxes, with one hole per box, and each box gets a soft outline ring. This works on any image, and an item with two boxes, such as the speakers, stays lit in both.
- **Hover and focus:** an outline ring on the box, matching the mockup.
- **Discoverability:** a small dot sits at the top center of the first box of each item that is not selected. The dot pulses, and the pulse stops under `prefers-reduced-motion`.
- **Details card:** category label, name, description, an optional "Product page →" link, and the optional `specs` grid. Swapping the content cross-fades with Framer Motion. The fade is instant under reduced motion, through `lib/motion-preference.js`.
- **Small screens:** a phone shrinks the boxes below a 44 px touch target. Below the site's mobile breakpoint, and on any touch screen, a row of item chips appears under the details card, and each chip selects its item. The boxes stay active. (Builder's call: the mockup has no chips. They are the accessible fallback.)

- **Blank fields:** an empty `description`, `link` or `specs` is left out of the card, never shown as an empty row. Validation requires only `name` and at least one box.
- **Intro line:** the block has an optional `intro` text field, shown above the image. Starting value: "Click anything on the desk."

### Page order

The page `heading` ("Stuff that I use") stays. The desk is block 0 and software is block 1, so the image lives at `/images/pages/about/uses/blocks/0/value/image/src.svg`. The path follows the block index, per the spike's result 2. (Builder's call.)

### Stand-in graphic

The stand-in is already in the repo at `public/images/pages/about/uses/blocks/0/value/image/src.svg` (1200 × 660). It was exported from the mockup's `Desk.dc.html` with the "solid" palette and no highlight state. sharp renders it at 1200 × 660, which `resolveImages` needs.

Every hardware item below gets a box. Values are in viewBox units, and the YAML stores percent: `x / 12`, `y / 6.6`, `width / 12`, `height / 6.6`.

| Item | x | y | w | h |
|---|---|---|---|---|
| Alienware AW3821DW | 320 | 140 | 560 | 172 |
| ASUS VG27BQ | 148 | 78 | 154 | 254 |
| Logitech C922x | 568 | 130 | 64 | 24 |
| Logitech light | 284 | 78 | 182 | 34 |
| RØDE PodMic | 952 | 272 | 80 | 48 |
| RØDE arm | 840 | 296 | 110 | 100 |
| Elgato Wave XLR | 876 | 364 | 66 | 32 |
| Vanatoo speakers (left) | 356 | 320 | 62 | 76 |
| Vanatoo speakers (right) | 782 | 320 | 62 | 76 |
| Headphones | 1050 | 458 | 68 | 80 |
| Keychron K3 Pro | 418 | 402 | 184 | 40 |
| MX Vertical | 648 | 394 | 50 | 38 |
| G Pro X Superlight | 706 | 394 | 32 | 22 |
| Glorious mousepad | 330 | 392 | 520 | 50 |
| SmartDesk 2 | 100 | 444 | 1000 | 26 |
| Embody | 232 | 462 | 170 | 194 |
| Desktop PC | 858 | 468 | 104 | 132 |
| APC UPS | 814 | 520 | 40 | 80 |
| The cat | 944 | 344 | 92 | 64 |

The speakers have two boxes, so `box` is a list: `boxes: [{x, y, width, height}, …]`, and most items have one. Boxes overlap where parts overlap. Buttons render largest box first, by area, so smaller parts sit on top of larger ones. The chair box starts below the desk edge, so the two do not overlap.

## Software block (`discriminant: software`)

### Content shape

```yaml
- discriminant: software
  value:
    title: Software
    categories:
      - label: Terminal
        items:
          - name: Ghostty
            note: ''                 # optional one-liner
            icon: SiGhostty          # optional react-icons name; monogram tile if blank or not found
            link: https://ghostty.org
            platforms: [macos]       # macos, windows, or both
```

### Behavior

- Filter pills **Both / macOS / Windows** are real buttons with `aria-pressed`. The default is Both.
- `filterSoftware(categories, platform)` returns the categories with non-matching items removed, and drops categories that end up empty.
- Each card shows the icon or a monogram tile, the name, macOS and Windows badges, and the note. The grid uses `repeat(auto-fill, minmax(330px, 1fr))`, as in the mockup.

### Starting content

This comes from the dotfiles repo and this machine. The owner confirmed it in the mockups.

| Category | Items |
|---|---|
| Editor | VS Code (Dank Mono, Synthwave Black, Material Icons), Dank Mono font. Both. |
| Terminal | Ghostty (macOS), Windows Terminal with DankMono Nerd Font and Tango Dark (Windows) |
| Shell | zsh + zinit, Starship, tmux. Both. |
| Command line | bat, eza, fd, ripgrep, delta, lazygit, zoxide, fzf. Both. |
| Environment | WSL2 Ubuntu (Windows), mise, chezmoi. Both. |
| Browser | Zen. Both. |
| Agents | Orca, Claude Code. Both. |
| Apps | Obsidian, Docker Desktop. Windows (Mac use unconfirmed). |

## Hardware content

| Category | Item |
|---|---|
| Display | Alienware AW3821DW (center). ASUS TUF VG27BQ (vertical, left). Logitech C922x. Logitech light. |
| Audio | RØDE PodMic on a RØDE low-profile arm. Elgato Wave XLR. Vanatoo Transparent Zero. Headphones. |
| Input | Keychron K3 Pro (Gateron Brown, NuPhy nSA keycaps). Logitech MX Vertical. Logitech G Pro X Superlight. Glorious Stitch Cloth XXL. |
| Furniture | Autonomous SmartDesk 2 Premium. Herman Miller Embody Gaming. |
| Computer | Desktop PC in an NZXT H5 Flow: Ryzen 9 5900X, RTX 4080 SUPER, 64 GB DDR4, NZXT N7 B550, WD_BLACK SN850X 2 TB + Samsung 980 PRO 2 TB. APC UPS. |
| Other | The cat. |

Links carry over from the current `uses.yaml` where the product is unchanged. The 2023 photo and both old lists are removed.

### Open facts

These ship blank or are left out until the owner answers:

1. The Logitech light model.
2. The RØDE arm model.
3. Whether the Arctis 7 and WH-1000XM3 are still the headphones.
4. Whether the Kraken X63 cooler and C750 power supply are still in the build.
5. The APC model.
6. The cat's name.
7. Whether Obsidian and Docker run on the Mac.

## Keystatic

Add `desk` and `software` to the `blocks` field in `keystatic.config.mjs`, next to `content`, `technology` and `experience`. Use `fields.number` for the box values, with validation from 0 to 100. Use `fields.multiselect` for platforms. Item labels in the admin show the item name.

## Validation and errors

`validateDesk(block, label)` MUST throw at build time when any of these holds:

- an item has no name
- an item has no boxes, or a box value is missing or falls outside 0 to 100
- `x + width` or `y + height` is over 100

The message names the page and the item. This follows the fail-fast pattern that `resolveImages` already uses.

## Testing

- `node --test` unit tests for `filterSoftware` and `validateDesk` in `test/uses.test.mjs`, written test-first.
- Extend `test/content.test.mjs` so it checks that the uses page loads with both blocks.
- `pnpm build`, which runs `biome ci` and `next build`, MUST pass. Among other things, it proves sharp reads the SVG.
- A browser check of `/about/uses` through Orca:
  1. Click each box.
  2. Tab through the boxes and select one with Enter.
  3. Check that the chips appear at phone width.
  4. Check that the dot pulse stops under reduced motion.
  5. Check that the filter pills work.

## Left to the builder

- File and component names inside `components/blocks/`.
- How much of the existing `content-block` SCSS the new blocks reuse.
- The exact icon names for software items, falling back to the monogram tile.
- The mobile breakpoint for the chips, taken from the site's existing mixins.
