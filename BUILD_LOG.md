# Lantern Line — build log

Built in one agent session for the make.fun bounty
"Make the best turn-based tactics game"
(slug best-turn-based-tactics-game-20261213-1600).

## Design

Four lantern-bearers (Blade, Lancer, Archer, Mender) against shadow
raiders (Brute, Stinger, Hexer, and the Dusk Warden boss) on a 10x7
grid across 3 maps. The core decision is the attack preview: damage,
hit chance, counterattack and every terrain/flank/charge note are shown
before the player confirms. Forest cover, hill bonuses, river blocking,
fort healing, flanking (+3) and Lancer charges (+4) make positioning
matter; chained kills in one phase build a score combo.

## Play-test

Headless Chromium (Playwright): 4 staged screenshots, then a live
session — title, keyboard select, a greedy auto-player fighting full
player and enemy phases, Play Again by mouse click, and a forced
defeat path. Zero console errors after the v2 pass.

## v2 polish pass

- Balance: the greedy bot died on map 1, so enemy ATK/HP came down,
  player HP/ATK and the Mender's heal went up, counterattacks now deal
  floor(damage/2), and the AI's soft-target hunting bonus was cut.
- The score was clipped by the sound button; the top bar was re-spaced.
- Move/strike highlights now stay visible while the attack preview is
  open, so the cover shot shows grid, ranges and preview at once.
- The Warden's cape no longer renders as a black blob over its body;
  the boss screenshot spreads the enemy line so nobody hides.
- Play Again / Next Map work even while an animation timer is pending,
  and an inline favicon stops the 404 console error.
