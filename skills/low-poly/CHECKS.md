# Checks

Look at the piece and measure it before showing it. Pictures catch what numbers miss (a busy print, a layer too thin to see, a part hidden behind another); numbers catch what pictures miss (a thing 0.3 mm in the air, a lid passing through a wall for two frames).

## Headless preview

`tools/preview.mjs` draws a piece to PNG the way the page does (unlit, nearest-sampled, blob shadows smooth, no anti-aliasing, on white), with no browser:

```sh
npm i -D three@0.186.1        # once, for Node to load the modules
node --import ./tools/register.mjs tools/preview.mjs <piece>/scene.js out.png 640 420 <k> <azimuth> [elevation]
```

- `k` is how far tappable items are open, 0 to 1.
- `azimuth` turns the camera in degrees; `elevation` scales its height (5 is nearly top down).
- `HIDE=name,name` leaves parts out, to see what is under them.
- Needs ImageMagick (`magick`) for loading photo textures and writing the PNG.

Render at rest and open, from 0, 120 and 240 degrees, and put them beside the reference contact sheet (`magick a.png b.png c.png -append sheet.png`). Ask of each: would someone who knows the real thing recognise it? Are the colours the photo's colours? Does every label read from the first view?

## Rests and clearances

Write `research/<piece>/check.mjs`, loading the scene in Node through the same register hook, and assert:

- **Rests:** every thing's lowest point is on what it stands on: 0.00 mm off the table, or off the plate under it.
- **Clearances:** nothing interpenetrates, in any pose. For each pair of meshes, sample points of one inside the other, or use the right distance: solids of revolution (bottles, caps, bowls) are exact as 2D distances from their profiles; boxes as oriented boxes; the rest by raycasting.
- **Through motion:** sample every action at 60 frames a second (or 120 for fast contacts), and for every variant (every bottle that can be opened, every spot a thing can be dropped), including the landing squash and the tap bounce. Report the tightest clearance and when it happens.
- **Designed contacts:** name each one (a lever's lip under a cap's skirt) and allow it explicitly, with how deep it may go (0 mm).

Print plain sentences, then a one-line verdict, and exit non-zero on failure:

```
the plate lies on the floor: its underside 0.00 mm from it
the lid keeps 0.46 mm from the tub through the whole opening (nearest at 1.92 s)
Everything rests on what it stands on, and the lid never touches the tub.
```

## Framing

The `fit` sphere is what the camera keeps in frame at every aspect. Find it with a small script (`fit.mjs`): collect the world corners of every mesh through every pose of the tap action (and every spark or puff, sampled), and find the smallest sphere round them, with its centre shifted up or down until the piece sits optically centred in the first view (a little above the true middle reads as centred). Check it on a desktop window and a phone, at rest and open.

## Before calling it done

- Triangle count in budget (the page shows it).
- No console errors.
- Textures credited, and nothing private printed on any texture.
- The references note says what the piece copies and what it changed on purpose.
