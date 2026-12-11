// The mountain: generation, turns, enemies, the quest and the changed pass.
// One deep module: createWorld builds a seeded state, step(state, action)
// advances exactly one player turn (enemies answer), and everything the
// renderer needs is readable off the returned state. No DOM in here, so the
// same file runs in Node for tests and in the browser for play.
import {
  COLS, ROWS, REGION_W, REGION_H, REGIONS, QUEST_TYPES, GEAR, PLAYER,
  ENEMIES, SIGHT_DAY, SIGHT_FOG,
} from './config.js';
import { enemyDamage, playerDamage } from './combat.js';

export const TILE = {
  wall: '#', floor: '.', path: ',', tree: 'T', scree: '^', water: '~',
  ice: '=', rockfall: '▓', chasm: '═', home: '⌂', shrine: 'Ω', relic: '*',
  hermit: 'H', sign: '!', gear: '/', draught: '+', stones: 'o',
};

const DIRS = [
  { dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
];

export function regionAt(x, y) {
  const col = Math.min(2, Math.floor(x / REGION_W));
  const row = Math.min(2, Math.floor(y / REGION_H));
  return row * 3 + col + 1;
}

export function regionName(id) {
  return REGIONS[id - 1].name;
}

function questForSeed(random) {
  return random.pick(['relic', 'curse', 'beast']);
}

function emptyGrid() {
  const grid = [];
  for (let y = 0; y < ROWS; y += 1) grid.push(new Array(COLS).fill(TILE.floor));
  for (let x = 0; x < COLS; x += 1) {
    grid[0][x] = TILE.wall;
    grid[ROWS - 1][x] = TILE.wall;
  }
  for (let y = 0; y < ROWS; y += 1) {
    grid[y][0] = TILE.wall;
    grid[y][COLS - 1] = TILE.wall;
  }
  return grid;
}

function carvePasses(grid, random, passes) {
  // Vertical walls between region columns, with one gap per region row.
  for (const wx of [REGION_W, REGION_W * 2]) {
    for (let row = 0; row < 3; row += 1) {
      const y0 = row * REGION_H + 1;
      const y1 = (row + 1) * REGION_H - 1;
      for (let y = y0; y < y1; y += 1) grid[y][wx] = TILE.wall;
      const gapY = random.int(y0 + 2, y1 - 3);
      passes[`v${wx}r${row}`] = gapY;
      grid[gapY][wx] = TILE.floor;
      grid[gapY + 1][wx] = TILE.floor;
    }
  }
  // Horizontal walls between region rows, with one gap per region column.
  for (const wy of [REGION_H, REGION_H * 2]) {
    for (let col = 0; col < 3; col += 1) {
      const x0 = col * REGION_W + 1;
      const x1 = (col + 1) * REGION_W - 1;
      for (let x = x0; x < x1; x += 1) grid[wy][x] = TILE.wall;
      const gapX = random.int(x0 + 2, x1 - 3);
      passes[`h${wy}c${col}`] = gapX;
      grid[wy][gapX] = TILE.floor;
      grid[wy][gapX + 1] = TILE.floor;
    }
  }
  // The pass from the Ice Fall into the Summit is split by a chasm: the
  // gap in the x=40 wall, bottom row, is chasm until a rope bridges it.
  const cy = passes.v40r2;
  grid[cy][REGION_W * 2] = TILE.chasm;
  grid[cy + 1][REGION_W * 2] = TILE.chasm;
}

function scatter(grid, random, regionId, glyph, count) {
  const col = (regionId - 1) % 3;
  const row = Math.floor((regionId - 1) / 3);
  const x0 = col * REGION_W + 1;
  const x1 = (col + 1) * REGION_W - 1;
  const y0 = row * REGION_H + 1;
  const y1 = (row + 1) * REGION_H - 1;
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 40) {
    guard += 1;
    const x = random.int(x0, x1);
    const y = random.int(y0, y1);
    if (grid[y][x] === TILE.floor) {
      grid[y][x] = glyph;
      placed += 1;
    }
  }
}

function randomFloorTile(grid, random, regionId) {
  const col = (regionId - 1) % 3;
  const row = Math.floor((regionId - 1) / 3);
  const x0 = col * REGION_W + 2;
  const x1 = (col + 1) * REGION_W - 2;
  const y0 = row * REGION_H + 2;
  const y1 = (row + 1) * REGION_H - 2;
  for (let tries = 0; tries < 200; tries += 1) {
    const x = random.int(x0, x1);
    const y = random.int(y0, y1);
    if (grid[y][x] === TILE.floor) return { x, y };
  }
  return { x: x0, y: y0 };
}

export function createWorld(random, seed) {
  const questId = questForSeed(random);
  const quest = QUEST_TYPES[questId];
  const grid = emptyGrid();
  const passes = {};
  carvePasses(grid, random, passes);

  // Region flavour, kept off the paths the player must use.
  scatter(grid, random, 2, TILE.tree, 14);
  scatter(grid, random, 3, TILE.scree, 8);
  scatter(grid, random, 5, TILE.water, 8);
  scatter(grid, random, 6, TILE.scree, 16);
  scatter(grid, random, 8, TILE.ice, 10);
  scatter(grid, random, 9, TILE.scree, 5);

  // The trailhead: home marker and a signpost near the start.
  const start = { x: 4, y: 6 };
  grid[start.y][start.x] = TILE.home;
  grid[start.y + 1][start.x + 2] = TILE.sign;

  // The hermit waits in the Pinewood with the true clue.
  const hermit = randomFloorTile(grid, random, 2);
  grid[hermit.y][hermit.x] = TILE.hermit;

  // Gear: rope always in the Old Mine; the quest gear in its own region;
  // crampons in the Goat Crags for the scree shortcut.
  const gearSpots = {};
  for (const [key, regionId] of [['rope', 4], [quest.gear, quest.gearRegion], ['crampons', 3]]) {
    const spot = randomFloorTile(grid, random, regionId);
    grid[spot.y][spot.x] = TILE.gear;
    gearSpots[key] = spot;
  }

  // Draughts and throwing stones, scattered where a tired climber finds them.
  for (const regionId of [2, 6]) {
    const s = randomFloorTile(grid, random, regionId);
    grid[s.y][s.x] = TILE.draught;
  }
  for (const regionId of [1, 5, 7]) {
    const s = randomFloorTile(grid, random, regionId);
    grid[s.y][s.x] = TILE.stones;
  }

  // The quest target waits on the Summit.
  let target = null;
  if (questId === 'relic') {
    // A rockfall chamber in the Summit's far corner; the pick opens it.
    const cx = COLS - 4;
    const cy = ROWS - 4;
    for (let x = cx - 2; x <= cx + 1; x += 1) grid[cy - 1][x] = TILE.wall;
    for (let y = cy - 1; y <= cy + 1; y += 1) grid[y][cx + 2] = TILE.wall;
    grid[cy][cx - 3] = TILE.rockfall;
    grid[cy][cx] = TILE.relic;
    target = { x: cx, y: cy };
  } else if (questId === 'curse') {
    const s = randomFloorTile(grid, random, 9);
    grid[s.y][s.x] = TILE.shrine;
    target = s;
  }

  // Enemies, seeded per region. The Summit holds the Beast, or wolves.
  const enemies = [];
  const spawn = (kind, regionId, count) => {
    for (let i = 0; i < count; i += 1) {
      const s = randomFloorTile(grid, random, regionId);
      const def = ENEMIES[kind];
      enemies.push({ kind, x: s.x, y: s.y, hp: def.hp, maxHp: def.hp, dmg: def.dmg, rearing: false, cool: 0, skip: false });
    }
  };
  spawn('goat', 3, 2);
  spawn('wolf', 4, 2);
  spawn('wolf', 5, 2);
  spawn('goat', 6, 2);
  spawn('wolf', 6, 1);
  spawn('raider', 7, 1);
  spawn('wolf', 7, 1);
  spawn('raider', 8, 1);
  spawn('wolf', 8, 1);
  if (questId === 'beast') {
    const s = randomFloorTile(grid, random, 9);
    const def = ENEMIES.beast;
    enemies.push({ kind: 'beast', x: s.x, y: s.y, hp: def.hp, maxHp: def.hp, dmg: def.dmg, rearing: false, cool: 0, skip: false });
    target = s;
  } else {
    spawn('wolf', 9, 2);
  }

  const state = {
    seed,
    quest,
    phase: 'quest',
    turns: 0,
    kills: 0,
    grid,
    passes,
    gearSpots,
    target,
    player: { x: start.x, y: start.y, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, stance: 'strike', draughts: PLAYER.startDraughts, stones: PLAYER.startStones },
    gear: { rope: false, pick: false, charm: false, torch: false, crampons: false },
    enemies,
    clueFound: false,
    questDone: false,
    fog: false,
    rockslide: false,
    log: [],
    visited: new Set([1]),
    explored: new Uint8Array(COLS * ROWS),
    over: null,
    random,
  };
  markExplored(state);
  pushLog(state, `Seed ${seed} — ${quest.title}. Nine regions stand between you and the Summit.`);
  pushLog(state, 'Seek the hermit in the Pinewood (region 2). He knows the true way.');
  return state;
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TILE.wall;
  return state.grid[y][x];
}

export function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y) ?? null;
}

function isPassableTile(state, x, y) {
  const t = tileAt(state, x, y);
  if (t === TILE.wall || t === TILE.tree || t === TILE.water) return false;
  // The hermit is a person, not a floor tile: you talk to him by bumping
  // him, never by walking through him — and a path must never route
  // through him, or the walker bumps him forever. (findPath still lets
  // him be the target itself, so the clue waypoint can reach him.)
  if (t === TILE.hermit) return false;
  if (t === TILE.scree) return state.gear.crampons;
  if (t === TILE.chasm) return state.gear.rope;
  if (t === TILE.rockfall) return false;
  return true;
}

/** Breadth-first path over tiles the player can cross with their gear. */
export function findPath(state, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const key = (x, y) => y * COLS + x;
  const prev = new Map();
  const seen = new Set([key(sx, sy)]);
  const queue = [{ x: sx, y: sy }];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const k = key(nx, ny);
      if (seen.has(k)) continue;
      const isTarget = nx === tx && ny === ty;
      if (!isTarget && !isPassableTile(state, nx, ny)) continue;
      if (!isTarget && enemyAt(state, nx, ny)) continue;
      seen.add(k);
      prev.set(k, cur);
      if (isTarget) {
        const path = [];
        let node = { x: nx, y: ny };
        while (!(node.x === sx && node.y === sy)) {
          path.unshift(node);
          node = prev.get(key(node.x, node.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

function markExplored(state) {
  const sight = state.fog ? SIGHT_FOG : SIGHT_DAY;
  const p = state.player;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const d = Math.abs(x - p.x) + Math.abs(y - p.y);
      if (d <= sight) state.explored[y * COLS + x] = 1;
    }
  }
}

export function sightRadius(state) {
  return state.fog ? SIGHT_FOG : SIGHT_DAY;
}

function clueText(state) {
  const q = state.quest;
  const rope = 'Bring rope — the Ice Fall pass (region 8) is split by a chasm.';
  if (q.id === 'relic') return `The Sun Disk lies in a rockfall chamber at the Summit (region 9). The Iron Pick rests in the Mist Hollow (region 5). ${rope}`;
  if (q.id === 'curse') return `The shrine at the Summit (region 9) is cursed. The Sunward Charm rests in the Old Mine (region 4). ${rope}`;
  return `The Beast dens at the Summit (region 9). Only a Wolfsbane Torch — in the Old Mine (region 4) — can wound it. ${rope}`;
}

/** The mountain shifts once the quest is done: the way back is not the way up. */
function applyReturnShift(state) {
  state.phase = 'return';
  state.fog = true;
  state.rockslide = true;
  // The rockslide seals the Mist Hollow -> Ice Fall pass (h24, middle gap).
  const gapX = state.passes.h24c1;
  state.grid[REGION_H * 2][gapX] = TILE.wall;
  state.grid[REGION_H * 2][gapX + 1] = TILE.wall;
  state.grid[REGION_H * 2][gapX - 1] = TILE.wall;
  // A goat trail opens between the Mist Hollow and the Scree Field.
  const gy = state.passes.v40r1;
  state.grid[gy][REGION_W * 2] = TILE.floor;
  state.grid[gy + 1][REGION_W * 2] = TILE.floor;
  pushLog(state, 'THE MOUNTAIN SHIFTS! A rockslide seals the pass below — a goat trail opens to the east.');
  pushLog(state, 'Fog rolls in. Scavengers pick over the trail. Find a new way down to the Trailhead.');
  // Scavengers move in behind you.
  const spawn = (regionId) => {
    const s = randomFloorTile(state.grid, state.random, regionId);
    const def = ENEMIES.scavenger;
    state.enemies.push({ kind: 'scavenger', x: s.x, y: s.y, hp: def.hp, maxHp: def.hp, dmg: def.dmg, rearing: false, cool: 0, skip: false });
  };
  spawn(8);
  spawn(8);
  spawn(7);
  spawn(5);
}

function completeQuest(state) {
  state.questDone = true;
  if (state.quest.id === 'relic') pushLog(state, 'You lift the Sun Disk — it is warm as a coal. Now get down alive.');
  if (state.quest.id === 'curse') pushLog(state, 'The charm flares; the shrine sighs and the curse lifts like smoke.');
  if (state.quest.id === 'beast') pushLog(state, 'The Beast falls. The pass is quiet for the first time in years.');
  applyReturnShift(state);
}

function pickUpGear(state, x, y) {
  // Which gear lies here is decided by where generation put it.
  for (const [key, spot] of Object.entries(state.gearSpots)) {
    if (spot.x === x && spot.y === y) {
      state.gear[key] = true;
      state.grid[y][x] = TILE.floor;
      pushLog(state, `You take the ${GEAR[key].name} — ${GEAR[key].note}.`);
      return true;
    }
  }
  return false;
}

function enemiesAct(state) {
  const p = state.player;
  for (const e of state.enemies) {
    if (e.hp <= 0 || state.over) continue;
    if (e.kind === 'beast') {
      e.skip = !e.skip;
      if (e.skip) continue;
    }
    const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    // The mountain is big: a foe only hunts you once you are close enough
    // to be worth hunting. Far away it holds its own ground.
    if (dist > 9) continue;
    const dx = Math.sign(p.x - e.x);
    const dy = Math.sign(p.y - e.y);

    if (e.kind === 'goat' && e.rearing) {
      // The charge: two tiles straight at you, or past you if you stepped aside.
      // Afterwards the goat needs two turns to gather itself: no instant re-rear.
      e.rearing = false;
      e.cool = 2;
      for (let i = 0; i < 2; i += 1) {
        const nx = e.x + e.chargeDx;
        const ny = e.y + e.chargeDy;
        if (nx === p.x && ny === p.y) {
          hurtPlayer(state, e, 'gored by the charging goat');
          break;
        }
        if (!isPassableTile(state, nx, ny) || enemyAt(state, nx, ny)) break;
        e.x = nx;
        e.y = ny;
      }
      continue;
    }
    if (e.kind === 'goat' && e.cool > 0) e.cool -= 1;
    if (e.kind === 'goat' && e.cool === 0 && dist <= 4 && (e.x === p.x || e.y === p.y)) {
      e.rearing = true;
      e.chargeDx = dx;
      e.chargeDy = dy;
      pushLog(state, 'The mountain goat rears up — it is about to charge!');
      continue;
    }
    if (e.kind === 'wolf' && state.gear.torch && dist <= 3) {
      // Wolves will not close on wolfsbane fire.
      stepAway(state, e, dx, dy);
      continue;
    }
    if (e.kind === 'raider' && e.hp <= 4 && dist <= 5) {
      stepAway(state, e, dx, dy);
      continue;
    }
    if (e.kind === 'raider' && dist >= 3 && dist <= 5 && (e.x === p.x || e.y === p.y)) {
      const dmg = 1;
      p.hp -= dmg;
      pushLog(state, `A raider's stone clips you for ${dmg}.`);
      checkDeath(state, 'a raider’s stone');
      continue;
    }
    if (dist === 1) {
      hurtPlayer(state, e, `slain by ${ENEMIES[e.kind].name}`);
      continue;
    }
    stepToward(state, e, dx, dy);
  }
}

function stepToward(state, e, dx, dy) {
  const p = state.player;
  const tries = Math.abs(p.x - e.x) >= Math.abs(p.y - e.y)
    ? [{ dx, dy: 0 }, { dx: 0, dy }]
    : [{ dx: 0, dy }, { dx, dy: 0 }];
  for (const t of tries) {
    const nx = e.x + t.dx;
    const ny = e.y + t.dy;
    if (t.dx === 0 && t.dy === 0) continue;
    if (!isPassableTile(state, nx, ny)) continue;
    if (enemyAt(state, nx, ny)) continue;
    if (nx === p.x && ny === p.y) continue;
    e.x = nx;
    e.y = ny;
    return;
  }
}

function stepAway(state, e, dx, dy) {
  const tries = [{ dx: -dx, dy: 0 }, { dx: 0, dy: -dy }, { dx: 0, dy }, { dx, dy: 0 }];
  for (const t of tries) {
    const nx = e.x + t.dx;
    const ny = e.y + t.dy;
    if (t.dx === 0 && t.dy === 0) continue;
    if (!isPassableTile(state, nx, ny)) continue;
    if (enemyAt(state, nx, ny)) continue;
    if (nx === state.player.x && ny === state.player.y) continue;
    e.x = nx;
    e.y = ny;
    return;
  }
}

function hurtPlayer(state, e, cause) {
  const dmg = enemyDamage(state, e, state.random);
  state.player.hp -= dmg;
  pushLog(state, `The ${ENEMIES[e.kind].name} hits you for ${dmg}.`);
  checkDeath(state, cause);
}

function checkDeath(state, cause) {
  if (state.player.hp > 0) return;
  state.player.hp = 0;
  state.over = { kind: 'dead', cause };
  pushLog(state, `You fall on the mountain — ${cause}. The run ends.`);
}

// ---- the player's turn ----

/**
 * Advance one turn. `action` is {dx,dy} to move, or {type} for 'wait',
 * 'quaff', 'throw' or 'stance'. Bumping a wall, a locked gate or a foe that
 * cannot be reached spends no turn; everything else spends exactly one, and
 * the mountain answers.
 */
export function step(state, action) {
  if (state.over) return state;
  const p = state.player;
  let spent = false;

  if (action.type === 'wait') {
    spent = true;
  } else if (action.type === 'stance') {
    p.stance = p.stance === 'guard' ? 'strike' : 'guard';
    pushLog(state, p.stance === 'guard' ? 'You raise your guard — half the blows, half your own.' : 'You lower your guard and set your feet to strike.');
    spent = true;
  } else if (action.type === 'quaff') {
    if (p.draughts <= 0) {
      pushLog(state, 'No draught left.');
    } else if (p.hp >= p.maxHp) {
      pushLog(state, 'You are already hale — save the draught.');
    } else {
      p.draughts -= 1;
      p.hp = Math.min(p.maxHp, p.hp + 10);
      pushLog(state, `You drink a draught. Warmth spreads. HP ${p.hp}/${p.maxHp}.`);
      spent = true;
    }
  } else if (action.type === 'throw') {
    if (p.stones <= 0) {
      pushLog(state, 'No stones to throw.');
    } else {
      p.stones -= 1;
      let best = null;
      let bestD = 7;
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (!best) {
        pushLog(state, 'You toss a stone into the dark. Nothing stirs.');
      } else {
        best.hp -= 1;
        pushLog(state, `Your stone clips the ${ENEMIES[best.kind].name} — it turns toward you, alone.`);
        // Lure: the struck foe steps one tile closer, away from its pack.
        const dx = Math.sign(p.x - best.x);
        const dy = Math.sign(p.y - best.y);
        const nx = best.x + (Math.abs(p.x - best.x) >= Math.abs(p.y - best.y) ? dx : 0);
        const ny = best.y + (Math.abs(p.x - best.x) >= Math.abs(p.y - best.y) ? 0 : dy);
        if (isPassableTile(state, nx, ny) && !enemyAt(state, nx, ny) && !(nx === p.x && ny === p.y)) {
          best.x = nx;
          best.y = ny;
        }
        if (best.hp <= 0) {
          state.kills += 1;
          pushLog(state, `The ${ENEMIES[best.kind].name} falls to your stone.`);
        }
      }
      spent = true;
    }
  } else {
    const nx = p.x + action.dx;
    const ny = p.y + action.dy;
    const foe = enemyAt(state, nx, ny);
    if (foe) {
      const dmg = playerDamage(state, foe, state.random);
      if (dmg === 0) {
        pushLog(state, 'Your blade skids off the Beast’s hide — only wolfsbane fire can wound it!');
      } else {
        foe.hp -= dmg;
        pushLog(state, `You strike the ${ENEMIES[foe.kind].name} for ${dmg}.`);
        if (foe.hp <= 0) {
          state.kills += 1;
          pushLog(state, `The ${ENEMIES[foe.kind].name} falls.`);
          if (foe.kind === 'beast' && state.quest.id === 'beast' && !state.questDone) {
            completeQuest(state);
          }
        }
      }
      spent = true;
    } else {
      const t = tileAt(state, nx, ny);
      if (t === TILE.wall || t === TILE.tree || t === TILE.water) {
        pushLog(state, t === TILE.tree ? 'Pines block the way.' : t === TILE.water ? 'Cold water — no crossing here.' : 'Stone wall. The mountain does not move.');
      } else if (t === TILE.scree && !state.gear.crampons) {
        pushLog(state, 'Loose scree — you would slide. Crampons would hold you.');
      } else if (t === TILE.chasm && !state.gear.rope) {
        pushLog(state, 'A chasm splits the pass. A rope would bridge it.');
      } else if (t === TILE.rockfall) {
        if (state.gear.pick) {
          state.grid[ny][nx] = TILE.floor;
          pushLog(state, 'Your pick bites the rockfall — the way opens.');
          spent = true;
        } else {
          pushLog(state, 'Rockfall seals the chamber. An iron pick could break it.');
        }
      } else if (t === TILE.hermit) {
        state.clueFound = true;
        pushLog(state, `Hermit: “${clueText(state)}”`);
        spent = true;
      } else if (t === TILE.sign) {
        p.x = nx;
        p.y = ny;
        state.grid[ny][nx] = TILE.floor;
        pushLog(state, 'Signpost: “Nine regions to the Summit. Seek the hermit in the Pinewood.”');
        spent = true;
      } else if (t === TILE.shrine) {
        if (state.quest.id !== 'curse') {
          pushLog(state, 'An old shrine, quiet and cold.');
          spent = true;
        } else if (!state.gear.charm) {
          pushLog(state, 'The shrine hums with a curse. The Sunward Charm could break it.');
        } else {
          p.x = nx;
          p.y = ny;
          completeQuest(state);
          spent = true;
        }
      } else if (t === TILE.relic) {
        p.x = nx;
        p.y = ny;
        pushLog(state, 'You lift the Sun Disk from its bed of stone.');
        completeQuest(state);
        spent = true;
      } else if (t === TILE.beast) {
        // The Beast is an enemy, handled above; this never fires.
        spent = false;
      } else {
        p.x = nx;
        p.y = ny;
        if (t === TILE.gear) pickUpGear(state, nx, ny);
        else if (t === TILE.draught) {
          p.draughts += 1;
          state.grid[ny][nx] = TILE.floor;
          pushLog(state, 'You pocket a healing draught.');
        } else if (t === TILE.stones) {
          p.stones += 3;
          state.grid[ny][nx] = TILE.floor;
          pushLog(state, 'You gather three throwing stones.');
        } else if (t === TILE.home && state.phase === 'return') {
          state.over = { kind: 'won' };
          pushLog(state, 'You step back onto the Trailhead, alive, the quest done. The mountain lets you go.');
        }
        spent = true;
      }
    }
  }

  if (!spent || state.over) {
    markExplored(state);
    return state;
  }
  state.turns += 1;
  state.visited.add(regionAt(p.x, p.y));
  enemiesAct(state);
  markExplored(state);
  return state;
}

export function clueLine(state) {
  return state.clueFound ? clueText(state) : 'Not yet found — seek the hermit in the Pinewood (region 2).';
}

export function questStatus(state) {
  if (state.questDone) return state.phase === 'return' ? 'Quest done — return to the Trailhead (region 1).' : state.quest.objective;
  return state.quest.objective;
}

