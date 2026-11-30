# Low Poly

A skill that teaches an AI agent to build PS1-style low-poly 3D pieces of real things in three.js, such as a street food plate, a snack pack, a bottle or a festival still life.

The agent studies real photos of the thing, models it at its real size and textures it from photo crops cut to 24 dithered colours. It bakes the light in so nothing is lit at render time, then draws the scene at about 420 rows in crisp, hard pixels on a white page. Things drop in under real gravity, one tap does one real thing (a lid lifts, a tray slides, a bun tips open), and the piece turns slowly.

Left alone, agents build these from memory in a smooth modern style and add props nobody asked for. This skill makes them start from what the real thing looks like and keep to one look.

## Install

Copy `skills/low-poly/` into `~/.claude/skills/`, or into your agent's skills folder.

In Claude Code, you can also add the repo as a plugin:

```
/plugin marketplace add sethihq/low-poly
/plugin install low-poly@low-poly
```

## Use

Ask for a piece in plain words and the agent picks the skill up:

- "make a low poly pani puri plate the way a Mumbai stall serves it"
- "a PS1-style model of the old Maggi pack, standing, tap to tear it open"
- "my samosa piece looks smooth and blurry, make it crisp like PS1"

## What's inside

```
skills/low-poly/
  SKILL.md        the rules and the steps, in order
  REFERENCE.md    finding photos, licences, real sizes and the references note
  LOOK.md         what makes the PS1 look, its numbers and its traps
  BUILD.md        modelling, UVs and textures, part by part
  MOTION.md       entrances, tap actions, shadows and timing
  CHECKS.md       the headless preview, the rests and clearances check, framing
  kit/            a working starter: the stage, the PS1 treatment, shape helpers, tools and an example piece
evals/low-poly/
  evals.json          test prompts, each with the checks a good answer passes
  trigger-evals.json  requests that should and shouldn't load the skill
```

## Try the kit

```bash
cp -r skills/low-poly/kit my-low-poly && cd my-low-poly
python3 tools/serve.py
open http://localhost:4410/piece/
```

The pages need nothing installed, because three.js loads from a CDN through an import map. The headless preview needs `npm i -D three@0.186.1` and ImageMagick.

## Evals

`evals/low-poly/evals.json` holds realistic requests, each with the checks a good result should pass. Run each request once with the skill and once without it, grade both results against the checks, and compare them.

`trigger-evals.json` checks that the skill loads for low-poly requests and stays out of near misses, such as flat geometric low-poly art, voxels, isometric line drawings and general three.js questions.
