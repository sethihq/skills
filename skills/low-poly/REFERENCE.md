# Reference

Every piece starts from the real thing. This file covers finding it, licensing it, measuring it and writing it down.

## Pick one real version

"A samosa" is not buildable; "two samosas on newspaper with green and tamarind chutney, as a stall serves them" is. Narrow every request to one real, findable serving or product:

- **Dishes** differ by city, shop and portion. Pick one shop's one plate (often the smallest order, which is simplest and most iconic) and copy how it is served there: the plate, the paper, the cup the chutney comes in, how much sauce is pooled where.
- **Packaged products** differ by year, size and market. Pick the pack the user means (ask only if they named nothing and it matters; otherwise pick the one most people remember and say so).
- **Things that are gone** (a snack from twenty years ago) come from collectors' photos, old ads and the user's own photos.

Say in one line which version you picked and why.

## Where to look, in order of trust

1. **The user's own photos.** If they have the thing, ask for top and side photos on a plain table. These are the best texture source there is.
2. **Customer footage.** Delivery and unboxing videos, food vloggers at the stall, reviews with phone photos. This is what really arrives. Step through videos frame by frame (`yt-dlp` then `ffmpeg -vf fps=2`) and save the useful frames.
3. **Open photo libraries.** Wikimedia Commons categories carry licences on every file; Openverse searches several libraries at once. Good for textures.
4. **Brand press kits.** For the brand's own logo and pack art, the cleanest source of a wordmark.
5. **Listings and menus, last.** They are staged: the shrink-wrapped tray that never appears in a real delivery, two neat white patches of cheese that are really one melted yellow blanket, a black cap that is really silver. Use them only for things customers' photos agree with.

When sources disagree, the customer footage wins, and the references note says where the listing misleads.

## Licences

- **Textures (pixels used):** CC0, public domain, CC BY (credit the author), or the user's own photos. Not CC BY-NC (the piece may be posted), not ND (cropping and dithering is a derivative), not unknown.
- **Looked at only (no pixels):** anything, including videos and staged listings. Note them as "look only".
- **Logos:** a plain text logo is often public domain as a text logo, but still a trademark. A fan piece of a real brand is fine to make; don't imply endorsement, and say "fan piece, the brand belongs to its owner" wherever you share it.
- **Privacy:** remove names, phone numbers, addresses and real order codes from anything printed (an order slip, a delivery label), and replace codes with made-up ones.

Credit every used photo in `<piece>/textures/CREDITS.md`: file name and link, author, licence, and which texture files came from it.

## Measure real sizes

Look up standard sizes first (bottle capacities and published heights, standard plate and bowl diameters, paper sizes, national standards for packaged goods), then measure the rest off photos against something of known size in the frame: a hand, a standard bottle, a printed barcode, a coin, a fork. Write each size with its source.

Proportions matter more than absolute size when the piece is alone, but absolute size matters as soon as two things share the table: a 200 ml bottle beside a fork, a pack beside its tub. Real proportions can make one part tiny; that is correct, and the framing copes.

## The references note

Write `research/<piece>-references.md` before modelling:

```markdown
# <Piece>: what it really looks like

The version: <one real serving or product, and where>.

## Parts
| Part | Real size | Colour (from photos) | Shape | Notes |
| --- | --- | --- | --- | --- |

## How it sits
<What is on top of what, what leans on what, how much of each, which side faces the customer.>

## Where the staged images mislead
<Each difference, and which source shows the truth.>

## Sources
| File or link | Licence | Used for |
| --- | --- | --- |
```

Keep a contact sheet of the reference frames beside it (`magick montage frames/*.png -tile 5x -geometry +4+4 sheet.jpg`), so the model can be checked against it later.
