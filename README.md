[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/zieelemental/makefun-twinlight-spot-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/zieelemental/makefun-twinlight-spot-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

# TWINLIGHT — Two Windows on the Same Morning

A complete spot-the-difference game that runs offline in a desktop browser
from plain static files. No build step, no library, no network request:
every picture, marker and sound is drawn or synthesized in code.

Six illustrated scenes each hide a near-identical twin. Compare the two
pictures side by side and click a difference in either one — it rings
itself in both at once, the big counter ticks down, and your finds list
fills in. Wrong clicks add five seconds, so look twice and click once.

## The six pictures

1. **First Light at Gullhaven** — a harbour at dawn: lighthouse, sailboat,
   gulls, and a pier sign that cannot make up its mind. 10 differences.
2. **Lantern Row** — a night market of steam, string lights and stalls
   that never quite close. 10 differences.
3. **The Astronomer's Hill** — an observatory under a comet, supervised
   by an owl. 9 differences.
4. **Sunday in Linden Park** — ducks, a kite, ice cream, and one very
   patient dog. 9 differences.
5. **The 7:10 to Bramblewick** — steam, suitcases, pigeons, and a train
   that is nearly ready. 10 differences.
6. **Mabel's Corner Bakery** — warm bread, jam jars, and a cat asleep in
   the window. 10 differences.

Differences come in every flavour: colours change, objects vanish or
appear, prices and numbers jump, clocks leap ahead, signs flip, and
animals wander off.

## How to play

- **Mouse:** click a difference in either picture.
- **Keyboard:** arrow keys steer the crosshair (it mirrors faintly in the
  twin picture), `Tab` switches picture, `Enter` marks.
- **`H` — hint** (3 per picture): amber rings pulse around one hiding
  difference. Costs 50 points.
- **`L` — loupe:** a 2.1× magnifying glass follows your mouse.
- **`R`** restart, **`Esc`** back to all pictures, **`M`** sound on/off.
- On the title screen, `1`–`6` jump straight into a picture.

Streaks of correct finds earn bonus points; mistakes cost 30 points and
add 5 seconds to the clock. Finish a picture to earn up to three stars —
your stars and best times are saved in the browser between visits.
Synthesized chimes, buzzes and a gentle pad play along; press `M` for
silence.

## Run it locally

```sh
node serve.ts            # serves game/ locally; open the address it prints
```

Or simply open `game/index.html` in a desktop browser — it plays from
plain files, fully offline.

Deterministic screenshot states are built in, e.g.
`game/index.html?shot=cover&seed=20261215` (also `title`, `level2`, `win`),
which is how the screenshots in `screenshots/` were taken: real renders of
the game itself in headless Chromium at 1280×800.

## Handing it in

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts   # copies game/ + screenshots/, writes dossier.json
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library in `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page and canvas.
- `game/src/main.js` — screens, HUD, markers, loupe, input, scoring.
- `game/src/scenes.js` — the six scenes, painted in code; both twins share
  one animation clock so only the planted differences ever differ.
- `game/src/levels.js` — scene list and every difference's position.
- `game/src/audio.js` — WebAudio-synthesized sound, nothing loaded.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yxvetxp5&utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
