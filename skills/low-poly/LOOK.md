# The look

A PlayStation-era product shot: photographed things on very few polygons, their textures cut to a small dithered palette and sampled as crisp square texels, no lighting at render time, hard aliased edges, a slow constant-speed turn. On a white page, grounded by soft blob shadows.

## What makes it

| Trait | How the kit does it | Why |
| --- | --- | --- |
| Real photos as textures | Crops of photos on `MeshLambertMaterial` maps | The photo's own light, gloss and grime are the detail; the model only carries the silhouette |
| Unlit | `toPS1` bakes a white sky, warm grey floor and warm key light into vertex colours, then swaps every Lambert for `MeshBasicMaterial` | Form survives without real-time light; nothing shimmers as it turns |
| 24 colours, dithered | Photos through `tools/dither.sh`; drawn `DataTexture`s quantized by `toPS1` (median cut, Floyd-Steinberg) | A limited palette with dither noise is the era's signature |
| Nearest sampling, no mipmaps | `toPS1` sets `NearestFilter` and turns mipmaps off | Texels stay crisp squares. Soft filtering is the N64 look, a different thing |
| Low resolution, no anti-aliasing | About 420 rendered rows at any window size, `antialias: false`, CSS `image-rendering: pixelated` | Stair-stepped edges and big pixels |
| Few polygons | 800 to 3,500 triangles a piece; thin things are single planes | Chunky silhouettes read as the era |
| White page | `scene.background` white, always | Part of the look; dark backgrounds are out |
| Blob shadows | A soft radial decal under each thing, smoothly sampled | Grounds things on white without real-time shadows |
| Constant turn | `autoRotateSpeed` 5, one turn every 12 s, at a steady speed | A turn that speeds up and slows down reads as a camera move, not a turntable |

## Colour

- Grade photo crops toward the reference frames before dithering: lift a too-dark crop, cool or warm it, so the texture matches what the thing looks like, not how one photo was lit.
- Baked light darkens round things: a tube or ball comes out at about 0.75 of its texture's brightness. Lift the texture ramp about 1.16 times in linear light so the result matches the photo.
- Quantize in a luminance space (Rec. 709 YCbCr) when a gradient eats a small but important hue: in RGB a big green gradient can take every palette slot and leave a red shirt brick-brown.
- Fine shading (rays, folds, soft gradients on a mascot) turns into speckle at 24 colours. Leave it out and keep flat areas.

## Shadows

- One decal per thing, a radial blob with a solid core, tinted warm dark (around `0x3b2818`) at 0.25 to 0.4 opacity.
- Size it about 1.15 times the footprint. Much wider reads as a grey or brown halo, like a background blur.
- Nudge it slightly away from the key light.
- Decals stay smoothly sampled. A nearest-sampled blob stretched under a plate shows its texels as a grid of grey streaks.
- A shadow is an item that enters with its thing (MOTION.md), never part of the root from frame one.

## Shiny things

Steel, glass and foil use a matcap (`steelMatcap()`, or one drawn the same way): bright sky above, a hard dark horizon, a warm floor below, a hot spot from the key. Matcaps are **banded, never dithered**: a flat surface looks up nearly the same matcap texel across a whole triangle, so a dithered matcap paints each triangle a different flat grey, and a steel plate turns into grey slabs.

For glass over liquid, layer it: the liquid body, then a near-black matcap at partial opacity on the near side only where there is liquid, a pale matcap on both sides where the glass is empty, and bubbles drawn after the glass.

## Scale and resolution

At about 420 rows, one rendered pixel covers a few millimetres of a small piece. So:

- Anything under about 1.5 texels or 2 pixels vanishes or blurs flat. Draw small round features (beads, seeds, crumbs) at least 1.5 texels across.
- A real 1 cm flame is about 2 px. Draw it bigger (2 cm) and write that down. The same goes for sparks, fountains, steam: exaggerate the size to what reads, keep the physics, and note the departure from real.
- Thin layers (a slice of cheese, a sauce film) need to be thick enough to show from the default view; check in the preview.
