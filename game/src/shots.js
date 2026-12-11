// Screenshot staging: ?shot=start|play|return|end (with &seed=N) drives the
// game through its own rules — real turns, real combat, real turns of the
// mountain answering — and stops in a scene a player could reach, then paints
// it and sets window.__shotReady. Nothing here changes the rules; it only
// plays them, fast, with a map and a plan.
import { TILE, findPath, regionAt, step, enemyAt } from './world.js';
import { adjacentEnemies, nearestEnemy } from './combat.js';

const MAX_TURNS = 2000;

function findTile(state, glyph) {
  for (let y = 0; y < state.grid.length; y += 1) {
    for (let x = 0; x < state.grid[y].length; x += 1) {
      if (state.grid[y][x] === glyph) return { x, y };
    }
  }
  return null;
}

function pathToAdjacent(state, tx, ty) {
  let best = null;
  for (const d of [{ dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 }]) {
    const nx = tx + d.dx;
    const ny = ty + d.dy;
    if (nx < 0 || ny < 0 || nx >= state.grid[0].length || ny >= state.grid.length) continue;
    const path = findPath(state, state.player.x, state.player.y, nx, ny);
    if (path && (!best || path.length < best.length)) best = path;
  }
  return best;
}

/** One autopilot turn toward `waypoint`. Returns true when it is done. */
function driveStep(state, waypoint) {
  const p = state.player;
  if (state.over) return true;
  if (p.hp < 16 && p.draughts > 0) {
    step(state, { type: 'quaff' });
    return false;
  }
  const adj = adjacentEnemies(state);
  if (adj.length >= 2 && p.stance !== 'guard') {
    step(state, { type: 'stance' });
    return false;
  }
  if (adj.length > 0) {
    // The Beast without fire cannot be hurt: do not stand and trade with it.
    const beast = adj.find((e) => e.kind === 'beast');
    if (beast && !state.gear.torch) {
      const dx = Math.sign(p.x - beast.x);
      const dy = Math.sign(p.y - beast.y);
      step(state, { dx, dy });
      return false;
    }
    // A rearing goat charges in a straight line: sidestep, do not stand in it.
    const rearing = adj.find((e) => e.kind === 'goat' && e.rearing);
    if (rearing) {
      const dx = Math.sign(p.x - rearing.x);
      const alt = state.turns % 2 === 0 ? 1 : -1;
      const side = dx !== 0 ? { dx: 0, dy: alt } : { dx: alt, dy: 0 };
      step(state, side);
      return false;
    }
    // A foe beside you is a fight, not a detour: strike the weakest one.
    // Standing your ground in a doorway beats kiting through the pass.
    const weakest = [...adj].sort((a, b) => a.hp - b.hp)[0];
    step(state, { dx: weakest.x - p.x, dy: weakest.y - p.y });
    return false;
  }
  if (p.stance === 'guard') {
    step(state, { type: 'stance' });
    return false;
  }
  // A foe two steps off — a goat lining up its charge, a wolf circling —
  // is not worth walking around: close in so next turn you can strike it.
  // Only when it can actually be reached: a foe pacing on the far side of
  // a wall is not chased through the stone, or the walk ping-pongs.
  const near = nearestEnemy(state, 2);
  if (near) {
    const chase = findPath(state, p.x, p.y, near.x, near.y);
    if (chase && chase.length <= 3 && stepTowardPoint(state, near.x, near.y)) {
      return false;
    }
  }

  if (waypoint.kind === 'clue') {
    if (state.clueFound) return true;
    const h = findTile(state, TILE.hermit);
    return walkPath(state, findPath(state, p.x, p.y, h.x, h.y));
  }
  if (waypoint.kind === 'gear') {
    if (state.gear[waypoint.gear]) return true;
    const spot = state.gearSpots[waypoint.gear];
    return walkPath(state, findPath(state, p.x, p.y, spot.x, spot.y));
  }
  if (waypoint.kind === 'quest') {
    if (state.questDone) return true;
    const t = state.target;
    return walkPath(state, findPath(state, p.x, p.y, t.x, t.y));
  }
  if (waypoint.kind === 'home') {
    if (state.over?.kind === 'won') return true;
    const home = findTile(state, TILE.home);
    return walkPath(state, findPath(state, p.x, p.y, home.x, home.y));
  }

  if (waypoint.kind === 'rockfall') {
    const rock = findTile(state, TILE.rockfall);
    if (!rock) return true;
    const d = Math.abs(rock.x - p.x) + Math.abs(rock.y - p.y);
    if (d === 1) {
      step(state, { dx: rock.x - p.x, dy: rock.y - p.y });
      return false;
    }
    const path = findPath(state, p.x, p.y, rock.x, rock.y);
    return walkPath(state, path);
  }

  if (waypoint.kind === 'beast') {
    const beast = state.enemies.find((e) => e.kind === 'beast' && e.hp > 0);
    if (!beast) return true;
    const d = Math.abs(beast.x - p.x) + Math.abs(beast.y - p.y);
    if (d === 1) {
      step(state, { dx: beast.x - p.x, dy: beast.y - p.y });
      return false;
    }
    return walkPath(state, pathToAdjacent(state, beast.x, beast.y));
  }

  // Plain 'goto': walk the path; a foe standing on the next tile gets struck.
  const path = findPath(state, p.x, p.y, waypoint.x, waypoint.y);
  return walkPath(state, path);
}

function walkPath(state, path) {
  if (!path) return 'stuck';
  if (path.length === 0) return true;
  const next = path[0];
  step(state, { dx: next.x - state.player.x, dy: next.y - state.player.y });
  return false;
}

function questPlan(state) {
  const plan = [
    { kind: 'clue' },
    { kind: 'gear', gear: 'rope' },
    { kind: 'gear', gear: state.quest.gear },
  ];
  if (state.quest.id === 'relic') plan.push({ kind: 'rockfall' }, { kind: 'quest' });
  else if (state.quest.id === 'curse') plan.push({ kind: 'quest' });
  else plan.push({ kind: 'beast' });
  return plan;
}

function waypointTarget(state, waypoint) {
  if (waypoint.kind === 'clue') return findTile(state, TILE.hermit);
  if (waypoint.kind === 'gear') return state.gearSpots[waypoint.gear];
  if (waypoint.kind === 'quest') return state.target;
  if (waypoint.kind === 'home') return findTile(state, TILE.home);
  if (waypoint.kind === 'rockfall') return findTile(state, TILE.rockfall);
  if (waypoint.kind === 'beast') {
    const beast = state.enemies.find((e) => e.kind === 'beast' && e.hp > 0);
    return beast ? { x: beast.x, y: beast.y } : null;
  }
  return null;
}

/** One stubborn step at (tx, ty): the straight axis first, then the other
 * axis, then around the side when the straight way is a wall. Returns true
 * when a turn was spent (a move or a blow), false when nothing moved. */
function stepTowardPoint(state, tx, ty) {
  const p = state.player;
  const dx = Math.sign(tx - p.x);
  const dy = Math.sign(ty - p.y);
  const axes = [];
  if (Math.abs(tx - p.x) >= Math.abs(ty - p.y)) {
    axes.push({ dx, dy: 0 }, { dx: 0, dy });
    if (dy === 0) axes.push({ dx: 0, dy: 1 }, { dx: 0, dy: -1 });
    else axes.push({ dx: -dx, dy: 0 });
  } else {
    axes.push({ dx: 0, dy }, { dx, dy: 0 });
    if (dx === 0) axes.push({ dx: 1, dy: 0 }, { dx: -1, dy: 0 });
    else axes.push({ dx: 0, dy: -dy });
  }
  for (const a of axes) {
    if (a.dx === 0 && a.dy === 0) continue;
    const turnsBefore = state.turns;
    step(state, a);
    if (state.turns > turnsBefore) return true;
  }
  return false;
}

/** A stubborn step straight at the target, used when the neat path fails:
 * a foe camping a two-wide pass is fought, not waited out. Returns false
 * when no axis moves at all. */
function greedyStep(state, tx, ty) {
  return stepTowardPoint(state, tx, ty);
}

function runPlan(state, plan, stopWhen) {
  let turns = 0;
  let questDoneTurn = -1;
  // Oscillation watch: a path that flips because a foe keeps shifting
  // walks the player back and forth over the same tiles. Count visits per
  // tile for the current waypoint; a tile seen 4 times means stuck in a
  // loop, and one stubborn step at the goal breaks it.
  const visits = new Map();
  const here = () => `${state.player.x},${state.player.y}`;
  while (turns < MAX_TURNS && !state.over) {
    if (state.questDone && questDoneTurn < 0) questDoneTurn = state.turns;
    if (stopWhen && stopWhen(state, questDoneTurn)) return;
    const wp = plan[0];
    if (!wp) return;
    const target = waypointTarget(state, wp);
    const done = driveStep(state, wp);
    if (done === 'stuck') {
      // The neat path failed: push straight through, fighting what is there.
      if (!target || !greedyStep(state, target.x, target.y)) return;
      visits.clear();
    } else if (done === true) {
      plan.shift();
      visits.clear();
    } else {
      const key = here();
      const count = (visits.get(key) ?? 0) + 1;
      visits.set(key, count);
      if (count >= 4 && target) {
        // Walking the same tile again and again: break the loop by force.
        if (!greedyStep(state, target.x, target.y)) return;
        visits.clear();
      }
    }
    turns += 1;
  }
}

export function stageShot(name, state) {
  if (name === 'start') {
    return { screen: 'title' };
  }
  if (name === 'play') {
    const plan = [
      { kind: 'clue' },
      { kind: 'gear', gear: 'rope' },
      { kind: 'gear', gear: state.quest.gear },
    ];
    // Stop mid-encounter: beside a foe, deep enough in the pass that the
    // quest panel, the clue and the gear all read on screen.
    runPlan(state, plan, (s) => {
      const region = regionAt(s.player.x, s.player.y);
      return region >= 4 && adjacentEnemies(s).length >= 1 && s.clueFound;
    });
    return { screen: state.over ? 'over' : 'play' };
  }
  if (name === 'return') {
    const plan = [...questPlan(state), { kind: 'home' }];
    // Stop a few turns into the changed pass: out of the Summit, fog in,
    // the rockslide behind, scavengers about — whichever way home it took.
    runPlan(state, plan, (s, questDoneTurn) => {
      if (!s.questDone || questDoneTurn < 0) return false;
      const region = regionAt(s.player.x, s.player.y);
      return s.turns - questDoneTurn >= 6 && region !== 9;
    });
    return { screen: state.over ? 'over' : 'play' };
  }
  if (name === 'end') {
    const plan = [...questPlan(state), { kind: 'home' }];
    runPlan(state, plan, null);
    return { screen: state.over ? 'over' : 'play' };
  }
  return { screen: 'title' };
}
