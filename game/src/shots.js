// Deterministic staged scenes for the four screenshots (real game renders,
// frozen mid-action so the cover catches a blow landing).
import { state, loadMap, combatPreview, tileCenter, logLine } from './battle.js';
import { reachableTiles } from './board.js';
import { burst, popup, slash } from './particles.js';

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y;
  const p = tileCenter(x, y);
  unit.px = p.x; unit.py = p.y;
  if (hp !== undefined) unit.hp = hp;
  unit.acted = false;
  unit.movedTiles = 0;
}
function byName(name) { return state.units.find((u) => u.name === name); }

function stage(mapIndex, turn, score) {
  loadMap(mapIndex, false);
  state.screen = 'battle';
  state.phase = 'player';
  state.turn = turn;
  state.score = score;
  state.bannerT = 0;
  state.frozen = true;
  state.time = 2.0;
  state.log = [];
}

function selectWithPreview(unit, target) {
  state.selectedId = unit.id;
  state.mode = 'preview';
  state.reachable = reachableTiles(state.map, state.units, unit);
  state.preview = {
    targetId: target.id,
    healing: target.side === 'player',
    forecast: target.side === 'player' ? null : combatPreview(unit, target, unit.movedTiles),
  };
  state.cursor = { x: target.x, y: target.y };
}

export function stageShot(name) {
  if (name === 'cover') {
    stage(0, 3, 1240);
    place(byName('Sari'), 4, 3, 31);
    place(byName('Bimo'), 6, 3, 26);
    place(byName('Tara'), 2, 4, 27);
    place(byName('Laras'), 3, 5, 29);
    place(byName('Ghor'), 5, 3, 17);
    place(byName('Vex'), 7, 2, 21);
    place(byName('Mora'), 7, 4, 23);
    place(byName('Dun'), 7, 1, 28);
    byName('Bimo').acted = true;
    selectWithPreview(byName('Sari'), byName('Ghor'));
    state.message = 'Sari strikes Ghor — preview the blow, then CONFIRM.';
    const p = tileCenter(5, 3);
    popup(p.x, p.y - 66, '-15', '#ffd166', true);
    popup(p.x, p.y - 108, 'FLANK +3!', '#4ade80', false);
    slash(p.x, p.y - 16, -0.4, '#ffffff');
    burst(p.x, p.y - 14, '#ff4d6d', 30, 240);
    burst(p.x, p.y - 14, '#ffc53d', 16, 170);
    logLine('Bimo charges Vex for 12.');
    logLine('Ghor hits Sari for 7 (counter).');
    logLine('Tara shoots Mora for 9.');
  } else if (name === 'move') {
    stage(1, 2, 860);
    place(byName('Sari'), 3, 3, 35);
    place(byName('Bimo'), 2, 5, 32);
    place(byName('Tara'), 1, 2, 27);
    place(byName('Laras'), 2, 4, 26);
    place(byName('Vex'), 6, 2, 21);
    place(byName('Mora'), 8, 3, 23);
    place(byName('Ghor'), 7, 3, 36);
    place(byName('Nix'), 8, 5, 21);
    place(byName('Ula'), 7, 6, 23);
    const lancer = byName('Bimo');
    state.selectedId = lancer.id;
    state.mode = 'move';
    state.reachable = reachableTiles(state.map, state.units, lancer);
    state.cursor = { x: 5, y: 5 };
    state.message = 'Bimo the Lancer: blue = move 6, red = strike range. Charge 3+ for +4!';
    logLine('Enemy phase over — nobody fell.');
    logLine('Tara holds the ridge (+ATK).');
  } else if (name === 'preview') {
    stage(0, 4, 1680);
    place(byName('Sari'), 3, 3, 24);
    place(byName('Bimo'), 4, 2, 20);
    place(byName('Tara'), 1, 1, 27);
    place(byName('Laras'), 2, 5, 29);
    place(byName('Ghor'), 5, 3, 22);
    place(byName('Vex'), 6, 5, 11);
    place(byName('Mora'), 4, 1, 19);
    place(byName('Dun'), 8, 2, 34);
    selectWithPreview(byName('Tara'), byName('Mora'));
    state.message = 'Tara on the hill: +3 ATK, range 4. Check the counter before you loose!';
    const p = tileCenter(4, 1);
    popup(p.x, p.y - 66, 'HIT 100%', '#bde7ff', false);
    logLine('Sari waits in the forest cover.');
    logLine('Vex stings Bimo for 9.');
  } else if (name === 'boss') {
    stage(2, 5, 3420);
    place(byName('Sari'), 5, 3, 19);
    place(byName('Bimo'), 4, 2, 26);
    place(byName('Tara'), 3, 4, 27);
    place(byName('Laras'), 4, 4, 29);
    place(byName('Ghor'), 6, 1, 18);
    place(byName('Vex'), 8, 1, 21);
    place(byName('Mora'), 9, 2, 23);
    place(byName('Nix'), 8, 5, 14);
    place(byName('Dun'), 6, 5, 27);
    place(byName('WARDEN'), 7, 3, 34);
    byName('WARDEN').maxHp = 56;
    selectWithPreview(byName('Laras'), byName('Sari'));
    state.message = 'Laras mends Sari before the Warden strikes — heal preview up.';
    const p = tileCenter(5, 3);
    popup(p.x, p.y - 70, '+16 HP', '#4ade80', true);
    burst(p.x, p.y - 20, '#4ade80', 26, 140);
    burst(p.x, p.y - 30, '#ffc53d', 16, 100);
    const w = tileCenter(7, 3);
    popup(w.x, w.y - 86, 'WARDEN 34/56', '#ff8fa3', false);
    logLine('Bimo charges the Warden for 13!');
    logLine('The Warden counters Sari for 11.');
  }
}
