# HELIOLITH — Dyson Rings

![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/fhrianata-muse/heliolith-dyson-rings/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/fhrianata-muse/heliolith-dyson-rings/reward.svg)

An original 3D space exploration game for the make.fun bounty
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Pilot the mirror-probe Helios-IV through a colossal clockwork Dyson
megastructure around the white dwarf Aurelia-0. Glide the magnetic
rail-currents between three concentric rotating rings, scan dormant prism
pylons out of the shadow corridors, nudge the giant brass aperture
shutters, and chain golden relay beams sector by sector until the Singing
Core opens. Fuel and the coronal flare countdown make every route a
decision; every discovery rewrites the next move.

## Play

Open `game/index.html` from any static file server. No build step, no network.

- Thrust / brake: **W / S** (or Arrow Up / Down)
- Yaw: **A / D** (or Arrow Left / Right)
- Ascend / descend: **E / Q** (or Space / C)
- Boost: **Shift** (5 fuel, trips counterweights within 12u)
- Scan: **F** (55u pulse, 4s cooldown, reveals pylons and logs discoveries)
- Discovery log: **Tab** or **L**
- Camera recenter: **R** — drag to orbit-trim
- Pause / help: **Esc** or **H** — restart: **R** on the end screen

Win: awaken all 3 sector gates and fly into the Singing Core before the
flare timer hits zero. Lose: timer hits 00:00, or fuel hits 0 and you drift
adrift for 5 seconds.

## Layout

- `game/` — the game itself (three.js r149 vendored under `game/vendor/`)
- `game/js/` — one job per file: config, prng, textures, world, probe,
  physics, puzzle, hud, input, audio, shots, main
- `screenshots/` — four renders of the game, taken from its own code
  (`?shot=1..4&seed=…`)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `LOOK.md` / `BAR.md` / `CHARACTERS.md` — the art bar, judging bar, and
  cast the build was held to

MIT licensed.
