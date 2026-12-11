[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/InfoScout-X/mountain-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/InfoScout-X/mountain-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — an ASCII Roguelike

An original desktop-browser ASCII roguelike for make.fun's "When the Mountain Calls" bounty ($8, one place). No libraries, no network requests, no external art — one canvas, plain ES modules, pure ASCII.

## The climb

One `@` adventurer crosses a seeded mountain pass of **nine connected regions** (Trailhead → Pinewood → Goat Crags → Old Mine → Mist Hollow → Scree Field → Wind Gap → Ice Fall → The Summit), one keyboard turn at a time. Each seed sets exactly one quest:

- **Recover the Sun Disk** — break the rockfall chamber on the Summit with the Iron Pick (Mist Hollow).
- **Break the Shrine Curse** — carry the Sunward Charm (Old Mine) to the shrine on the Summit.
- **Drive Out the Beast** — wound the Beast on the Summit; only a Wolfsbane Torch (Old Mine) bites it.

A **true clue** exists: the hermit in the Pinewood (region 2) tells you the target, the gear it needs, and where that gear lies. Gear gates danger: a **Climbing Rope** (Old Mine) bridges the chasm into the Summit, **Crampons** (Goat Crags) cross the scree, and the quest gear opens the objective itself.

Finish the quest and **the pass changes behind you**: a rockslide seals the pass you came up, a goat trail opens elsewhere, fog rolls in (sight 9 → 5), and scavengers move in. Find a new way down to the Trailhead to win. **Death ends the run**, and the run reports its outcome.

## Tactics in an ordinary encounter

Every ordinary fight is a real choice, not a stat check:

- **Doorways win fights** — only one foe can reach you at a time; open ground gets you surrounded.
- **Guard (S)** halves the blows you take and the ones you deal.
- **Goats telegraph**: a goat rears up a turn before it charges two tiles in a straight line — sidestep and it rushes past, then needs two turns to gather itself.
- **Wolves flank** but will not close on wolfsbane fire; **raiders fall back when hurt** and throw stones from range.
- **Throw a stone (T)** to lure one foe out of its pack; **drink a draught (Q)** to heal.

## How to play

Open `game/index.html` from any static server (or run `node serve.ts` and open http://localhost:8080).

- **Move**: HJKL / arrow keys — bump a foe to strike it.
- **Wait**: `.` — let the mountain come to you.
- **Guard**: `S` toggles Guard stance.
- **Draught**: `Q` drinks a healing draught (+10 HP).
- **Throw stone**: `T` lures the nearest foe toward you.
- **Help**: `?` — **Restart**: `R` (same seed) — **New seed**: `N`.
- `?seed=N` in the URL replays the same mountain; `?shot=start|play|return|end&seed=N` stages the four screenshots.

## Layout

```
game/
  index.html          the page (canvas + status line, nothing else)
  src/
    config.js         tuning, names, palette, quest and gear tables
    random.js         seeded RNG (mulberry32) — one seed, one mountain
    world.js          generation, turns, enemy AI, the quest, the changed pass
    combat.js         damage numbers and the tactics hint
    render.js         canvas drawing: map, side panel, log, title, end screens
    input.js          keyboard mapping
    shots.js          screenshot staging (plays the real rules with an autopilot)
    main.js           boot, screens, the turn loop
main.ts               the kit's hand-in program (copies game/ + screenshots/, writes dossier.json)
serve.ts              local static server for development
```

## Verification (all run locally, 2026-12-11)

- **Logic**: `tools/test-play.mjs` drives the real rules in Node through the same autopilot the screenshots use — seeds 1–30: **26 wins, 4 deaths, 0 stalls** (the autopilot is a worse player than a human; a careful player wins more). Seed 3, the screenshot seed, wins in 246 turns with 9 kills.
- **Browser**: real keyboard play in headless Chromium (`tools/playtest.mjs`) — title → Enter → play, 16 keys = 16 turns, stance toggles, help on/off, restart — zero page errors.
- **Screenshots**: 4 real renders, 1280×720 JPEG, each ≤ 256 KiB — title, an ordinary encounter in the Wind Gap (wolf fearing the torch, raider closing in), the changed pass on the way back (fog, rockslide, scavenger), and the victory screen with the run's outcome.
- **kit check**: see `RESULTS.md`.

## Credits

Original game, written for this bounty. ASCII only — no itch.io asset packs, no external art, no libraries. The `vendor/makefun-game.ts` hand-in library and `main.ts`/`serve.ts` are the kit's own files, unchanged.
