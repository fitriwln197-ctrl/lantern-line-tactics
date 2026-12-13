// Battle engine: turns, movement, combat previews, enemy AI, win/lose.
// Every action runs through a small timed queue so moves and strikes
// animate one after another and a turn always resolves cleanly.
import { MAPS, CLASSES, BOARD_X, BOARD_Y, TILE } from './config.js';
import { reachableTiles, rangeTiles, inRangeBand, isFlanked, terrainAt, terrainChar, unitAt, manhattan, key } from './board.js';
import { burst, popup, slash, projectile, addShake, clearFx } from './particles.js';
import { sfx } from './audio.js';
import { chance, reseed } from './random.js';

export const tileCenter = (x, y) => ({ x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 });

let nextId = 1;
function makeUnit(cls, x, y, name, side) {
  const c = CLASSES[cls];
  const p = tileCenter(x, y);
  return {
    id: nextId++, cls, name, side, x, y, px: p.x, py: p.y,
    hp: c.hp, maxHp: c.hp, atkBonus: 0, alive: true,
    acted: false, movedTiles: 0, flash: 0, lungeT: 0, lungeDx: 0, lungeDy: 0, bobSeed: Math.random() * 6.28,
  };
}

export const state = {
  screen: 'title', // title | battle | clear | victory | defeat
  mapIndex: 0, map: MAPS[0], units: [], party: [],
  turn: 1, phase: 'player', score: 0, kills: 0, combo: 0,
  selectedId: null, mode: 'idle', // idle | move | act | preview
  reachable: new Map(), preview: null, cursor: { x: 1, y: 3 },
  log: [], banner: '', bannerT: 0, message: '',
  queue: [], busyT: 0, frozen: false, time: 0, seed: 7,
};

export function logLine(text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 5);
}
export function selected() {
  return state.units.find((u) => u.id === state.selectedId) || null;
}
export const alivePlayers = () => state.units.filter((u) => u.alive && u.side === 'player');
export const aliveEnemies = () => state.units.filter((u) => u.alive && u.side === 'enemy');

export function loadMap(index, keepParty) {
  state.mapIndex = index;
  state.map = MAPS[index];
  state.turn = 1;
  state.phase = 'player';
  state.mode = 'idle';
  state.selectedId = null;
  state.preview = null;
  state.reachable = new Map();
  state.queue = [];
  state.busyT = 0;
  state.combo = 0;
  clearFx();
  if (!keepParty || !state.party.length) {
    state.party = state.map.players.map(([cls, x, y, name]) => makeUnit(cls, x, y, name, 'player'));
  } else {
    state.map.players.forEach(([cls, x, y], i) => {
      const u = state.party[i];
      u.x = x; u.y = y;
      const p = tileCenter(x, y); u.px = p.x; u.py = p.y;
      u.alive = true;
      u.hp = Math.min(u.maxHp, Math.max(u.hp, Math.ceil(u.maxHp * 0.55)) + 6);
      u.atkBonus += 1;
    });
  }
  for (const u of state.party) { u.acted = false; u.movedTiles = 0; u.flash = 0; }
  const foes = state.map.enemies.map(([cls, x, y, name]) => makeUnit(cls, x, y, name, 'enemy'));
  // Later maps hit harder: +2 HP and +1 ATK per map for every enemy.
  for (const e of foes) { e.maxHp += index * 2; e.hp = e.maxHp; e.atkBonus += index; }
  state.units = [...state.party, ...foes];
  state.cursor = { x: state.party[0].x, y: state.party[0].y };
  state.banner = 'MAP ' + (index + 1) + ' — ' + state.map.name.toUpperCase();
  state.bannerT = 2.2;
  logLine(state.map.goal + '.');
}

export function newGame(seed) {
  state.seed = seed || 7;
  reseed(state.seed);
  state.score = 0;
  state.kills = 0;
  state.party = [];
  state.log = [];
  loadMap(0, false);
  state.screen = 'battle';
  state.message = 'Select a lantern-bearer, then a blue tile.';
}

// ---- combat math (shared by preview, AI and resolution) ----
export function combatPreview(attacker, defender, movedTiles) {
  const aCls = CLASSES[attacker.cls];
  const dCls = CLASSES[defender.cls];
  const notes = [];
  let atk = aCls.atk + attacker.atkBonus;
  if (terrainChar(state.map, attacker.x, attacker.y) === 'H') { atk += 3; notes.push('Hill +3 ATK'); }
  if (attacker.cls === 'lancer' && (movedTiles || 0) >= 3) { atk += 4; notes.push('Charge +4'); }
  if (isFlanked(state.units, attacker, defender)) { atk += 3; notes.push('Flank +3'); }
  const cover = terrainAt(state.map, defender.x, defender.y);
  const def = dCls.def + cover.def;
  if (cover.def) notes.push(cover.name + ' +' + cover.def + ' DEF');
  const damage = Math.max(1, atk - def);
  let hit = 92 + terrainAt(state.map, attacker.x, attacker.y).hit + cover.hit;
  hit = Math.max(45, Math.min(100, hit));
  if (cover.hit < 0) notes.push('Cover: hit ' + hit + '%');
  let counter = null;
  if (defender.hp > damage && inRangeBand(defender, state.map, attacker.x, attacker.y)) {
    const raw = combatPreviewShallow(defender, attacker);
    counter = { damage: Math.max(1, Math.floor(raw.damage / 2)), hit: raw.hit };
  }
  return { damage, hit, notes, counter, kills: damage >= defender.hp };
}

function combatPreviewShallow(attacker, defender) {
  const atk = CLASSES[attacker.cls].atk + attacker.atkBonus +
    (terrainChar(state.map, attacker.x, attacker.y) === 'H' ? 3 : 0);
  const cover = terrainAt(state.map, defender.x, defender.y);
  const damage = Math.max(1, atk - CLASSES[defender.cls].def - cover.def);
  const hit = Math.max(45, Math.min(100, 92 + terrainAt(state.map, attacker.x, attacker.y).hit + cover.hit));
  return { damage, hit };
}

export function healAmount(mender) { return CLASSES[mender.cls].heal || 0; }

// ---- action queue ----
function enqueue(fn) { state.queue.push(fn); }
export const isBusy = () => state.busyT > 0 || state.queue.length > 0;

export function updateBattle(dt) {
  state.time += dt;
  if (state.bannerT > 0) state.bannerT -= dt;
  for (const u of state.units) {
    const p = tileCenter(u.x, u.y);
    const speed = 1 - Math.pow(0.0001, dt); // frame-rate independent glide
    u.px += (p.x - u.px) * Math.min(1, speed * 1.6);
    u.py += (p.y - u.py) * Math.min(1, speed * 1.6);
    if (u.flash > 0) u.flash -= dt;
    if (u.lungeT > 0) u.lungeT -= dt;
  }
  if (state.busyT > 0) { state.busyT -= dt; return; }
  const step = state.queue.shift();
  if (step) state.busyT = step() || 0;
}

function queueMove(unit, path) {
  for (const tile of path) {
    enqueue(() => {
      unit.x = tile.x; unit.y = tile.y;
      sfx.move();
      return 0.14;
    });
  }
  unit.movedTiles = path.length;
}

function applyDamage(attacker, defender, amount) {
  defender.hp = Math.max(0, defender.hp - amount);
  defender.flash = 0.35;
  const p = tileCenter(defender.x, defender.y);
  popup(p.x, p.y - 52, '-' + amount, defender.side === 'enemy' ? '#ffd166' : '#ff8fa3', amount >= 14);
  burst(p.x, p.y - 10, defender.side === 'enemy' ? '#ff4d6d' : '#19d3c5', amount >= 14 ? 30 : 18, 230);
  if (amount >= 14) addShake(7);
  if (attacker.side === 'player') state.score += amount * 10;
  if (defender.hp <= 0 && defender.alive) {
    defender.alive = false;
    burst(p.x, p.y - 14, '#ffffff', 42, 300);
    burst(p.x, p.y - 14, '#ffc53d', 26, 220);
    popup(p.x, p.y - 84, 'DOWN!', '#ffc53d', true);
    addShake(9);
    sfx.death();
    logLine(defender.name + ' (' + CLASSES[defender.cls].label + ') is down.');
    if (defender.side === 'enemy') {
      state.kills += 1;
      state.score += 150;
      if (state.phase === 'player') {
        state.combo += 1;
        if (state.combo >= 2) {
          state.score += state.combo * 100;
          const ap = tileCenter(attacker.x, attacker.y);
          popup(ap.x, ap.y - 92, 'COMBO x' + state.combo + '!', '#4ade80', true);
          sfx.combo();
        }
      }
    }
  }
}

function strikeFx(attacker, defender) {
  const a = tileCenter(attacker.x, attacker.y);
  const d = tileCenter(defender.x, defender.y);
  attacker.lungeT = 0.3;
  attacker.lungeDx = Math.sign(d.x - a.x) * 16;
  attacker.lungeDy = Math.sign(d.y - a.y) * 10;
  const ranged = manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1;
  if (attacker.cls === 'archer' || attacker.cls === 'hexer') sfx.bow();
  else if (attacker.cls === 'mender' || attacker.cls === 'warden') sfx.magic();
  else sfx.slash();
  return ranged;
}

function queueStrike(attacker, defender, opts) {
  const o = opts || {};
  enqueue(() => {
    if (!attacker.alive || !defender.alive) return 0.05;
    const preview = combatPreview(attacker, defender, attacker.movedTiles);
    const ranged = strikeFx(attacker, defender);
    const resolve = () => {
      const hitRoll = o.forceHit || chance(preview.hit);
      const d = tileCenter(defender.x, defender.y);
      if (hitRoll) {
        let dmg = preview.damage;
        if (o.counter) dmg = Math.max(1, Math.floor(dmg / 2));
        slash(d.x, d.y - 16, Math.random() * 1.2 - 0.6, '#ffffff');
        applyDamage(attacker, defender, dmg);
        logLine(attacker.name + ' hits ' + defender.name + ' for ' + dmg + (o.counter ? ' (counter)' : '') + '.');
      } else {
        popup(d.x, d.y - 56, 'MISS', '#c9d4ff', true);
        const cover = terrainAt(state.map, defender.x, defender.y);
        popup(d.x, d.y - 30, cover.hit < 0 ? cover.name + ' cover!' : 'dodged!', '#8d9bd6', false);
        sfx.miss();
        logLine(attacker.name + ' misses ' + defender.name + (cover.hit < 0 ? ' — ' + cover.name + ' cover.' : '.'));
      }
      checkBattleEnd();
    };
    if (ranged) {
      const a = tileCenter(attacker.x, attacker.y);
      const d = tileCenter(defender.x, defender.y);
      projectile(a.x, a.y - 34, d.x, d.y - 26, attacker.cls === 'archer' ? 'arrow' : 'orb', resolve);
      return 0.62;
    }
    resolve();
    return 0.55;
  });
  // Counterattack, if the defender survives and can reach back.
  if (!o.counter) {
    enqueue(() => {
      if (state.screen !== 'battle') return 0.05;
      if (defender.alive && attacker.alive && inRangeBand(defender, state.map, attacker.x, attacker.y)) {
        queueStrikeFront(defender, attacker);
        return 0.05;
      }
      return 0.05;
    });
  }
}
function queueStrikeFront(attacker, defender) {
  // Insert a counter at the head of the queue so it resolves immediately.
  const saved = state.queue;
  state.queue = [];
  queueStrike(attacker, defender, { counter: true });
  state.queue = state.queue.concat(saved);
}

function queueHeal(mender, ally) {
  enqueue(() => {
    const amount = Math.min(healAmount(mender), ally.maxHp - ally.hp);
    ally.hp += amount;
    const p = tileCenter(ally.x, ally.y);
    popup(p.x, p.y - 56, '+' + amount + ' HP', '#4ade80', true);
    burst(p.x, p.y - 20, '#4ade80', 24, 130);
    burst(p.x, p.y - 30, '#ffc53d', 14, 90);
    sfx.heal();
    logLine(mender.name + ' heals ' + ally.name + ' for ' + amount + '.');
    if (mender.side === 'player') state.score += amount * 5;
    return 0.6;
  });
}

export function checkBattleEnd() {
  if (state.screen !== 'battle') return;
  if (aliveEnemies().length === 0) {
    state.queue = [];
    state.busyT = 0;
    const bonus = 500 + Math.max(0, 12 - state.turn) * 50;
    state.score += bonus;
    if (state.mapIndex >= MAPS.length - 1) {
      state.screen = 'victory';
      sfx.win();
      logLine('The lantern line burns bright again.');
    } else {
      state.screen = 'clear';
      sfx.win();
      logLine(state.map.name + ' cleared! +' + bonus + ' bonus.');
    }
  } else if (alivePlayers().length === 0) {
    state.queue = [];
    state.busyT = 0;
    state.screen = 'defeat';
    sfx.lose();
    logLine('The lanterns go dark...');
  }
}

// ---- player actions ----
export function selectUnit(unit) {
  state.selectedId = unit.id;
  state.preview = null;
  if (unit.acted) { state.mode = 'idle'; state.reachable = new Map(); return; }
  state.mode = 'move';
  state.reachable = reachableTiles(state.map, state.units, unit);
  state.cursor = { x: unit.x, y: unit.y };
  state.message = unit.name + ' the ' + CLASSES[unit.cls].label + ': blue = move, red = strike range.';
  sfx.select();
}

export function targetsFor(unit) {
  const foes = aliveEnemies().filter((e) => inRangeBand(unit, state.map, e.x, e.y));
  const allies = unit.cls === 'mender'
    ? alivePlayers().filter((a) => a.hp < a.maxHp && manhattan(unit.x, unit.y, a.x, a.y) <= 2)
    : [];
  return { foes, allies };
}

export function moveSelectedTo(tile) {
  const unit = selected();
  if (!unit) return false;
  const node = state.reachable.get(key(tile.x, tile.y));
  if (!node) return false;
  queueMove(unit, node.path);
  state.mode = 'act';
  state.reachable = new Map();
  enqueue(() => {
    const t = targetsFor(unit);
    state.message = t.foes.length || t.allies.length
      ? 'Choose a glowing target, or Wait.'
      : 'No target in range — Wait to end ' + unit.name + "'s turn.";
    return 0.05;
  });
  return true;
}

export function openPreview(target) {
  const unit = selected();
  if (!unit) return;
  const healing = target.side === 'player';
  state.preview = {
    targetId: target.id, healing,
    forecast: healing ? null : combatPreview(unit, target, unit.movedTiles),
  };
  state.mode = 'preview';
  sfx.select();
}

export function cancelPreview() {
  state.preview = null;
  const unit = selected();
  state.mode = unit && !unit.acted ? (unit.movedTiles || state.mode === 'act' ? 'act' : 'move') : 'idle';
  if (unit && state.mode === 'move') state.reachable = reachableTiles(state.map, state.units, unit);
}

export function confirmPreview() {
  const unit = selected();
  if (!unit || !state.preview) return;
  const target = state.units.find((u) => u.id === state.preview.targetId);
  const healing = state.preview.healing;
  state.preview = null;
  state.mode = 'idle';
  unit.acted = true;
  if (target && target.alive) {
    if (healing) queueHeal(unit, target);
    else queueStrike(unit, target, {});
  }
  enqueue(() => { afterPlayerAction(); return 0.05; });
}

export function waitSelected() {
  const unit = selected();
  if (!unit) return;
  unit.acted = true;
  state.mode = 'idle';
  state.preview = null;
  state.reachable = new Map();
  const p = tileCenter(unit.x, unit.y);
  popup(p.x, p.y - 56, 'WAIT', '#c9d4ff', false);
  logLine(unit.name + ' waits.');
  afterPlayerAction();
}

function afterPlayerAction() {
  if (state.screen !== 'battle') return;
  checkBattleEnd();
  if (state.screen !== 'battle') return;
  const next = alivePlayers().find((u) => !u.acted);
  if (!next) { endPlayerTurn(); return; }
  state.selectedId = null;
  state.message = 'Select the next lantern-bearer (' + alivePlayers().filter((u) => !u.acted).length + ' left).';
}

export function endPlayerTurn() {
  if (state.screen !== 'battle' || state.phase !== 'player') return;
  state.phase = 'enemy';
  state.mode = 'idle';
  state.selectedId = null;
  state.preview = null;
  state.reachable = new Map();
  state.banner = 'ENEMY PHASE';
  state.bannerT = 1.4;
  state.message = 'The shadows move...';
  sfx.enemyTurn();
  enqueue(() => 0.7);
  for (const enemy of aliveEnemies().sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed)) {
    enqueue(() => {
      // The enemy's move + strike must run before the next enemy plans.
      const saved = state.queue;
      state.queue = [];
      planEnemyAction(enemy);
      state.queue = state.queue.concat(saved);
      return 0.1;
    });
  }
  enqueue(() => { startPlayerTurn(); return 0.1; });
}

function startPlayerTurn() {
  if (state.screen !== 'battle') return;
  checkBattleEnd();
  if (state.screen !== 'battle') return;
  state.turn += 1;
  state.phase = 'player';
  state.combo = 0;
  for (const u of state.units) { u.acted = false; u.movedTiles = 0; }
  // Lantern Forts mend whoever holds them.
  for (const u of state.units) {
    if (u.alive && terrainChar(state.map, u.x, u.y) === 'T' && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + 5);
      const p = tileCenter(u.x, u.y);
      popup(p.x, p.y - 54, '+5 FORT', '#4ade80', false);
    }
  }
  state.banner = 'TURN ' + state.turn + ' — YOUR MOVE';
  state.bannerT = 1.4;
  state.message = 'Select a lantern-bearer.';
  sfx.turn();
  const first = alivePlayers()[0];
  if (first) state.cursor = { x: first.x, y: first.y };
}

// ---- enemy AI: score every reachable tile + target, take the best ----
function planEnemyAction(enemy) {
  if (!enemy.alive || state.screen !== 'battle') return;
  const reach = reachableTiles(state.map, state.units, enemy);
  let best = null;
  for (const node of reach.values()) {
    const ghost = { ...enemy, x: node.x, y: node.y };
    for (const target of alivePlayers()) {
      if (!inRangeBand(ghost, state.map, target.x, target.y)) continue;
      // Preview from the ghost tile: temporarily move the real unit.
      const ox = enemy.x, oy = enemy.y;
      enemy.x = node.x; enemy.y = node.y;
      const fc = combatPreview(enemy, target, node.path.length);
      enemy.x = ox; enemy.y = oy;
      let score = fc.damage * (fc.hit / 100) * 10;
      if (fc.kills) score += 500;
      if (target.cls === 'mender' || target.cls === 'archer') score += 18; // hunt soft targets
      score += terrainAt(state.map, node.x, node.y).def * 9;
      if (fc.counter) score -= fc.counter.damage * 7;
      score -= node.cost * 2;
      if (!best || score > best.score) best = { score, node, target };
    }
  }
  if (best) {
    queueMove(enemy, best.node.path);
    const target = best.target;
    enqueue(() => {
      if (enemy.alive && target.alive) queueStrikeFront(enemy, target);
      return 0.1;
    });
    enemy.acted = true;
    return;
  }
  // No shot: advance on the nearest lantern-bearer, preferring cover.
  let bestTile = null;
  for (const node of reach.values()) {
    const nearest = Math.min(...alivePlayers().map((p) => manhattan(node.x, node.y, p.x, p.y)));
    const score = -nearest * 20 + terrainAt(state.map, node.x, node.y).def * 8 - node.cost;
    if (!bestTile || score > bestTile.score) bestTile = { score, node };
  }
  if (bestTile && bestTile.node.path.length) queueMove(enemy, bestTile.node.path);
  enemy.acted = true;
}

export function nextMap() {
  if (state.screen !== 'clear') return;
  loadMap(state.mapIndex + 1, true);
  state.screen = 'battle';
  state.message = 'Select a lantern-bearer, then a blue tile.';
  sfx.turn();
}

export { rangeTiles, unitAt };
