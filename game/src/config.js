// Lantern Line — palette, board geometry, unit classes and the three maps.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const COLS = 10;
export const ROWS = 7;
export const TILE = 76;
export const BOARD_X = 36;
export const BOARD_Y = 128;
export const PANEL_X = 824;

export const COLORS = {
  ink: '#0b1026', deep: '#111a3d', panel: '#18224d', panelEdge: '#33448c',
  paper: '#fff6df', soft: '#c9d4ff', dim: '#8d9bd6',
  player: '#19d3c5', playerDark: '#0a7d78', enemy: '#ff4d6d', enemyDark: '#9e1b3c',
  gold: '#ffc53d', move: '#38bdf8', attack: '#ff3355', heal: '#4ade80',
  plainA: '#2e7d5b', plainB: '#276e50', forest: '#14532d', hill: '#8a6d3b',
  water: '#155e8a', fort: '#6b5b95', road: '#9c7a4d',
};

export const CLASSES = {
  blade:  { label: 'Blade',  glyph: 'B', hp: 38, atk: 15, def: 3, move: 4, minR: 1, maxR: 1, speed: 6, blurb: 'Sword & shield. Holds the line.' },
  lancer: { label: 'Lancer', glyph: 'L', hp: 32, atk: 12, def: 2, move: 6, minR: 1, maxR: 1, speed: 9, blurb: 'Charge 3+ tiles: +4 damage.' },
  archer: { label: 'Archer', glyph: 'A', hp: 27, atk: 14, def: 1, move: 4, minR: 2, maxR: 3, speed: 8, blurb: 'Range 2-3. Hills extend it.' },
  mender: { label: 'Mender', glyph: 'M', hp: 29, atk: 10, def: 2, move: 4, minR: 1, maxR: 2, speed: 7, heal: 16, blurb: 'Heals allies for 16.' },
  brute:  { label: 'Brute',  glyph: 'X', hp: 34, atk: 11, def: 3, move: 3, minR: 1, maxR: 1, speed: 4, blurb: 'Slow wall of muscle.' },
  stinger:{ label: 'Stinger',glyph: 'S', hp: 21, atk: 10, def: 1, move: 6, minR: 1, maxR: 1, speed: 10, blurb: 'Fast. Hunts your back line.' },
  hexer:  { label: 'Hexer',  glyph: 'H', hp: 23, atk: 12, def: 1, move: 4, minR: 2, maxR: 3, speed: 7, blurb: 'Curses from range 2-3.' },
  warden: { label: 'Warden', glyph: 'W', hp: 52, atk: 14, def: 4, move: 3, minR: 1, maxR: 2, speed: 5, blurb: 'The Dusk Warden. Ends maps.' },
};

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, hit: 0, note: 'Open ground.' },
  'R': { name: 'Road', cost: 1, def: 0, hit: 0, note: 'Open ground.' },
  'F': { name: 'Forest', cost: 2, def: 3, hit: -25, note: 'Cover: +3 DEF, attackers -25% hit.' },
  'H': { name: 'Hill', cost: 2, def: 1, hit: 10, note: 'High ground: +3 ATK, +10% hit, +1 range for bows.' },
  'W': { name: 'River', cost: 99, def: 0, hit: 0, note: 'Impassable water.' },
  'T': { name: 'Lantern Fort', cost: 1, def: 2, hit: -10, note: '+2 DEF and heals 5 each turn.' },
};

// Terrain rows are 10 wide, 7 tall. Units list [class, x, y, name].
export const MAPS = [
  {
    name: 'Ember Ford', goal: 'Defeat the shadow raiders',
    rows: [
      '..F....F..',
      '.H..WW..H.',
      '....WW.F..',
      'RRRRRRRRRR',
      '..F.WW....',
      '.T..WW..F.',
      '....F...H.',
    ],
    players: [['blade', 1, 3, 'Sari'], ['lancer', 0, 2, 'Bimo'], ['archer', 0, 4, 'Tara'], ['mender', 1, 5, 'Laras']],
    enemies: [['brute', 8, 3, 'Ghor'], ['stinger', 8, 2, 'Vex'], ['hexer', 9, 4, 'Mora'], ['brute', 9, 1, 'Dun']],
  },
  {
    name: 'Pinefall Ridge', goal: 'Break the ridge ambush',
    rows: [
      '.F.H..F...',
      '..F.HH..F.',
      'H...FF..H.',
      '..RRRRRR..',
      '.F..WW..F.',
      '..H.WW.H..',
      '.T..F...T.',
    ],
    players: [['blade', 1, 3, 'Sari'], ['lancer', 0, 5, 'Bimo'], ['archer', 0, 2, 'Tara'], ['mender', 1, 4, 'Laras']],
    enemies: [['stinger', 8, 1, 'Vex'], ['hexer', 9, 2, 'Mora'], ['brute', 8, 3, 'Ghor'], ['stinger', 9, 5, 'Nix'], ['hexer', 8, 6, 'Ula']],
  },
  {
    name: 'The Dusk Warden', goal: 'Fell the Warden, relight the line',
    rows: [
      'F...HH...F',
      '..F....F..',
      '.H.WW..H..',
      'RRRRTTRRRR',
      '..H.WW.H..',
      '.F....F...',
      '...F..F...',
    ],
    players: [['blade', 1, 3, 'Sari'], ['lancer', 0, 2, 'Bimo'], ['archer', 0, 4, 'Tara'], ['mender', 1, 5, 'Laras']],
    enemies: [['brute', 7, 2, 'Ghor'], ['stinger', 8, 1, 'Vex'], ['hexer', 9, 3, 'Mora'], ['stinger', 8, 5, 'Nix'], ['brute', 7, 4, 'Dun'], ['warden', 8, 3, 'WARDEN']],
  },
];
