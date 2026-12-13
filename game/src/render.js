// Rendering: board, terrain, unit silhouettes, HUD, preview panel, screens.
// Everything is drawn with Canvas shapes — no image assets anywhere.
import { VIEW_W, VIEW_H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, COLORS, CLASSES, TERRAIN } from './config.js';
import { terrainChar, rangeTiles, manhattan } from './board.js';
import { state, selected, targetsFor, tileCenter, aliveEnemies, alivePlayers, healAmount } from './battle.js';
import { fx } from './particles.js';
import { isMuted } from './audio.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

export function buttonsFor() {
  const list = [{ id: 'mute', label: isMuted() ? 'SOUND OFF' : 'SOUND ON', x: 1128, y: 12, w: 128, h: 34 }];
  if (state.screen === 'title') {
    list.push({ id: 'start', label: '▶  START BATTLE', x: 470, y: 520, w: 340, h: 62, primary: true });
  } else if (state.screen === 'clear') {
    list.push({ id: 'next', label: '▶  NEXT MAP', x: 470, y: 470, w: 340, h: 62, primary: true });
  } else if (state.screen === 'victory' || state.screen === 'defeat') {
    list.push({ id: 'again', label: '↻  PLAY AGAIN', x: 470, y: 500, w: 340, h: 62, primary: true });
  } else if (state.screen === 'battle' && state.phase === 'player') {
    if (state.mode === 'preview') {
      list.push({ id: 'confirm', label: state.preview && state.preview.healing ? '✓ HEAL' : '⚔ CONFIRM ATTACK', x: PANEL_X + 24, y: 588, w: 236, h: 52, primary: true });
      list.push({ id: 'cancel', label: '✕ CANCEL', x: PANEL_X + 272, y: 588, w: 124, h: 52 });
    } else {
      if (selected() && !selected().acted) {
        list.push({ id: 'wait', label: '◷ WAIT', x: PANEL_X + 24, y: 588, w: 180, h: 52 });
      }
      list.push({ id: 'endturn', label: 'END TURN ▸', x: PANEL_X + 216, y: 588, w: 180, h: 52, primary: true });
    }
  }
  return list;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function textShadow(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || 800) + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(5,8,24,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function draw(ctx) {
  ctx.save();
  if (fx.shake > 0.2) {
    ctx.translate((Math.random() * 2 - 1) * fx.shake, (Math.random() * 2 - 1) * fx.shake);
  }
  drawBackground(ctx);
  drawTopBar(ctx);
  drawTurnOrder(ctx);
  drawBoard(ctx);
  drawPanel(ctx);
  drawFx(ctx);
  ctx.restore();
  if (state.bannerT > 0 && state.screen === 'battle') drawBanner(ctx);
  if (state.screen === 'title') drawTitle(ctx);
  if (state.screen === 'clear') drawClear(ctx);
  if (state.screen === 'victory' || state.screen === 'defeat') drawEnd(ctx);
  drawButtons(ctx);
}

function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#0b1026');
  g.addColorStop(0.55, '#141d47');
  g.addColorStop(1, '#1d1440');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Lantern dots drifting over the dusk.
  for (let i = 0; i < 46; i++) {
    const x = (i * 173 + 41) % VIEW_W;
    const y = (i * 97 + 23) % VIEW_H;
    const tw = 0.35 + 0.3 * Math.sin(state.time * 1.4 + i * 1.7);
    ctx.fillStyle = 'rgba(255,197,61,' + tw.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(x, y, i % 5 === 0 ? 2.6 : 1.5, 0, 6.29);
    ctx.fill();
  }
}

function drawTopBar(ctx) {
  text(ctx, '🏮 LANTERN LINE', 36, 30, 27, COLORS.gold, 'left', 900);
  text(ctx, 'turn-based tactics', 300, 32, 15, COLORS.dim, 'left', 600);
  const phaseLabel = state.phase === 'player' ? 'YOUR PHASE' : 'ENEMY PHASE';
  const phaseColor = state.phase === 'player' ? COLORS.player : COLORS.enemy;
  rr(ctx, 436, 12, 168, 36, 18);
  ctx.fillStyle = phaseColor;
  ctx.fill();
  text(ctx, phaseLabel, 520, 31, 17, '#0b1026', 'center', 900);
  text(ctx, 'MAP ' + (state.mapIndex + 1) + '/3 · ' + state.map.name, 618, 31, 17, COLORS.paper, 'left', 800);
  text(ctx, 'TURN ' + state.turn, 886, 31, 17, COLORS.soft, 'left', 800);
  text(ctx, 'SCORE ' + state.score, 968, 31, 17, COLORS.gold, 'left', 900);
}

function turnOrderUnits() {
  const speed = (u) => CLASSES[u.cls].speed;
  const players = alivePlayers().sort((a, b) => (a.acted - b.acted) || speed(b) - speed(a));
  const enemies = aliveEnemies().sort((a, b) => speed(b) - speed(a));
  return state.phase === 'player' ? [...players, ...enemies] : [...enemies, ...players];
}

function drawTurnOrder(ctx) {
  text(ctx, 'TURN ORDER', 36, 84, 13, COLORS.dim, 'left', 800);
  const units = turnOrderUnits();
  units.forEach((u, i) => {
    const x = 36 + i * 76, y = 96;
    const mine = u.side === 'player';
    rr(ctx, x, y, 68, 26, 8);
    ctx.fillStyle = u.acted && mine ? '#232c57' : mine ? '#0d4f4a' : '#57142a';
    ctx.fill();
    ctx.lineWidth = state.selectedId === u.id ? 3 : 1.5;
    ctx.strokeStyle = state.selectedId === u.id ? COLORS.gold : mine ? COLORS.player : COLORS.enemy;
    ctx.stroke();
    text(ctx, CLASSES[u.cls].glyph, x + 13, y + 14, 15, mine ? COLORS.player : COLORS.enemy, 'center', 900);
    text(ctx, u.name.slice(0, 6), x + 40, y + 9, 10.5, COLORS.paper, 'center', 800);
    text(ctx, '♥' + u.hp, x + 40, y + 20, 10, u.hp <= u.maxHp * 0.35 ? '#ff8fa3' : COLORS.soft, 'center', 800);
    if (u.acted && mine) text(ctx, '✓', x + 60, y + 8, 12, COLORS.heal, 'center', 900);
  });
  text(ctx, 'Enemies left: ' + aliveEnemies().length, BOARD_X + COLS * TILE, 84, 14, COLORS.enemy, 'right', 900);
}

function drawBoard(ctx) {
  // Board frame with a warm glow.
  ctx.save();
  ctx.shadowColor = 'rgba(255,197,61,0.35)';
  ctx.shadowBlur = 26;
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 16);
  ctx.fillStyle = '#0e1533';
  ctx.fill();
  ctx.restore();

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, x, y);
  drawHighlights(ctx);
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u);
  // Cursor frame.
  if (state.screen === 'battle' && state.phase === 'player') {
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    rr(ctx, BOARD_X + state.cursor.x * TILE + 3, BOARD_Y + state.cursor.y * TILE + 3, TILE - 6, TILE - 6, 10);
    ctx.stroke();
  }
  text(ctx, state.message, BOARD_X, BOARD_Y + ROWS * TILE + 30, 16, COLORS.soft, 'left', 700);
}

function drawTile(ctx, x, y) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const ch = terrainChar(state.map, x, y);
  let fill = (x + y) % 2 ? COLORS.plainA : COLORS.plainB;
  if (ch === 'F') fill = COLORS.forest;
  if (ch === 'H') fill = COLORS.hill;
  if (ch === 'W') fill = COLORS.water;
  if (ch === 'T') fill = COLORS.fort;
  if (ch === 'R') fill = COLORS.road;
  rr(ctx, px + 1.5, py + 1.5, TILE - 3, TILE - 3, 9);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3, 9);
  ctx.clip();
  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (ch === 'F') {
    for (const [ox, oy, s] of [[-18, 8, 1], [14, 12, 0.85], [0, -12, 1.1]]) {
      ctx.fillStyle = '#0b3d20';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - 24 * s);
      ctx.lineTo(cx + ox - 15 * s, cy + oy + 10 * s);
      ctx.lineTo(cx + ox + 15 * s, cy + oy + 10 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1e7a46';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - 24 * s);
      ctx.lineTo(cx + ox - 9 * s, cy + oy + 2 * s);
      ctx.lineTo(cx + ox + 9 * s, cy + oy + 2 * s);
      ctx.closePath(); ctx.fill();
    }
    text(ctx, '+DEF', px + TILE - 6, py + 11, 10, '#a7f3c9', 'right', 900);
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(255,230,170,0.85)';
    ctx.lineWidth = 4;
    for (const oy of [-8, 6]) {
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy + oy + 8);
      ctx.lineTo(cx, cy + oy - 8);
      ctx.lineTo(cx + 20, cy + oy + 8);
      ctx.stroke();
    }
    text(ctx, '+ATK', px + TILE - 6, py + 11, 10, '#ffe6aa', 'right', 900);
  } else if (ch === 'W') {
    ctx.strokeStyle = 'rgba(170,225,255,0.8)';
    ctx.lineWidth = 3.5;
    for (const oy of [-14, 0, 14]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const wx = px + 10 + i * 14, wy = cy + oy + (i % 2 ? -4 : 4);
        if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
  } else if (ch === 'T') {
    ctx.fillStyle = 'rgba(255,197,61,0.25)';
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 6.29); ctx.fill();
    ctx.fillStyle = COLORS.gold;
    rr(ctx, cx - 9, cy - 16, 18, 26, 6); ctx.fill();
    ctx.fillStyle = '#7c4a03';
    rr(ctx, cx - 4, cy - 10, 8, 14, 3); ctx.fill();
    text(ctx, 'FORT', px + TILE - 6, py + 11, 10, '#ffe6aa', 'right', 900);
  } else if (ch === 'R') {
    ctx.fillStyle = 'rgba(255,240,210,0.35)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 18, cy - 2, 10, 4);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.arc(px + 16 + ((x * 31 + y * 17) % 40), py + 18 + ((x * 13 + y * 29) % 36), 3, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawHighlights(ctx) {
  const unit = selected();
  const pulse = 0.55 + 0.25 * Math.sin(state.time * 5);
  if (unit && (state.mode === 'move' || state.mode === 'preview') && state.phase === 'player' && state.reachable.size) {
    // Strike range from here in red, reachable tiles in blue.
    for (const t of rangeTiles(unit, state.map, unit.x, unit.y)) {
      rr(ctx, BOARD_X + t.x * TILE + 4, BOARD_Y + t.y * TILE + 4, TILE - 8, TILE - 8, 10);
      ctx.fillStyle = 'rgba(255,51,85,0.20)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,51,85,0.65)';
      ctx.stroke();
    }
    for (const node of state.reachable.values()) {
      if (node.x === unit.x && node.y === unit.y) continue;
      const px = BOARD_X + node.x * TILE, py = BOARD_Y + node.y * TILE;
      rr(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 10);
      ctx.fillStyle = 'rgba(56,189,248,' + (0.34 * pulse + 0.18).toFixed(3) + ')';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = COLORS.move;
      ctx.stroke();
      ctx.fillStyle = '#e0f4ff';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 5, 0, 6.29); ctx.fill();
    }
  }
  if (unit && (state.mode === 'act' || state.mode === 'preview') && state.phase === 'player') {
    const { foes, allies } = targetsFor(unit);
    for (const foe of foes) ringTile(ctx, foe.x, foe.y, COLORS.attack, pulse);
    for (const ally of allies) ringTile(ctx, ally.x, ally.y, COLORS.heal, pulse);
  }
  if (state.preview) {
    const target = state.units.find((u) => u.id === state.preview.targetId);
    if (target) ringTile(ctx, target.x, target.y, COLORS.gold, 1);
  }
}

function ringTile(ctx, x, y, color, pulse) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 11);
  ctx.fillStyle = color + '33';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.65 + 0.35 * pulse;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Distinct silhouettes per class: shield, spear, bow, lantern-staff,
// horns, daggers, tall hat, crowned warden.
function drawUnit(ctx, u) {
  const mine = u.side === 'player';
  const bob = Math.sin(state.time * 2.4 + u.bobSeed) * 2;
  let x = u.px, y = u.py + bob;
  if (u.lungeT > 0) {
    const k = Math.sin((0.3 - u.lungeT) / 0.3 * Math.PI);
    x += u.lungeDx * k;
    y += u.lungeDy * k;
  }
  const team = mine ? COLORS.player : COLORS.enemy;
  const dark = mine ? COLORS.playerDark : COLORS.enemyDark;
  const big = u.cls === 'warden' ? 1.22 : u.cls === 'brute' ? 1.12 : 1;

  // Ground ring + shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(u.px, u.py + 30, 27 * big, 9, 0, 0, 6.29); ctx.fill();
  ctx.lineWidth = state.selectedId === u.id ? 4.5 : 3;
  ctx.strokeStyle = state.selectedId === u.id ? COLORS.gold : team;
  ctx.beginPath(); ctx.ellipse(u.px, u.py + 30, 29 * big, 10.5, 0, 0, 6.29); ctx.stroke();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(big, big);
  if (u.flash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(u.flash * 22));
  const facing = mine ? 1 : -1;

  // Cloak / body.
  const bodyW = u.cls === 'brute' || u.cls === 'warden' ? 30 : u.cls === 'stinger' ? 17 : 22;
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-bodyW, 28);
  ctx.quadraticCurveTo(-bodyW - 3, -6, -11, -16);
  ctx.lineTo(11, -16);
  ctx.quadraticCurveTo(bodyW + 3, -6, bodyW, 28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = team;
  ctx.beginPath();
  ctx.moveTo(-bodyW + 5, 28);
  ctx.quadraticCurveTo(-bodyW + 2, -2, -8, -13);
  ctx.lineTo(8, -13);
  ctx.quadraticCurveTo(bodyW - 2, -2, bodyW - 5, 28);
  ctx.closePath(); ctx.fill();
  // Belt sash.
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(-bodyW + 6, 12, (bodyW - 6) * 2, 5);

  // Head.
  ctx.fillStyle = mine ? '#ffd9b3' : '#c9b8e8';
  ctx.beginPath(); ctx.arc(0, -24, 12.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#14102e';
  ctx.beginPath(); ctx.arc(-4.5, -24, 2, 0, 6.29); ctx.arc(4.5, -24, 2, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#14102e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -19, 4.5, mine ? 0.15 : 3.3, mine ? 2.99 : 6.1); ctx.stroke();

  // Class gear.
  ctx.lineCap = 'round';
  if (u.cls === 'blade') {
    ctx.fillStyle = '#e8eefc';
    rr(ctx, facing * 14 - 11, -14, 22, 30, 7); ctx.fill();
    ctx.fillStyle = COLORS.player;
    rr(ctx, facing * 14 - 7, -10, 14, 22, 5); ctx.fill();
    text(ctx, '✦', facing * 14, 2, 15, COLORS.gold, 'center', 900);
    ctx.strokeStyle = '#f4f7ff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-facing * 14, 8); ctx.lineTo(-facing * 30, -22); ctx.stroke();
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-facing * 10, 2); ctx.lineTo(-facing * 19, 11); ctx.stroke();
    ctx.fillStyle = COLORS.enemy;
    ctx.beginPath(); ctx.moveTo(-3, -36); ctx.quadraticCurveTo(10, -46, 16, -34); ctx.quadraticCurveTo(6, -38, 3, -33); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'lancer') {
    ctx.strokeStyle = '#d9a45b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-facing * 22, 26); ctx.lineTo(facing * 34, -40); ctx.stroke();
    ctx.fillStyle = '#f4f7ff';
    ctx.beginPath();
    ctx.moveTo(facing * 42, -50); ctx.lineTo(facing * 28, -34); ctx.lineTo(facing * 38, -30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.moveTo(-13, -30); ctx.lineTo(0, -48); ctx.lineTo(13, -30); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'archer') {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(facing * 24, -8, 24, -1.25, 1.25, facing < 0); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
    const bx = facing * (24 + 24 * Math.cos(1.25));
    ctx.beginPath(); ctx.moveTo(bx, -8 - 24 * Math.sin(1.25)); ctx.lineTo(bx, -8 + 24 * Math.sin(1.25)); ctx.stroke();
    ctx.fillStyle = '#14532d';
    ctx.beginPath(); ctx.arc(0, -28, 14, Math.PI, 6.29); ctx.fill();
    ctx.fillRect(-14, -29, 28, 5);
  } else if (u.cls === 'mender') {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(facing * 22, 28); ctx.lineTo(facing * 22, -42); ctx.stroke();
    ctx.save();
    ctx.shadowColor = COLORS.gold; ctx.shadowBlur = 18;
    ctx.fillStyle = COLORS.gold;
    rr(ctx, facing * 22 - 9, -56, 18, 22, 6); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff3c4';
    rr(ctx, facing * 22 - 4.5, -51, 9, 12, 3); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -33, 13, Math.PI, 6.29); ctx.fill();
  } else if (u.cls === 'brute') {
    ctx.strokeStyle = '#e8e0ff'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(-14, -30, 11, 2.6, 5.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(14, -30, 11, 3.8, 0.6); ctx.stroke();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(facing * 24, 14); ctx.lineTo(facing * 38, -24); ctx.stroke();
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath(); ctx.arc(facing * 39, -27, 10, 0, 6.29); ctx.fill();
  } else if (u.cls === 'stinger') {
    ctx.fillStyle = '#2b1055';
    ctx.fillRect(-12, -31, 24, 9);
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.arc(-4.5, -26.5, 2.2, 0, 6.29); ctx.arc(4.5, -26.5, 2.2, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#f4f7ff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-16, 10); ctx.lineTo(-30, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, 10); ctx.lineTo(30, -8); ctx.stroke();
  } else if (u.cls === 'hexer') {
    ctx.fillStyle = '#3b1470';
    ctx.beginPath(); ctx.moveTo(-17, -30); ctx.lineTo(4, -66); ctx.lineTo(15, -30); ctx.closePath(); ctx.fill();
    ctx.fillRect(-20, -33, 40, 6);
    ctx.save();
    ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#c084fc';
    ctx.beginPath(); ctx.arc(facing * 26, -12, 10, 0, 6.29); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath(); ctx.arc(facing * 23, -15, 3.5, 0, 6.29); ctx.fill();
  } else if (u.cls === 'warden') {
    ctx.fillStyle = '#2a1052';
    for (const sideSign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sideSign * 16, -24);
      ctx.quadraticCurveTo(sideSign * 46, -6, sideSign * 38, 30);
      ctx.lineTo(sideSign * 20, 30);
      ctx.quadraticCurveTo(sideSign * 26, 0, sideSign * 16, -24);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = COLORS.gold;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 9 - 5, -34); ctx.lineTo(i * 9, -52 - (2 - Math.abs(i)) * 4); ctx.lineTo(i * 9 + 5, -34);
      ctx.closePath(); ctx.fill();
    }
    ctx.save();
    ctx.shadowColor = COLORS.enemy; ctx.shadowBlur = 20;
    ctx.fillStyle = COLORS.enemy;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, 6.29); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe3ea';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  if (u.acted && mine) {
    ctx.fillStyle = 'rgba(10,14,36,0.45)';
    ctx.beginPath(); ctx.arc(u.px, u.py - 6, 34, 0, 6.29); ctx.fill();
    textShadow(ctx, '✓', u.px + 26, u.py - 40, 24, COLORS.heal, 'center', 900);
  }

  // Class badge + name + HP bar (big enough to read at thumbnail size).
  ctx.fillStyle = mine ? '#0d4f4a' : '#57142a';
  ctx.beginPath(); ctx.arc(u.px - 30, u.py - 42, 12, 0, 6.29); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = team; ctx.stroke();
  text(ctx, CLASSES[u.cls].glyph, u.px - 30, u.py - 41, 14, '#ffffff', 'center', 900);
  textShadow(ctx, u.name, u.px + 8, u.py - 44, 15, '#ffffff', 'center', 900);
  const bw = 62, bx = u.px - bw / 2, by = u.py + 38;
  rr(ctx, bx - 2, by - 2, bw + 4, 15, 6);
  ctx.fillStyle = 'rgba(5,8,24,0.85)'; ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  rr(ctx, bx, by, bw * frac, 11, 5);
  ctx.fillStyle = frac > 0.5 ? COLORS.heal : frac > 0.28 ? COLORS.gold : COLORS.enemy;
  ctx.fill();
  textShadow(ctx, u.hp + '/' + u.maxHp, u.px, by + 6, 12.5, '#ffffff', 'center', 900);
}

function drawPanel(ctx) {
  const x = PANEL_X, y = 64, w = VIEW_W - PANEL_X - 24, h = 596;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(24,34,77,0.92)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();

  const unit = selected();
  const cursorUnit = state.units.find((u) => u.alive && u.x === state.cursor.x && u.y === state.cursor.y);
  const focus = unit || cursorUnit;
  let cy = y + 34;
  if (state.preview && unit) cy = drawPreview(ctx, x, cy, w, unit);
  else if (focus) cy = drawUnitCard(ctx, x, cy, w, focus);
  else {
    text(ctx, 'HOW TO PLAY', x + 24, cy, 19, COLORS.gold, 'left', 900);
    const lines = [
      '1. Click a lantern-bearer (teal).',
      '2. Blue tiles = move. Red = strike range.',
      '3. Click a glowing enemy to preview',
      '   damage, hit % and the counterattack.',
      '4. Confirm — or heal with the Mender.',
      '',
      'Forest = cover. Hill = +ATK & range.',
      'Flank an enemy for +3. Lancer charges +4.',
      'Clear 3 maps and fell the Dusk Warden!',
    ];
    lines.forEach((line, i) => text(ctx, line, x + 24, cy + 34 + i * 25, 16.5, COLORS.paper, 'left', 650));
    cy += 34 + lines.length * 25 + 8;
  }

  // Terrain under the cursor.
  const ch = terrainChar(state.map, state.cursor.x, state.cursor.y);
  const terr = TERRAIN[ch];
  rr(ctx, x + 24, cy, w - 48, 58, 12);
  ctx.fillStyle = 'rgba(11,16,38,0.65)';
  ctx.fill();
  text(ctx, '⛰ ' + terr.name, x + 40, cy + 19, 16, COLORS.paper, 'left', 900);
  text(ctx, terr.note, x + 40, cy + 42, 13.5, COLORS.soft, 'left', 650);
  cy += 72;

  // Battle log.
  text(ctx, 'BATTLE LOG', x + 24, cy + 6, 13, COLORS.dim, 'left', 800);
  state.log.slice(0, 4).forEach((line, i) => {
    text(ctx, '• ' + line, x + 24, cy + 32 + i * 23, 14.5, i === 0 ? COLORS.paper : COLORS.dim, 'left', 650);
  });
}

function drawUnitCard(ctx, x, cy, w, u) {
  const c = CLASSES[u.cls];
  const mine = u.side === 'player';
  text(ctx, (mine ? '🏮 ' : '🌑 ') + u.name + ' — ' + c.label, x + 24, cy, 23, mine ? COLORS.player : COLORS.enemy, 'left', 900);
  text(ctx, c.blurb, x + 24, cy + 30, 15, COLORS.soft, 'left', 650);
  const stats = [
    ['HP', u.hp + '/' + u.maxHp], ['ATK', c.atk + u.atkBonus], ['DEF', c.def],
    ['MOVE', c.move], ['RANGE', c.minR === c.maxR ? c.maxR : c.minR + '-' + c.maxR],
    [u.cls === 'mender' ? 'HEAL' : 'SPEED', u.cls === 'mender' ? healAmount(u) : c.speed],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + 24 + (i % 3) * ((w - 48) / 3);
    const sy = cy + 58 + Math.floor(i / 3) * 56;
    rr(ctx, sx, sy, (w - 64) / 3, 48, 10);
    ctx.fillStyle = 'rgba(11,16,38,0.65)';
    ctx.fill();
    text(ctx, label, sx + (w - 64) / 6, sy + 14, 11.5, COLORS.dim, 'center', 800);
    text(ctx, String(value), sx + (w - 64) / 6, sy + 34, 20, COLORS.paper, 'center', 900);
  });
  let next = cy + 58 + 2 * 56 + 14;
  if (mine && state.phase === 'player' && !u.acted) {
    const hint = state.mode === 'move' ? 'Blue = move · red = strike range from here'
      : state.mode === 'act' ? 'Pick a glowing target, or press WAIT'
      : 'Click this unit to command it';
    text(ctx, hint, x + 24, next, 15, COLORS.gold, 'left', 800);
    next += 28;
  }
  return next;
}

function drawPreview(ctx, x, cy, w, unit) {
  const target = state.units.find((u) => u.id === state.preview.targetId);
  if (!target) return cy;
  text(ctx, state.preview.healing ? '✚ HEAL PREVIEW' : '⚔ ATTACK PREVIEW', x + 24, cy, 20, COLORS.gold, 'left', 900);
  text(ctx, unit.name + ' (' + CLASSES[unit.cls].label + ')  →  ' + target.name + ' (' + CLASSES[target.cls].label + ')',
    x + 24, cy + 32, 17, COLORS.paper, 'left', 800);
  if (state.preview.healing) {
    const amount = Math.min(healAmount(unit), target.maxHp - target.hp);
    textShadow(ctx, '+' + amount + ' HP', x + w / 2, cy + 92, 52, COLORS.heal, 'center', 900);
    text(ctx, target.name + ': ' + target.hp + ' → ' + (target.hp + amount) + ' HP', x + w / 2, cy + 136, 18, COLORS.soft, 'center', 800);
    return cy + 168;
  }
  const fc = state.preview.forecast;
  // Big damage number, hit chance, counter — the whole decision at a glance.
  rr(ctx, x + 24, cy + 54, 168, 104, 14);
  ctx.fillStyle = 'rgba(255,51,85,0.20)'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = COLORS.attack; ctx.stroke();
  text(ctx, 'DAMAGE', x + 108, cy + 76, 13, '#ffb3c1', 'center', 900);
  textShadow(ctx, String(fc.damage), x + 108, cy + 118, 58, '#ffffff', 'center', 900);
  if (fc.kills) text(ctx, '★ KILL!', x + 108, cy + 148, 16, COLORS.gold, 'center', 900);
  rr(ctx, x + 208, cy + 54, 100, 104, 14);
  ctx.fillStyle = 'rgba(56,189,248,0.16)'; ctx.fill();
  ctx.strokeStyle = COLORS.move; ctx.stroke();
  text(ctx, 'HIT', x + 258, cy + 76, 13, '#bde7ff', 'center', 900);
  textShadow(ctx, fc.hit + '%', x + 258, cy + 118, 38, '#ffffff', 'center', 900);
  rr(ctx, x + 322, cy + 54, 86, 104, 14);
  ctx.fillStyle = fc.counter ? 'rgba(255,197,61,0.16)' : 'rgba(120,130,180,0.14)'; ctx.fill();
  ctx.strokeStyle = fc.counter ? COLORS.gold : COLORS.dim; ctx.stroke();
  text(ctx, 'COUNTER', x + 365, cy + 76, 12, COLORS.soft, 'center', 900);
  textShadow(ctx, fc.counter ? '-' + fc.counter.damage : 'NONE', x + 365, cy + 118, fc.counter ? 38 : 24, '#ffffff', 'center', 900);
  let ny = cy + 184;
  text(ctx, target.name + ' HP ' + target.hp + ' → ' + Math.max(0, target.hp - fc.damage), x + 24, ny, 16.5, COLORS.paper, 'left', 800);
  ny += 26;
  for (const note of fc.notes) {
    text(ctx, '• ' + note, x + 24, ny, 15, COLORS.gold, 'left', 750);
    ny += 24;
  }
  return ny + 6;
}

function drawFx(ctx) {
  for (const pr of fx.projectiles) {
    const t = Math.min(1, pr.t);
    const x = pr.x1 + (pr.x2 - pr.x1) * t;
    const y = pr.y1 + (pr.y2 - pr.y1) * t - Math.sin(t * Math.PI) * 46;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(pr.y2 - pr.y1, pr.x2 - pr.x1));
    if (pr.kind === 'arrow') {
      ctx.strokeStyle = '#f4f7ff'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(14, 0); ctx.stroke();
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(10, -5); ctx.lineTo(10, 5); ctx.closePath(); ctx.fill();
    } else {
      ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 18;
      ctx.fillStyle = '#c084fc';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
  for (const s of fx.slashes) {
    const k = s.life / s.ttl;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 7 - k * 4;
    ctx.beginPath();
    ctx.arc(0, 0, 34, -1.1 + k * 1.6, 0.5 + k * 1.6);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.ttl);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of fx.popups) {
    const k = p.life / p.ttl;
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    const scale = p.life < 0.14 ? 0.6 + (p.life / 0.14) * 0.55 : 1.15 - Math.min(0.15, (p.life - 0.14) * 0.3);
    textShadow(ctx, p.text, p.x, p.y, (p.big ? 44 : 24) * scale, p.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx) {
  const a = Math.min(1, state.bannerT / 0.4, (2.2 - state.bannerT) / 0.25 + 0.4);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  rr(ctx, 190, 330, 620, 76, 18);
  ctx.fillStyle = 'rgba(11,16,38,0.88)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = state.phase === 'player' ? COLORS.player : COLORS.enemy;
  ctx.stroke();
  textShadow(ctx, state.banner, 500, 369, 38, '#ffffff', 'center', 900);
  ctx.restore();
}

function overlayPanel(ctx, title, titleColor, lines) {
  ctx.fillStyle = 'rgba(6,9,26,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  rr(ctx, 300, 120, 680, 470, 26);
  ctx.fillStyle = 'rgba(20,29,71,0.96)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = COLORS.gold;
  ctx.stroke();
  textShadow(ctx, title, 640, 196, 58, titleColor, 'center', 900);
  lines.forEach((line, i) => {
    text(ctx, line.text, 640, 258 + i * 34, line.size || 20, line.color || COLORS.paper, 'center', line.weight || 700);
  });
}

function drawTitle(ctx) {
  overlayPanel(ctx, '🏮 LANTERN LINE', COLORS.gold, [
    { text: 'Turn-based tactics on a dusk-lit grid', size: 23, color: COLORS.soft },
    { text: 'Move on blue tiles · strike the red range · preview every blow', size: 19 },
    { text: 'Blade holds · Lancer charges · Archer snipes · Mender heals', size: 19, color: COLORS.player },
    { text: 'Forest cover, hill bonuses, flanks and counters decide the fight.', size: 18, color: COLORS.soft },
    { text: 'Clear 3 maps. Fell the Dusk Warden. Relight the line.', size: 20, color: COLORS.gold, weight: 900 },
    { text: 'Mouse / touch, or arrows + Enter · E end turn · M mute', size: 16, color: COLORS.dim },
  ]);
}

function drawClear(ctx) {
  overlayPanel(ctx, 'MAP CLEARED! ✦', COLORS.heal, [
    { text: state.map.name + ' is safe — the lanterns burn on.', size: 22 },
    { text: 'Score ' + state.score + '   ·   Kills ' + state.kills, size: 24, color: COLORS.gold, weight: 900 },
    { text: 'Your party mends and grows stronger (+1 ATK).', size: 19, color: COLORS.soft },
    { text: 'Next: ' + (state.mapIndex + 1 < 3 ? ['Ember Ford', 'Pinefall Ridge', 'The Dusk Warden'][state.mapIndex + 1] : ''), size: 20, color: COLORS.enemy, weight: 900 },
  ]);
}

function drawEnd(ctx) {
  const won = state.screen === 'victory';
  overlayPanel(ctx, won ? '✦ VICTORY ✦' : 'THE LANTERNS FALL', won ? COLORS.gold : COLORS.enemy, [
    { text: won ? 'The Dusk Warden is down. The line burns bright!' : 'The shadows take the ford... this time.', size: 22 },
    { text: 'FINAL SCORE  ' + state.score, size: 34, color: COLORS.gold, weight: 900 },
    { text: 'Maps cleared ' + (won ? 3 : state.mapIndex) + '/3   ·   Enemies down ' + state.kills + '   ·   Turns ' + state.turn, size: 20, color: COLORS.soft },
    { text: won ? 'Try again for a faster, cleaner clear!' : 'Use forest cover, hills and flanks — then retry!', size: 18, color: COLORS.soft },
  ]);
}

function drawButtons(ctx) {
  for (const b of buttonsFor()) {
    ctx.save();
    if (b.primary) { ctx.shadowColor = 'rgba(255,197,61,0.55)'; ctx.shadowBlur = 18; }
    rr(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.fillStyle = b.primary ? COLORS.gold : '#232c57';
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.strokeStyle = b.primary ? '#ffe6aa' : COLORS.panelEdge;
    rr(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h > 44 ? 21 : 14, b.primary ? '#231a02' : COLORS.paper, 'center', 900);
  }
}
