// Entry point: canvas setup, fixed-step loop, mouse / touch / keyboard input.
import { VIEW_W, VIEW_H, COLS, ROWS, TILE, BOARD_X, BOARD_Y } from './config.js';
import {
  state, newGame, loadMap, nextMap, selectUnit, moveSelectedTo, openPreview,
  cancelPreview, confirmPreview, waitSelected, endPlayerTurn, targetsFor,
  selected, isBusy, updateBattle, unitAt,
} from './battle.js';
import { draw, buttonsFor } from './render.js';
import { updateFx } from './particles.js';
import { toggleMute, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

loadMap(0, false);
state.screen = 'title';
state.bannerT = 0;
if (params.get('shot')) stageShot(params.get('shot'));

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW_W,
    y: (event.clientY - rect.top) / rect.height * VIEW_H,
  };
}

function pressButton(id) {
  if (id === 'mute') { toggleMute(); return; }
  if (isBusy() && id !== 'start' && id !== 'again' && id !== 'next') return;
  if (id === 'start' || id === 'again') { newGame(seed); sfx.turn(); }
  else if (id === 'next') nextMap();
  else if (id === 'wait') waitSelected();
  else if (id === 'endturn') endPlayerTurn();
  else if (id === 'confirm') confirmPreview();
  else if (id === 'cancel') cancelPreview();
}

function clickTile(tx, ty) {
  if (state.screen !== 'battle' || state.phase !== 'player' || isBusy()) return;
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return;
  state.cursor = { x: tx, y: ty };
  const clicked = unitAt(state.units, tx, ty);
  const unit = selected();

  if (state.mode === 'preview' && state.preview) {
    if (clicked && clicked.id === state.preview.targetId) { confirmPreview(); return; }
    cancelPreview();
    return;
  }
  if (unit && !unit.acted && (state.mode === 'act' || state.mode === 'move')) {
    const { foes, allies } = targetsFor(unit);
    const target = [...foes, ...allies].find((t) => t.x === tx && t.y === ty);
    if (target && !(state.mode === 'move' && target.side === 'player' && target !== unit && unit.cls !== 'mender')) {
      // From move mode, enemies in range can be struck without moving;
      // heal targets are offered after the mender moves (or stays).
      if (state.mode === 'act' || target.side === 'enemy') { openPreview(target); return; }
    }
    if (state.mode === 'move' && moveSelectedTo({ x: tx, y: ty })) return;
    if (state.mode === 'act') return; // must target or Wait
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) {
    if (!unit || unit.movedTiles === 0 || unit.acted) selectUnit(clicked);
  }
}

canvas.addEventListener('pointerdown', (event) => {
  const p = toGameCoords(event);
  for (const b of buttonsFor()) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  const tx = Math.floor((p.x - BOARD_X) / TILE);
  const ty = Math.floor((p.y - BOARD_Y) / TILE);
  clickTile(tx, ty);
});

canvas.addEventListener('pointermove', (event) => {
  if (state.screen !== 'battle' || isBusy()) return;
  const p = toGameCoords(event);
  const tx = Math.floor((p.x - BOARD_X) / TILE);
  const ty = Math.floor((p.y - BOARD_Y) / TILE);
  if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) state.cursor = { x: tx, y: ty };
});

window.addEventListener('keydown', (event) => {
  const k = event.key;
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (state.screen === 'title' && (k === 'Enter' || k === ' ')) { pressButton('start'); return; }
  if ((state.screen === 'victory' || state.screen === 'defeat') && k === 'Enter') { pressButton('again'); return; }
  if (state.screen === 'clear' && k === 'Enter') { pressButton('next'); return; }
  if (state.screen !== 'battle') return;
  const c = state.cursor;
  if (k === 'ArrowLeft' || k === 'a') c.x = Math.max(0, c.x - 1);
  else if (k === 'ArrowRight' || k === 'd') c.x = Math.min(COLS - 1, c.x + 1);
  else if (k === 'ArrowUp' || k === 'w') c.y = Math.max(0, c.y - 1);
  else if (k === 'ArrowDown' || k === 's') c.y = Math.min(ROWS - 1, c.y + 1);
  else if (k === 'Enter' || k === ' ') { event.preventDefault(); clickTile(c.x, c.y); }
  else if (k === 'Escape') {
    if (state.mode === 'preview') cancelPreview();
    else { state.selectedId = null; state.mode = 'idle'; state.reachable = new Map(); }
  } else if (k === 'e' || k === 'E') pressButton('endturn');
  else if (k === 'q' || k === 'Q') pressButton('wait');
  else if (k === 'Tab') {
    event.preventDefault();
    const ready = state.units.filter((u) => u.alive && u.side === 'player' && !u.acted);
    if (ready.length && !isBusy()) {
      const idx = ready.findIndex((u) => u.id === state.selectedId);
      selectUnit(ready[(idx + 1) % ready.length]);
    }
  }
});

// Fixed-step simulation (120 Hz substeps), render every animation frame.
let last = performance.now();
let acc = 0;
const STEP = 1 / 120;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    if (!state.frozen) {
      updateBattle(STEP);
      updateFx(STEP);
    }
    acc -= STEP;
  }
  draw(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for headless play-tests.
window.__lantern = {
  state, newGame, nextMap, selectUnit, moveSelectedTo, openPreview,
  confirmPreview, waitSelected, endPlayerTurn, targetsFor, isBusy, clickTile,
};
