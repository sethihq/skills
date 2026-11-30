---
name: low-poly
description: Build PS1-style low-poly 3D pieces of real things in three.js, such as a street food plate, a snack pack, a bottle, a festival still life or any product. Each piece is studied from real photos, modelled at real sizes, textured from dithered photo crops and baked unlit, drawn in crisp nearest-sampled pixels at about 420 rows on a white page, with drop-in entrances, one tap action and a slow turn, then checked headlessly. Use when someone asks for a low-poly, PS1, PlayStation 1, retro 3D, "N64 style" or "game menu" model of a dish, snack, product or object, wants to add a piece to a low-poly set, or wants to improve or fix an existing piece, even if they never say "PS1". Not for flat-shaded geometric low-poly art with no textures, voxel art, isometric line illustrations, or general three.js questions.
---

# Low Poly

This skill turns "make a low-poly X" into one finished web page. A real thing, built from photos at its real size, drops onto a white page in the crisp, dithered, unlit look of a 1997 game menu. It turns slowly and does one thing when tapped.

The test is whether someone who knows the real thing recognises it at a glance, from its colours, its proportions and the way it is really served or packed. The charm comes from getting it right and drawing it crudely, never from inventing details.

## How to work

Build the whole piece yourself. Make each decision, state it in one line, and write the code. Don't offer a menu of styles, because there is only one look.

These are the ways a piece goes wrong, worst first:

1. **Building from memory.** Memory gets the basics wrong: a bun that is really pale gets made brown, a silver cap turns black, a pack shape comes from years before its redesign. No amount of polish fixes that, so every piece starts from real photos.
2. **Trusting the listing.** Product shots and menu photos are staged. A customer's delivery video shows what really arrives, so follow that.
3. **Faking the look.** Smooth shading, soft texture filtering, anti-aliased edges, a dark or gradient background and real-time shadows each break the PS1 look.
4. **Motion that ignores physics.** Things float, slide back to set places, or leave the frame and never come back.

## Rules

1. **Study the real thing first, and write it down.** Look at ten or more real photos or video frames before you model anything. Write what the thing really looks like in `research/<piece>-references.md`. See [REFERENCE.md](REFERENCE.md).
2. **Use real sizes.** Measure or look up every dimension and model at that size, with one unit equal to 5 cm unless the piece says otherwise. Exaggerate only what can't be seen at the page's resolution, and note each exaggeration.
3. **Keep to the PS1 look.** Light is baked into vertex colours, so nothing is lit at render time. Textures are cut to 24 colours with Floyd-Steinberg dither and sampled nearest, with no mipmaps. The page draws about 420 rows with no anti-aliasing, scales them up in hard pixels and sits on white. The kit does all of this, so work with it. See [LOOK.md](LOOK.md).
4. **Texture from photos you're allowed to use.** Use crops of CC0, public domain or CC BY photos, or the user's own photos, dithered before they go on. Credit each one in `<piece>/textures/CREDITS.md`. Never ship a photo whose licence is unknown or forbids changes.
5. **Build only the subject.** Make what was asked for and what really comes with it, such as the chutney always served alongside or the straw in its packet. Leave out decorative props, flowers, stands and tablecloths.
6. **Move things only on load and on tap.** Things enter when the page loads, each thing has at most one tap action, and the piece turns slowly. Nothing follows the cursor, and every motion obeys gravity and contact. See [MOTION.md](MOTION.md).
7. **Check before you call it done.** Render it headlessly with `tools/preview.mjs` and compare it with the reference photos. Prove that everything rests where it should and nothing collides, using a check script. See [CHECKS.md](CHECKS.md).

## Steps

Work through them in order, since each step depends on the one before.

### 1. Pin down the real thing

Decide which exact version you are making. A dish differs by city and by shop, and a pack by year and size. If the request is loose, pick one real serving or product that can be found, such as the smallest plate at one named shop or the 200 ml glass bottle as delivered, and say which. Gather the photos and write the references note. It covers colours, shapes, how many of each part there are, what sits where, real sizes, and where the staged photos mislead.

### 2. Plan the parts

List every part with its size, its starting shape and its triangle budget. Start from the shape that fits: a lathe for a bottle or bowl, a sculpted sphere for a bun, a convex hull for a fried piece, a box for a pack, a single plane for anything thin. Then simplify until it only just keeps its outline. A whole piece comes to about 800 to 3,500 triangles. Paint small details into textures instead of modelling them. See [BUILD.md](BUILD.md).

### 3. Make the textures

Crop each part's texture from the photos and flatten it, unwarping a curved label row by row. Size it between 64 and 256 px a side and run `tools/dither.sh` on it. When no photo gives you what you need, such as a print you can measure or a pattern, draw it in code with `lib/paint.js` at texel size. Trace logos and mascots from a clean reference instead of drawing them by eye.

### 4. Build the scene

Copy `kit/` into the project and copy its `piece/` folder to start a new piece. Write a `scene.js` that exports `build()`, returning `{ root, fit, items }`. The contract is written out at the top of `kit/lib/stage.js`. Use `MeshLambertMaterial` with vertex colours or a texture map, and the kit bakes it unlit. Put each origin where the thing touches what it stands on, and give each thing a blob shadow that enters with it.

### 5. Compose

Keep the piece in one tight group, with the main thing facing the first camera view. Nothing floats, nothing touches what it shouldn't, and no empty white gaps open up inside the group. A tall thing in front hides whatever is behind it, so stagger the depth until every label can be read. The `fit` sphere is the smallest one that holds the piece through its tap action, centred so the piece looks centred on the page.

### 6. Choreograph

Things enter in the order they would really arrive, such as the plate and then what goes on it. Each one falls under the same gravity and squashes slightly when it lands. Give the piece at most one tap action, and make it a real mechanism: a lid lifts and props, a tray slides out, a bun tips open on its hinge. It can play once by itself on load. See [MOTION.md](MOTION.md).

### 7. Check

Preview it headlessly at rest, open and from three sides. Run the rests and clearances check through every frame of every motion. Fix whatever the pictures and numbers show before you show the user. See [CHECKS.md](CHECKS.md).

## The kit

`kit/` is a working starter. Its pages need nothing installed: they are plain ES modules that load three.js 0.186.1 from a CDN through an import map, served by a local server that turns caching off. Only the headless preview needs setup, `npm i -D three@0.186.1` and ImageMagick (see [CHECKS.md](CHECKS.md)).

| File | What it does |
| --- | --- |
| `lib/stage.js` | `createStage({ build, label })` sets up the PS1 renderer, a camera that keeps `fit.radius` in view at any window shape, orbit controls, entrances (`drop`, `pop`, `rise`, `puff`), a bounce or a spring open on tap, the slow turn, a wireframe toggle and a triangle count |
| `lib/ps1.js` | `toPS1(root)` bakes the light into vertex colours, swaps Lambert materials for unlit ones, cuts drawn textures to 24 dithered colours, samples everything nearest and leaves shadow decals smooth |
| `lib/kit.js` | Seeded `random`, `noise3`, `fbm` and `scatter`; the shape builders `sculpt`, `pebble`, `hull`, `taperedTube`, `lathe` and `disc`; `merge`, `smooth` and `settle`; UVs with `planarUV`, `projectFromView` and `splitFaces`; `paintVertices` and `facets` |
| `lib/paint.js` | `paint(w, h, texel)` draws small textures texel by texel; also `ball`, `spots`, `steelMatcap`, `blobShadowTexture` and colour helpers |
| `lib/parts.js` | `shadows()` for blob shadow decals and `dollop` for anything that slumps |
| `piece/` | A complete example: a matchbox whose tray slides out when tapped, with two matches beside it |
| `tools/serve.py` | `python3 tools/serve.py [port]` serves the project on port 4410 by default, with caching off |
| `tools/dither.sh` | Crops, resizes and dithers a photo to 24 colours |
| `tools/preview.mjs` | Draws a piece to a PNG the way the page does, with no browser |

## Reference files

Read the one the current step needs:

- [REFERENCE.md](REFERENCE.md) covers finding photos and footage, licences, measuring real sizes and the references note.
- [LOOK.md](LOOK.md) covers what makes the PS1 look, its numbers and its traps.
- [BUILD.md](BUILD.md) covers modelling, UVs and textures part by part, with the traps that cost hours.
- [MOTION.md](MOTION.md) covers entrances, tap actions, shadows that enter at the right moment and motion written as a function of time.
- [CHECKS.md](CHECKS.md) covers the headless preview, the rests and clearances check and framing.
