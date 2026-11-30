# Build

Modelling, UVs and textures, with the traps that each cost hours the first time.

## Project layout

```
my-low-poly/
  lib/            copied from kit/lib, shared by every piece
  tools/          copied from kit/tools
  <piece>/
    index.html    copied from kit/piece, title and label changed
    scene.js      export function build() { return { root, fit, items } }
    textures/     dithered PNGs and CREDITS.md
  research/
    <piece>-references.md
    <piece>/      photos, frames, contact sheet, make_textures script, check.mjs
```

Serve with `python3 tools/serve.py` and open `http://localhost:4410/<piece>/`. Pages need a server, since browsers refuse ES modules over `file://`, and the server sends no-cache headers so a plain refresh always shows the latest module (plain `http.server` lets the browser keep a stale `lib/` file).

Everything is seeded (`random(seed)`, `noise3(seed)`), so a piece bakes the same model on every load. Change the seed to reroll.

## Units and origins

- One unit is 5 cm. Write sizes as named constants at the top of `scene.js`, in units, with the real size in a comment.
- Check scripts work in the same units: a "2 mm" threshold is 0.04, not 0.2. Getting the unit wrong silently passes every check.
- Put each item's origin where it touches what it stands on (the middle of its underside). Entrances squash about the origin, so an origin in the middle of the object lifts it off the table as it squashes.

## Choosing the primitive

| Shape | Builder | Examples |
| --- | --- | --- |
| Anything turned on a lathe | `lathe(profile, segments)`, profile from axis to axis for a closed solid | Bottle, bowl, cup, plate, diya, katori |
| A soft lumpy blob | `sculpt(detail, shape)`, an icosphere pushed by noise | Bun, ball, dumpling, ladoo, fruit |
| A chunk with flat chips | `pebble(rand, { size, chip })` or `hull(points)` | Fried bits, crumbs, nuts, a broken half |
| A tube with changing width | `taperedTube(curve, { radius })` | Chilli, noodle, straw, spiral jalebi, a coil |
| An organic flat sheet | `disc(rand, { radius, height })` | Sauce pool, flatbread, a melted layer |
| Thin flat things | One plane, double-sided | Lid foil, paper, a leaf, a tissue, a label |
| A pack or box | `BoxGeometry` or planes, puffed with a vertex shape function | Snack pack, carton, matchbox |

Then simplify: fewer segments, single planes for thickness nobody sees. A bottle reads at 12 to 16 lathe segments; a bun at icosphere detail 2.

## UVs

- **Top-down** (`planarUV`): plates, pools, anything seen from above. Centre one texture tile on the whole disc; a planar UV mirrored about the centre turns a photo into an inkblot.
- **Project from view, per triangle** (`projectFromView(geo, half, group)`): each triangle takes its UVs from the axis its normal points along most, top faces from the top photo, sides from the side photo, and `group(normal)` splits them into materials. This is the classic quick way to wrap two photos round a lumpy object.
- **Split faces** (`splitFaces(geo, test)`): crust versus cut face, outside versus inside, as two material groups.
- **Lathe UVs** run round and up the profile: a label on a bottle is a band of the texture.

## Textures

- 64 to 256 px a side. Bigger only for print that must read (a pack front at 256 to 512).
- **From photos:** crop, flatten, grade toward the reference frames, then `tools/dither.sh in.jpg out.png 128x128`. Load with `TextureLoader`, sRGB colour space, `NearestFilter`, no mipmaps. Keep the script that makes them (`research/<piece>/make_textures.py`) so they rebuild byte for byte.
- **Flattening a curved print** (a full paper bag, a pillow pack): the sides bow out and the bottom bulges, so a four-corner unwarp crops the sides and tips the print. Measure the real edges and stretch row by row to them, then level each row by the tilt measured on the print.
- **Drawn in code** (`paint(w, h, texel)`): patterns, plain prints, anything you can measure. Draw at texel scale; small features at least 1.5 texels across. `toPS1` quantizes drawn textures for you.
- **Logos:** the brand's own logo from its press kit or a public-domain vector, rendered at the needed size (`magick -density 300 logo.svg`), placed where the real pack has it. Redraw any small type the photo leaves soft.
- **Mascots and characters:** trace them from a clean reference (colour classes, contours, simplified outlines), never draw them from memory. Eyeballed mascots are always wrong.
- **Tiling grain:** a texture tiled from one photo repeats its ridges in visible rows. Use a larger crop, or draw the grain.

## Materials

- `MeshLambertMaterial` for everything that should be baked unlit: `{ map }` for a photo part, `{ vertexColors: true }` for painted parts. The PS1 treatment swaps it for unlit and bakes light into vertex colours.
- **A plain `color` on a Lambert material is lost** in the swap (the unlit material carries only the map and vertex colours), so a plain-coloured part comes up white. Write plain colours into vertex colours with `paintVertices` instead.
- **Vertex colours are linear:** fill them through `THREE.Color` (`color.copy(new THREE.Color(0xd9452b))`), not raw sRGB numbers.
- `alphaTest` carries through, for cut-out edges (a pinked paper edge, a torn top).
- Matcaps for steel, glass, foil (LOOK.md).
- Decals (`userData.decal = true`) skip the treatment: blob shadows, sparks, anything that must stay smooth.

## Geometry traps

- **Baked light uses the normals as built.** A disc that flips over (a coin, a card) needs its underside normals facing the way it will face, or it comes up dark after the flip.
- **ConvexGeometry drops triangles** when two corners are equal in float64 but not in float32. Round corner coordinates with `Math.fround` before matching them, or faces silently go missing as holes.
- **Settling:** `settle(object, y)` drops a thing until its lowest vertex touches `y`. For things lying on other things, compute the contact from the real geometry (the steepest line from a hinge to the shape under it, for a lid that rests on what it covers).
- **A tall thing in front hides what is behind.** From the default 38 degree view, a standing pack must sit well in front of the one behind it (about 10 cm for a full-height pack) for the back pack's name to show.
- **Torn and opened packaging:** tear along uneven lines (slant, wobble, rag), keep the pack whole beyond the tear, leave the torn strip attached where the tear stopped, folded about a vertical hinge so it stays level. Give an open pack a dark inside floor so nothing shows through from above, and heap its contents in the opening.
