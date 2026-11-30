# Motion

A piece moves in three ways: things enter when the page loads, a tapped thing does its one action, and the whole piece turns slowly. Nothing follows the cursor and nothing moves on hover. Every motion follows real physics.

## Entrances

Items enter in the order they would really arrive: the plate or carrier first, then what goes on it, then what goes beside it.

| Enter | Use for | What it does |
| --- | --- | --- |
| `drop` | Almost everything | Falls from rest at `height` under one gravity (20 units/s², a tenth of Earth's at 5 cm units, which reads right at this scale), then a small damped squash on landing (`squash`, 0.03 to 0.16) |
| `pop` | Shadows, flat things already on the table | Grows from nothing on a spring |
| `rise` | Things that settle rather than land | Eases up from 86% |
| `puff` | Soft things that inflate | Swells from flat |

- Space entrances 0.1 to 0.4 s apart. The last should land by about 2 s.
- Drop heights 0.8 to 1.6 units. Small things fall less far.
- A thing that lands on another lands after it, and its fall ends on its top surface, not on the table.

## Shadows enter with their things

A blob shadow added straight to `root` sits on the white page from the very first frame, under nothing. Every shadow is an item:

- For a thing that drops and stays, the shadow `pop`s at the moment the thing lands: `at + sqrt(2 * height / 20)`.
- For a thing that moves after landing (lifts, flies, tips), put its shadow in a group that enters as a `drop` with `height: 0, squash: 0` (shown, never scaled), and set the shadow's opacity and size from the thing's height each frame.
- Wait for the landing before accepting taps on that thing.

## The tap action

At most one real mechanism per piece, chosen from how the thing actually works:

- A lid lifts off and props against its tub. A tray slides out of its sleeve. A bun's top tips back on its hinge. A spoon comes up with a spoonful. A crown is levered off by an opener. A cracker lights.
- Give the item `open(object, k)`, a pure function of `k` from 0 (shut) to 1 (open). The stage springs `k` on each tap. `openAt` plays it once by itself on load, after the entrances, so the first view shows what it does.
- Other tappable things get a small bounce: `tap: 0.25` to `0.35`.
- Compute rest poses from the geometry (the angle at which a hinged half rests on what is under it), never by eye.

## Real physics

- **Gravity:** one value for the whole piece, the stage's 20 units/s². Flights are parabolas: up at `v = g * air / 2`, height `v t - g t² / 2`.
- **Contact:** nothing passes through anything, in any frame. Things rest on what they stand on, 0 mm off it. Designed contacts (a lever's lip under a cap) are allowed and named in the check.
- **Nothing is pulled back to a set place.** Things don't glide home or slide into formation. A thing that leaves goes by a real path and comes back by one.
- **Nothing leaves the frame unless the same flight brings it back.**
- **Spin conserves:** a flipped thing lands the right way up only if the release height gives its spin time for a whole number of half turns. Raise the release rather than fake the landing (a bottle crown let go from about 20 cm tumbles a whole turn and lands logo up).
- **Smoothness:** easing each leg of a multi-waypoint path makes the mover stop at every waypoint. Build each sweep from separate smootherstep eases for up, across, turn and down that overlap, pausing only where a real hand would (to hook on, to lever, to let go). Keep the last few centimetres onto a tight fit straight.
- **Gases and particles:** fog bursts from where the seal actually breaks, at the moment it breaks, slows by drag, swells, and sags if it is cold. Lumpy puffs read as cloud; round ones read as soap bubbles. Sparks fly under gravity and burn out in the air.

## Choreography as pure functions of time

Anything more than a spring toggle (an opener's whole opening, a fog burst, a spill) is a pure function of time since the action started: `draw(plan, age)`. No accumulated state. That makes it:

- the same every time it plays, frame for frame;
- checkable at any moment, so the check script can sample every frame;
- seekable, so a preview can draw any moment without playing up to it.

Queue repeated taps as jobs that each carry their start time.
