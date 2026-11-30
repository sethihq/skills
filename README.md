# Skills

Skills that teach AI agents to build things well. Each one is a folder of instructions, reference notes and working starter code that an agent reads when your request matches it.

## Install

Install every skill in this repo with the skills CLI:

```bash
npx skills@latest add sethihq/skills
```

In Claude Code, you can install them as a plugin instead:

```
/plugin marketplace add sethihq/skills
/plugin install sethihq@sethihq
```

Plugin skills are namespaced, so you call one as `/sethihq:low-poly`. Claude also picks a skill up by itself when your request matches it.

To install a single skill by hand, copy its folder from `skills/` into `~/.claude/skills/`, or into your agent's skills folder.

## The skills

| Skill | What it builds |
| --- | --- |
| [low-poly](skills/low-poly/SKILL.md) | PS1-style low-poly 3D pieces of real things in three.js, such as a street food plate, a snack pack or a bottle |

### Low Poly

The agent studies real photos of the thing, models it at its real size and textures it from photo crops cut to 24 dithered colours. It bakes the light in so nothing is lit at render time, then draws the scene at about 420 rows in crisp, hard pixels on a white page. Things drop in under real gravity, one tap does one real thing (a lid lifts, a tray slides, a bun tips open), and the piece turns slowly.

Left alone, agents build these from memory in a smooth modern style and add props nobody asked for. This skill makes them start from what the real thing looks like and keep to one look.

Ask for a piece in plain words:

- "make a low poly pani puri plate the way a Mumbai stall serves it"
- "a PS1-style model of the old Maggi pack, standing, tap to tear it open"
- "my samosa piece looks smooth and blurry, make it crisp like PS1"

The skill comes with a starter kit and an example matchbox. To try it:

```bash
cp -r skills/low-poly/kit my-low-poly && cd my-low-poly
python3 tools/serve.py
open http://localhost:4410/piece/
```

The pages need nothing installed, because three.js loads from a CDN through an import map. The headless preview needs `npm i -D three@0.186.1` and ImageMagick.

## Layout

```
skills/
  low-poly/
    SKILL.md        the rules and the steps, in order
    REFERENCE.md    finding photos, licences, real sizes and the references note
    LOOK.md         what makes the PS1 look, its numbers and its traps
    BUILD.md        modelling, UVs and textures, part by part
    MOTION.md       entrances, tap actions, shadows and timing
    CHECKS.md       the headless preview, the rests and clearances check, framing
    kit/            a working starter: the stage, the PS1 treatment, shape helpers, tools and an example piece
evals/
  low-poly/
    evals.json          test prompts, each with the checks a good answer passes
    trigger-evals.json  requests that should and shouldn't load the skill
```

Each new skill gets its own folder under `skills/` and its own evals under `evals/`.

## Evals

Each skill's `evals.json` holds realistic requests, each with the checks a good result should pass. Run each request once with the skill and once without it, grade both results against the checks, and compare them.

`trigger-evals.json` checks that the skill loads for the requests it is meant for and stays out of near misses.

## License

[MIT](LICENSE). Use, change and share these skills freely.
