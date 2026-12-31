# Uses page overhaul

## At a glance

- **Subject:** replace the `/about/uses` list page with an interactive desk and a software section split by platform. The layout is mockup A from the [mockup canvas](https://claude.ai/artifact/8U1WZGVDuBNj7tYxKh3pzi).
- **Pick:** an interactive desk over a layered SVG drawn with ChatGPT and now edited by hand. The click boxes are data in `uses.yaml`, measured from the SVG by `scripts/measure-desk.mjs`, so an art edit needs no code change.
- **Size:** three page blocks (desk, software, and the about-page callout), their Keystatic schemas, two helper modules with tests, a measure script, and new page content. The desk has 20 items and 33 boxes.
- **Open:** nine facts still need confirming (see Open facts). The page ships with those fields left blank, never with placeholder text.
- **Decision asked:** none. This spec describes what ships. `docs/designs/uses-page-plan.md` is the record of the build.

## Why

The current page is three Markdoc blocks: a 2023 desk photo and two flat bullet lists. The desk has changed since then, and the page says nothing about software. The owner wants something between the current page and roe.dev/uses. The desk becomes something you click to explore, and the software section shows what runs on macOS and what runs on Windows.

## Goals

- Click, tap or keyboard-select any item on the desk graphic to see its name, what it is and a link.
- The desktop PC item shows its full build.
- The software section can be filtered by **Both / macOS / Windows**.
- The graphic can be replaced by uploading a new image in Keystatic and editing the click boxes, without touching code.

## Non-goals

- A tool that draws the art. The art is edited by hand, as `docs/designs/desk-graphic-prompt.md` section 3 describes.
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
- `resolveImages` adds `width`, `height` and `blurDataURL` to every `{src: '/images/…'}` object through sharp. The desk art is an SVG, so sharp must read SVG. librsvg in sharp's prebuilt binaries does, but the build is the check.
- Prompt is Starship on both machines, not Powerlevel10k.

## Approaches

| Approach | Trade-off | Verdict |
|---|---|---|
| Build now, and store click boxes as data over any image | The SVG loads as a flat `<img>`, so the highlight is an overlay rather than a recolored part | **Picked.** An art edit is content-only. |
| Ship software and the hardware list now, and add the desk later | Nothing thrown away, but the page ships without its main feature | Rejected |
| Wait for the new graphic | Nothing to build twice, nothing shipped | Rejected |

The mockup drew highlights inside the SVG by recoloring parts. The shipped art is an SVG loaded through `next/image` as an `<img>`, so the page cannot reach its parts, and every highlight is an overlay. The public `src.svg` is the master. `scripts/measure-desk.mjs` measures the boxes from it (see Desk graphic).

## How it fits together

```mermaid
flowchart LR
  Y[uses.yaml<br/>desk + software blocks] --> K[Keystatic schema<br/>keystatic.config.mjs]
  Y --> G[getPage + resolveImages<br/>build time]
  G --> V[validateDesk<br/>lib/uses.mjs]
  V --> D[DeskBlock<br/>image, hotspot buttons, details card]
  G --> W[validateSoftware<br/>lib/uses.mjs]
  W --> S[SoftwareBlock<br/>platform filter, grouped cards]
  S --> F[filterSoftware<br/>lib/uses.mjs]
  G --> C[CalloutBlock<br/>about page, links to /about/uses]
  A[src.svg<br/>hotspotSpecs + data-item] --> M[measure-desk.mjs<br/>lib/desk-art.mjs]
  M -. boxes pasted into .-> Y
```

`validateDesk` and `validateSoftware` run at build time and fail the build with a message that names the item. `filterSoftware` is a pure function, so it can be unit-tested.

## Desk block (`discriminant: desk`)

### Content shape

```yaml
- discriminant: desk
  value:
    title: ''                        # optional heading; blank renders a visually hidden h2, "Desk"
    intro: Click anything on the desk.
    image: { src: /images/pages/about/uses/blocks/0/value/image/src.svg, alt: "Illustration of my desk setup" }  # required
    items:
      - name: Desktop PC
        category: Computer           # free text, shown above the name
        description: NZXT H5 Flow, under the desk. Windows 11 with WSL2.
        link: ''                     # optional
        boxes:                       # one or more, percent of the image
          - { x: 72.44, y: 57.59, width: 9.55, height: 29.54 }
        specs:                       # optional label/value rows
          - { label: CPU, value: AMD Ryzen 9 5900X }
```

Nothing is selected on load. The details card shows a hint instead: "Pick anything on the desk to see what it is." The list order sets the Tab order and the chip order. The builder sets the starting order, with the PC first.

### Behavior

- Each item renders as a `<button>` that sits absolutely over the image at each of its `boxes`. Each button has `aria-label` set to the name and `aria-pressed` set to its selected state. Selecting an item updates the details card under the image.
- **Selected highlight:** a spotlight. The dim fades in when an item is picked. An SVG mask over the image dims everything except the item. The item's boxes merge into one hole, and one outline ring follows the merged shape. `outlinePath` in `lib/uses.mjs` draws both. This works on any image, and an item with two boxes, such as the speakers, stays lit in both. The stage has no box shadow.
- **Reset:** the selection clears on a click on empty art, a click outside the desk block, Escape, or a second click on the selected item or its chip. When focus is inside the block, Escape moves focus to the item's control, so focus does not fall to the page top.
- **Button order:** buttons render in item order, first box first, so Tab and reading order follow the item list. Each box's `z-index` comes from its area rank, so a smaller box drawn over a larger one stays on top.
- **Hit area:** at the `mobile-up` breakpoint and wider, each box's hit area grows to at least 24 × 24 px around its center. What it draws does not change.
- **Hover and focus:** hover draws a fainter outline ring around the whole item. The selected item keeps the full blue ring. Keyboard focus draws a white ring with a wider offset, so focus and selection look different.
- **Discoverability:** a small dot sits at the top center of the first box of each item that is not selected. The dot pulses twice, about 5 seconds in all, then stays still. It does not pulse under `prefers-reduced-motion`.
- **Details card:** category label, name, description, an optional "Product page →" link (the arrow is hidden from screen readers), and the optional `specs` grid. Swapping the content cross-fades with Framer Motion. The fade is instant under reduced motion, through `lib/motion-preference.js`.
- **Small screens:** a phone shrinks the boxes below a 44 px touch target. Below the site's mobile breakpoint, and on any touch screen, a row of item chips appears under the details card, and each chip selects its item. The boxes stay clickable, but while the chips show they leave the Tab order and the accessibility tree, so each item has one control. (Builder's call: the mockup has no chips. They are the accessible fallback.)

- **Blank fields:** an empty `description`, `link` or `specs` is left out of the card, never shown as an empty row. Validation requires only `name` and at least one box.
- **Intro line:** the block has an optional `intro` text field, shown above the image. Starting value: "Click anything on the desk."

### Page order

The page `heading` ("Stuff that I use") stays. The desk is block 0 and software is block 1, so the image lives at `/images/pages/about/uses/blocks/0/value/image/src.svg`. The path follows the block index, per the spike's result 2. (Builder's call.)

### Desk graphic

The graphic is a layered SVG, 1536 × 1024, at `public/images/pages/about/uses/blocks/0/value/image/src.svg`. ChatGPT drew it, and it is now edited by hand. This public `src.svg` is the master. The about page's "My desk and setup" callout keeps a byte-identical copy at `public/images/pages/about/blocks/3/value/image/src.svg`.

The SVG's `<metadata id="desk-metadata">` element holds JSON whose `hotspotSpecs` lists the element ids of each item's parts, and each part carries a `data-item` attribute. `scripts/measure-desk.mjs` renders each listed part alone with sharp, measures its bounds, and prints the boxes in the `uses.yaml` format. `content/pages/about/uses.yaml` holds the boxes the page uses. `docs/designs/desk-graphic-prompt.md` section 3 is the edit procedure.

The page has 20 items with 33 boxes. The plant is in the picture but is not an item. Boxes overlap where parts overlap, and the area-ranked `z-index` keeps smaller parts on top.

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
            icon: ''                 # optional react-icons name, for example SiDocker; monogram tile if blank or not found
            logo: /images/pages/about/uses/blocks/1/value/categories/1/items/0/logo.svg  # optional; wins over icon
            link: https://ghostty.org
            platforms: [macos]       # macos, windows, or both
```

### Behavior

- Filter pills **Both / macOS / Windows** are real buttons with `aria-pressed`. The default is Both.
- `filterSoftware(categories, platform)` returns the categories with non-matching items removed, and drops categories that end up empty.
- Each card shows a tile, the name, macOS and Windows badges, and the note. The tile shows the `logo` if set, then the `icon`, then a monogram. The grid uses `repeat(auto-fill, minmax(330px, 1fr))`, as in the mockup.
- A `logo` is a one-color SVG with a transparent background. It renders as a CSS mask, so it takes the tile's white, and the system text color in forced colors.
- In forced colors, the pressed pill and the pressed desk chip use `Highlight` and `HighlightText`.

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
| Apps | Shottr (macOS). Obsidian, Flameshot, Docker Desktop (Windows; Mac use of Obsidian and Docker unconfirmed). macOS keeps the Apps card through Shottr. |

## Callout block (`discriminant: callout`)

The about page ends with a callout that links to the uses page. The admin lists it by its title, "My desk and setup".

```yaml
- discriminant: callout
  value:
    eyebrow: Uses                    # optional
    title: My desk and setup         # required
    body: Click around my desk to see the hardware, then the editor, terminal and apps I use on macOS and Windows.
    link: /about/uses                # required, a path on this site
    link_label: Take the tour        # optional; "Read more" if blank
    image: { src: /images/pages/about/blocks/3/value/image/src.svg, alt: '' }
```

The whole card is clickable, but the link is on the heading, so its name is the title. The heading link stretches over the card. The image is decorative, so its alt text is empty, and the arrow after the label is hidden from screen readers.

## Hardware content

The desk has 20 items, in this order in `uses.yaml`. The categories are the ones `uses.yaml` uses.

| Category | Items |
|---|---|
| Computer | Desktop PC in an NZXT H5 Flow: Ryzen 9 5900X, RTX 4080 SUPER, 64 GB DDR4, NZXT N7 B550, WD_BLACK SN850X 2 TB + Samsung 980 PRO 2 TB. MacBook, the work machine. |
| Display | Alienware AW3821DW (center). ASUS TUF Gaming VG27BQ (vertical, left). |
| Camera and light | Logitech C922x. Logitech light. |
| Audio | RØDE PodMic. RØDE mic arm (low profile). Elgato Wave XLR. Vanatoo Transparent Zero. Qudelix-5K. SIMGOT SuperMix 4 IEMs. |
| Input | Keychron K3 Pro (Gateron Brown, NuPhy nSA keycaps). Logitech MX Vertical. Logitech G Pro X Superlight. Glorious Stitch Cloth XXL. |
| Furniture | Autonomous SmartDesk 2 Premium. Herman Miller Embody Gaming. VIVO PC mount. Atlas Headrest. |

The table lists the items by category. In `uses.yaml` the MacBook sits after the chair, and the VIVO PC mount and Atlas Headrest come last.

Links carry over from the current `uses.yaml` where the product is unchanged. The 2023 photo and both old lists are removed.

### Open facts

These ship blank or are left out until the owner answers:

1. The Logitech light model.
2. The RØDE arm model.
3. Whether the Kraken X63 cooler and C750 power supply are still in the build.
4. Whether Obsidian and Docker run on the Mac.
5. The MacBook model and its link.
6. The VIVO PC mount model and its link.
7. The Atlas Headrest model and its link.
8. The Qudelix-5K product link.
9. The SIMGOT SuperMix 4 product link.

## Keystatic

Add `desk`, `software` and `callout` to the `blocks` field in `keystatic.config.mjs`, next to `content`, `technology` and `experience`. Use `fields.number` for the box values, with validation from 0 to 100 and `step: 0.01` to match the measured boxes. Use `fields.multiselect` for platforms. A software item's `logo` is a `fields.image` under `public/images/pages`. Item labels in the admin show the item name, and a callout shows its title.

## Validation and errors

`validateDesk(block, label)` MUST throw at build time when any of these holds:

- an item has no name
- an item has no boxes, or a box value is missing or falls outside 0 to 100
- `x + width` or `y + height` is over 100
- the desk has no items
- two items have the same name
- the desk has no `image.src`

`validateSoftware(block, label, exists)` MUST throw at build time when a `logo` does not start with `/`, or names a file that does not exist under `public/`.

The message names the page and the item. This follows the fail-fast pattern that `resolveImages` already uses.

## Testing

- `node --test` unit tests for `filterSoftware` and `validateDesk` in `test/uses.test.mjs`, written test-first.
- Extend `test/content.test.mjs` so it checks that the uses page loads with both blocks.
- `test/desk-art.test.mjs` checks that the SVG item names equal the `uses.yaml` names, that every box is within 0.25 percentage points of the measured bounds, and that the two SVG copies are byte-identical.
- `test/icons.test.mjs` resolves every `icon` name in `content/` against react-icons. `test/markdoc.test.mjs` checks the Markdoc `image` tag output.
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
