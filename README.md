# Lantern Line — a turn-based tactics game

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![make.fun rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/fitriwln197-ctrl/lantern-line-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![make.fun reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/fitriwln197-ctrl/lantern-line-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

**Lantern Line** is a complete turn-based tactics game that plays offline in a desktop browser — no build step, no network, no external assets. Four lantern-bearers hold a dusk-lit grid against the shadow raiders across **3 maps**: a Blade who holds the line, a Lancer whose charge grows with distance, an Archer who snipes from hills, and a Mender whose lantern heals. Every blow is **previewed before you commit** — damage, hit chance, counterattack, and the terrain math behind them — so each turn is a plan, not a guess. Clear the ford, break the ridge ambush, and fell the **Dusk Warden**.

Entry for the [make.fun bounty “Make the best turn-based tactics game”](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

## How to play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

| Control | Action |
|---|---|
| Click / tap a teal unit | Select it — blue tiles are its move, red is its strike range |
| Click a blue tile | Move there (terrain costs movement) |
| Click a glowing enemy / ally | Open the attack / heal preview |
| CONFIRM ATTACK, or click the target again | Commit the blow |
| WAIT button / Q | End that unit's turn |
| END TURN button / E | Hand over to the enemy phase |
| Arrow keys + Enter, Tab | Move the cursor, confirm, cycle units |
| M | Mute · Enter — start / next map / play again |

## What is inside

- **A complete campaign:** title screen, 3 hand-built maps with rising enemy counts, map-clear rewards (the party mends and gains +1 ATK), a boss, victory and defeat screens with instant Play Again.
- **Real tactics:** Dijkstra movement over terrain costs, four player classes and four enemy classes with distinct silhouettes, HP, ATK, DEF, MOVE and range bands (the Archer and Hexer strike at range 2–3 and cannot hit adjacent foes).
- **Terrain that changes the plan:** forest gives cover (+3 DEF, attackers −25% hit), hills give +3 ATK, +10% hit and +1 bow range, rivers block movement, lantern forts heal their holder.
- **Combos that combine:** flanking an enemy grants +3 damage, a Lancer charging 3+ tiles gains +4, and chained kills in one player phase build a score combo.
- **Honest previews:** damage, hit %, counterattack and every bonus note are shown before you confirm; a miss tells you why (“Forest cover!”).
- **Enemy AI** that scores every reachable tile and target — damage, kill shots, cover, counter risk — and advances on your line when it has no shot.
- **Feel and look:** slash arcs, arrows and hex orbs, ember particles, floating damage numbers, screen shake on heavy blows, a turn-order strip, and procedural Web Audio SFX with a mute toggle. Every pixel is drawn in Canvas; every sound is synthesized live.

## Source layout

| File | One job |
|---|---|
| `game/src/config.js` | Palette, board geometry, unit classes, the three maps |
| `game/src/random.js` | Seeded RNG for reproducible battles |
| `game/src/audio.js` | Procedural Web Audio sounds, mute |
| `game/src/board.js` | Terrain, movement reach, ranges, flanking |
| `game/src/particles.js` | Particles, damage popups, slashes, projectiles, shake |
| `game/src/battle.js` | Turn engine, combat previews, enemy AI, win/lose |
| `game/src/render.js` | Board, unit silhouettes, HUD, preview panel, screens |
| `game/src/shots.js` | Deterministic staged scenes for screenshots |
| `game/src/main.js` | Canvas setup, fixed-step loop, mouse/touch/keyboard input |

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's own code, staged through `?shot=cover|move|preview|boss` (see `shots.json`): the cover catches Sari's flanked strike on Ghor with its attack preview open, the second shows the Lancer's move and strike ranges on Pinefall Ridge, the third an Archer's hilltop preview with counter math, the fourth a heal preview in front of the Dusk Warden.

## License

MIT — see [LICENSE](LICENSE).
