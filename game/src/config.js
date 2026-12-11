// Every tuning number, name and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

// The map is 60 columns x 36 rows of 16 px cells: 960 px wide, 576 tall.
export const CELL = 16;
export const COLS = 60;
export const ROWS = 36;
export const MAP = { x: 8, y: 44, width: COLS * CELL, height: ROWS * CELL };

// The side panel and the log strip.
export const PANEL = { x: 976, y: 44, width: 296, height: 576 };
export const LOG = { x: 8, y: 628, width: 1264, height: 84, lines: 3 };

// Nine regions in a 3x3 grid, each 20x12 tiles.
export const REGION_W = 20;
export const REGION_H = 12;

export const REGIONS = [
  { name: 'Trailhead',   terrain: 'meadow' },
  { name: 'Pinewood',    terrain: 'forest' },
  { name: 'Goat Crags',  terrain: 'crags' },
  { name: 'Old Mine',    terrain: 'mine' },
  { name: 'Mist Hollow', terrain: 'hollow' },
  { name: 'Scree Field', terrain: 'scree' },
  { name: 'Wind Gap',    terrain: 'gap' },
  { name: 'Ice Fall',    terrain: 'ice' },
  { name: 'The Summit',  terrain: 'summit' },
];

export const QUEST_TYPES = {
  relic: {
    id: 'relic',
    title: 'Recover the Sun Disk',
    target: 'Sun Disk',
    gear: 'pick',
    gearName: 'Iron Pick',
    gearRegion: 5,
    objective: 'Break the rockfall and take the Sun Disk from the Summit.',
  },
  curse: {
    id: 'curse',
    title: 'Break the Shrine Curse',
    target: 'Cursed Shrine',
    gear: 'charm',
    gearName: 'Sunward Charm',
    gearRegion: 4,
    objective: 'Carry the Sunward Charm to the shrine on the Summit.',
  },
  beast: {
    id: 'beast',
    title: 'Drive Out the Beast',
    target: 'The Beast',
    gear: 'torch',
    gearName: 'Wolfsbane Torch',
    gearRegion: 4,
    objective: 'Wound the beast on the Summit — only wolfsbane fire bites it.',
  },
};

export const GEAR = {
  rope:    { name: 'Climbing Rope',   glyph: '/', note: 'crosses the chasm' },
  pick:    { name: 'Iron Pick',       glyph: '/', note: 'breaks rockfall' },
  charm:   { name: 'Sunward Charm',   glyph: '/', note: 'breaks the curse' },
  torch:   { name: 'Wolfsbane Torch', glyph: '/', note: 'wounds the beast' },
  crampons:{ name: 'Crampons',        glyph: '/', note: 'crosses scree' },
};

export const PLAYER = { maxHp: 30, baseMin: 4, baseMax: 7, startDraughts: 3, startStones: 3 };

export const ENEMIES = {
  goat:    { glyph: 'g', name: 'mountain goat', hp: 8,  dmg: 2, color: '#d8c9a3' },
  wolf:    { glyph: 'w', name: 'grey wolf',     hp: 6,  dmg: 2, color: '#9aa7b8' },
  raider:  { glyph: 'r', name: 'raider',        hp: 10, dmg: 2, color: '#e08a5a' },
  beast:   { glyph: 'B', name: 'the Beast',     hp: 24, dmg: 4, color: '#e05252' },
  scavenger:{ glyph: 's', name: 'scavenger',    hp: 5,  dmg: 2, color: '#8a9a6a' },
};

export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#12151d',
  panelLine: '#2a3040',
  text: '#d7dce6',
  dim: '#7d8598',
  bright: '#f2f5fa',
  accent: '#f2b544',
  hp: '#5ad08a',
  hpLow: '#e05252',
  wall: '#5b6478',
  floor: '#3a4152',
  floorDim: '#232836',
  path: '#6b5a3a',
  tree: '#4d8a4f',
  rock: '#8a8f9e',
  water: '#3f7fa8',
  ice: '#9fd8e8',
  snow: '#c9d4e2',
  chasm: '#1a2030',
  player: '#ffd94d',
  gold: '#f2b544',
  quest: '#7fd4ff',
  danger: '#ff6b5e',
  ok: '#5ad08a',
};

export const FONT = '16px "DejaVu Sans Mono", "Courier New", monospace';
export const FONT_BIG = 'bold 16px "DejaVu Sans Mono", "Courier New", monospace';
export const FONT_SMALL = '13px "DejaVu Sans Mono", "Courier New", monospace';
export const FONT_TITLE = 'bold 44px "DejaVu Sans Mono", "Courier New", monospace';
export const FONT_SUB = '20px "DejaVu Sans Mono", "Courier New", monospace';

/** How far the adventurer sees: full daylight, then fog on the way back. */
export const SIGHT_DAY = 9;
export const SIGHT_FOG = 5;
