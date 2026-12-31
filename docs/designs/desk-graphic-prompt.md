# Desk graphic prompt

The desk on `/about/uses` is a layered SVG, 1536 × 1024. Sections 1 and 2 are the record of how the art was made: ChatGPT drew it from these two prompts. ChatGPT is no longer used. The art is now edited by hand, and section 3 is the procedure for that.

## 1. The graphic

Attach a straight-on photo of the whole desk, then send:

```text
Make a flat vector-style illustration of the desk setup in this photo, for the "uses" page of my personal website. Visitors click each item in the picture to see what it is, so every item must be easy to pick out.

Style:
- Flat illustration, front view, straight on. No perspective tricks, no isometric angle.
- Clean shapes with a consistent thin outline. Minimal texture and detail.
- Dark background that blends into a #1E2021 page. Muted, natural colors for the objects, with #1971C2 and #74C0FC as the accent blues.
- No text, no logos, no brand names, no people, no watermark.

Composition:
- Landscape, 3:2. Show the whole desk with a little space around it, legs and the floor included.
- Keep the items separate. Where two items overlap in the photo, nudge them apart a little so each one has its own clear area.
- Keep it true to the photo: the same items, in the same places, at roughly the same sizes.

Include each of these, where it is in the photo:
1. Desktop PC: NZXT H5 Flow case, under the desk.
2. Alienware AW3821DW: 38" curved ultrawide, the main screen in the center.
3. ASUS TUF Gaming VG27BQ: 27" monitor turned vertical, on the left, on an arm.
4. Logitech C922x webcam on top of the ultrawide.
5. Logitech light: a light bar.
6. RØDE PodMic: a dynamic broadcast mic.
7. RØDE mic arm: a low-profile arm that tucks the mic under the monitor.
8. Elgato Wave XLR: a small audio interface with a dial.
9. Vanatoo Transparent Zero: two powered speakers, one on each side.
10. Qudelix-5K: a small Bluetooth DAC and headphone amp, on the desk.
11. SIMGOT SuperMix 4: a pair of in-ear monitors, cabled to the Qudelix and lying next to it.
12. Keychron K3 Pro: a low-profile keyboard.
13. Logitech MX Vertical: a vertical mouse.
14. Logitech G Pro X Superlight: a small wireless mouse.
15. Glorious Stitch Cloth XXL: a desk-wide mousepad.
16. Autonomous SmartDesk 2 Premium: the standing desk itself.
17. Herman Miller Embody Gaming: the chair, in front of the desk.

Leave out anything in the photo that is not on this list, such as cables and clutter.
```

Ask for changes in the same chat until it looks right. Then download the PNG.

## 2. The click boxes

In the same chat, send:

```text
For the illustration you just made, give me a bounding box for each item, as percentages of the image. x and y are the top-left corner, as a percent of the image width and height from the top-left of the image. width and height are also percents. Keep boxes tight around each item. The speakers get two boxes, one per speaker. Use exactly this YAML shape and these names, in this order, and print nothing else:

- name: "Desktop PC"
  boxes:
    - { x: 0, y: 0, width: 0, height: 0 }
- name: "Alienware AW3821DW"
  boxes:
    - { x: 0, y: 0, width: 0, height: 0 }

Names, in order: Desktop PC, Alienware AW3821DW, ASUS TUF Gaming VG27BQ, Logitech C922x, Logitech light, RØDE PodMic, RØDE mic arm, Elgato Wave XLR, Vanatoo Transparent Zero, Qudelix-5K, SIMGOT SuperMix 4, Keychron K3 Pro, Logitech MX Vertical, Logitech G Pro X Superlight, Glorious Stitch Cloth XXL, Autonomous SmartDesk 2 Premium, Herman Miller Embody Gaming.
```

Its boxes are a first guess. Expect to nudge a few.

## 3. Edit the art

The public `public/images/pages/about/uses/blocks/0/value/image/src.svg` is the master. Its `<metadata id="desk-metadata">` element holds `hotspotSpecs`, which lists the element ids of each item's parts. Each part also carries a `data-item` attribute with the item name. The plant is decoration, not an item.

1. Edit `src.svg` in a vector editor or by hand. Keep every `data-item` attribute and every id that `hotspotSpecs` names. A new item needs a `hotspotSpecs` entry and a `data-item` attribute.
2. Copy the file byte for byte to `public/images/pages/about/blocks/3/value/image/src.svg`. The about page's "My desk and setup" callout keeps its own copy.
3. Run `mise exec -- node scripts/measure-desk.mjs`. It renders each part alone and prints its box in the `uses.yaml` format.
4. Paste the boxes into the desk items in `content/pages/about/uses.yaml`, or into each item's click boxes in Keystatic under Pages → about/uses → Desk.
5. Run `mise exec -- pnpm test`. It fails when the SVG item names and the YAML names differ, when a YAML box drifts more than 0.25 percentage points from the measured bounds, or when the two SVG copies differ.
6. Run `mise exec -- pnpm dev` and click every item on `/about/uses`.
