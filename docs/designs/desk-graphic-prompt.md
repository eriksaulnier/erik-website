# Desk graphic prompt

The desk on `/about/uses` uses a stand-in SVG. These two prompts get a better graphic out of ChatGPT from a photo of the desk, and then the click boxes for it.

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
10. Headphones.
11. Keychron K3 Pro: a low-profile keyboard.
12. Logitech MX Vertical: a vertical mouse.
13. Logitech G Pro X Superlight: a small wireless mouse.
14. Glorious Stitch Cloth XXL: a desk-wide mousepad.
15. Autonomous SmartDesk 2 Premium: the standing desk itself.
16. Herman Miller Embody Gaming: the chair, in front of the desk.
17. APC battery backup: a small UPS box on the floor.
18. Yrsa: my cat from the photo, lying on the desk. Keep her coloring.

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

Names, in order: Desktop PC, Alienware AW3821DW, ASUS TUF Gaming VG27BQ, Logitech C922x, Logitech light, RØDE PodMic, RØDE mic arm, Elgato Wave XLR, Vanatoo Transparent Zero (two boxes), Headphones, Keychron K3 Pro, Logitech MX Vertical, Logitech G Pro X Superlight, Glorious Stitch Cloth XXL, Autonomous SmartDesk 2 Premium, Herman Miller Embody Gaming, APC battery backup, Yrsa.
```

Its boxes are a first guess. Expect to nudge a few.

## 3. Put it on the site

1. In Keystatic, open Pages → about/uses → Desk, and upload the PNG as the image.
2. Copy each item's boxes from the YAML into that item's click boxes. Alternatively, hand the YAML to an agent and have it update `content/pages/about/uses.yaml`.
3. Open Pages → about → Callout, and upload the same PNG. The callout keeps its own copy.
4. Run `pnpm dev`, click every item on `/about/uses`, and fix any box that misses. The build fails on a box that falls outside the image.
