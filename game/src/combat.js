// Combat: the numbers behind every ordinary encounter. One function per side
// of a blow, so the renderer and the log never compute damage themselves.
// The tactical choice lives here: stance halves damage both ways, the torch
// is the only thing that bites the Beast, and wolves will not close on fire.
import { ENEMIES, PLAYER } from './config.js';

/** Damage the player deals to `enemy` with the gear they carry. */
export function playerDamage(state, enemy, random) {
  if (enemy.kind === 'beast' && !state.gear.torch) return 0;
  let dmg = random.int(PLAYER.baseMin, PLAYER.baseMax);
  if (enemy.kind === 'beast' && state.gear.torch) dmg += 3;
  if (state.gear.pick && enemy.kind !== 'beast') dmg += 1;
  if (state.stance === 'guard') dmg = Math.max(1, Math.floor(dmg / 2));
  return dmg;
}

/** Damage an enemy deals to the player. Guard stance halves it. */
export function enemyDamage(state, enemy, random) {
  let dmg = enemy.dmg + random.int(0, 1);
  if (state.stance === 'guard') dmg = Math.max(1, Math.floor(dmg / 2));
  return dmg;
}

/** A one-line hint for the HUD: what this turn's real choice is. */
export function tacticHint(state) {
  const adj = adjacentEnemies(state);
  if (state.screen === 'dead' || state.screen === 'won') return '';
  if (adj.length >= 2) {
    return 'Surrounded: Guard (S) halves the blows, or step back into a doorway so only one can reach you.';
  }
  if (adj.length === 1) {
    const e = adj[0];
    if (e.kind === 'goat' && e.rearing) {
      return 'The goat is rearing to charge — sidestep now, or Guard (S) and take the hit.';
    }
    if (e.kind === 'wolf' && state.gear.torch) {
      return 'The wolf fears your torch — it will keep its distance. Press on, or strike while it hesitates.';
    }
    if (e.kind === 'beast' && !state.gear.torch) {
      return 'Your blade cannot bite the Beast — find the Wolfsbane Torch first. Flee while you can.';
    }
    if (e.kind === 'raider' && e.hp <= 4) {
      return 'The raider is hurt and falling back — chase it down before it throws again.';
    }
    return 'One foe, one choice: strike, Guard (S) to weather it, or lure another out with a stone (T).';
  }
  const near = nearestEnemy(state, 4);
  if (near && near.kind === 'goat' && near.rearing) {
    return 'A goat rears up ahead — do not stand in its line. Step aside and let it charge past.';
  }
  if (state.phase === 'return') {
    return 'The pass has changed: fog, rockslide, scavengers. Pick the open trail, not the old one.';
  }
  return 'Move with HJKL / arrows. Bump a foe to strike; doorway fights are won one foe at a time.';
}

export function adjacentEnemies(state) {
  const out = [];
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const d = Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y);
    if (d === 1) out.push(e);
  }
  return out;
}

export function nearestEnemy(state, maxDist) {
  let best = null;
  let bestD = maxDist + 1;
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const d = Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

/** The name the log and the death screen use for an enemy kind. */
export function enemyName(kind) {
  return ENEMIES[kind].name;
}
