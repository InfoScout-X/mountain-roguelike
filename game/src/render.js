// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Every
// glyph is drawn from the ASCII map itself — no images, no external art.
import {
  VIEW, CELL, COLS, ROWS, MAP, PANEL, LOG, REGIONS, FONT, FONT_BIG,
  FONT_SMALL, FONT_TITLE, FONT_SUB, PALETTE, GEAR,
} from './config.js';
import { TILE, regionAt, regionName, sightRadius, clueLine, questStatus } from './world.js';
import { tacticHint, adjacentEnemies } from './combat.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_HELP = 'help';
export const SCREEN_OVER = 'over';

const TILE_COLORS = {
  [TILE.wall]: PALETTE.wall,
  [TILE.floor]: PALETTE.floor,
  [TILE.path]: PALETTE.path,
  [TILE.tree]: PALETTE.tree,
  [TILE.scree]: PALETTE.rock,
  [TILE.water]: PALETTE.water,
  [TILE.ice]: PALETTE.ice,
  [TILE.rockfall]: PALETTE.rock,
  [TILE.chasm]: PALETTE.chasm,
  [TILE.home]: PALETTE.gold,
  [TILE.shrine]: PALETTE.quest,
  [TILE.relic]: PALETTE.gold,
  [TILE.hermit]: PALETTE.quest,
  [TILE.sign]: PALETTE.dim,
  [TILE.gear]: PALETTE.gold,
  [TILE.draught]: PALETTE.hp,
  [TILE.stones]: PALETTE.dim,
};

function wrap(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars && line) {
      lines.push(line);
      line = w;
    } else {
      line = (line + ' ' + w).trim();
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.scale = scale;
    view.x = (width - VIEW.width * scale) / 2;
    view.y = (height - VIEW.height * scale) / 2;
    context.setTransform(scale, 0, 0, scale, view.x, view.y);
  }

  function text(str, x, y, color, font = FONT, align = 'left') {
    context.fillStyle = color;
    context.font = font;
    context.textAlign = align;
    context.textBaseline = 'top';
    context.fillText(str, x, y);
  }

  function drawMap(state) {
    const p = state.player;
    const sight = sightRadius(state);
    context.font = FONT;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (!state.explored[y * COLS + x]) continue;
        const px = MAP.x + x * CELL;
        const py = MAP.y + y * CELL;
        const d = Math.abs(x - p.x) + Math.abs(y - p.y);
        const visible = d <= sight;
        const glyph = state.grid[y][x];
        const color = visible ? (TILE_COLORS[glyph] ?? PALETTE.text) : PALETTE.floorDim;
        if (glyph === TILE.floor || glyph === TILE.path) {
          // Explored ground stays faintly drawn even out of sight, so the
          // trail the player has walked never reads as empty black.
          context.fillStyle = visible ? (glyph === TILE.path ? '#241f16' : '#161a24') : '#10131b';
          context.fillRect(px, py, CELL, CELL);
          context.fillStyle = visible ? (glyph === TILE.path ? '#5a4d33' : '#2e3444') : '#1c212e';
          context.fillText(glyph === TILE.path ? ',' : '·', px + 5, py + 1);
          continue;
        }
        context.fillStyle = color;
        context.font = FONT;
        context.textAlign = 'left';
        context.textBaseline = 'top';
        context.fillText(glyph, px + 2, py);
      }
    }
    // Enemies, only where seen.
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (d > sight) continue;
      const px = MAP.x + e.x * CELL;
      const py = MAP.y + e.y * CELL;
      const color = { goat: '#d8c9a3', wolf: '#9aa7b8', raider: '#e08a5a', beast: '#ff6b5e', scavenger: '#8a9a6a' }[e.kind];
      context.fillStyle = color;
      context.font = FONT_BIG;
      context.fillText(e.kind === 'beast' ? 'B' : e.kind[0], px + 3, py);
      if (e.hp < e.maxHp) {
        context.fillStyle = '#3a0d0d';
        context.fillRect(px + 1, py + 1, CELL - 2, 3);
        context.fillStyle = '#e05252';
        context.fillRect(px + 1, py + 1, (CELL - 2) * (e.hp / e.maxHp), 3);
      }
    }
    // The adventurer.
    const px = MAP.x + p.x * CELL;
    const py = MAP.y + p.y * CELL;
    context.fillStyle = '#3a2f00';
    context.fillRect(px, py, CELL, CELL);
    context.fillStyle = PALETTE.player;
    context.font = FONT_BIG;
    context.fillText('@', px + 3, py);
    // A faint ring marks the sight radius in fog.
    if (state.fog) {
      context.strokeStyle = 'rgba(127,212,255,0.25)';
      context.strokeRect(MAP.x + (p.x - sight) * CELL, MAP.y + (p.y - sight) * CELL, sight * 2 * CELL, sight * 2 * CELL);
    }
  }

  function drawPanel(state) {
    const x = PANEL.x;
    let y = PANEL.y;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x - 8, y - 8, PANEL.width + 16, PANEL.height + 16);
    context.strokeStyle = PALETTE.panelLine;
    context.strokeRect(x - 8, y - 8, PANEL.width + 16, PANEL.height + 16);

    const region = regionAt(state.player.x, state.player.y);
    text(`SEED ${state.seed}`, x, y, PALETTE.dim, FONT_SMALL);
    text(`REGION ${region}/9 — ${regionName(region).toUpperCase()}`, x, y + 18, PALETTE.bright, FONT_BIG);
    y += 46;
    context.strokeStyle = PALETTE.panelLine;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + PANEL.width, y);
    context.stroke();
    y += 10;

    text('QUEST', x, y, PALETTE.accent, FONT_SMALL);
    y += 18;
    for (const line of wrap(state.quest.title, 34)) {
      text(line, x, y, PALETTE.text, FONT);
      y += 18;
    }
    for (const line of wrap(questStatus(state), 34)) {
      text(line, x, y, PALETTE.dim, FONT_SMALL);
      y += 16;
    }
    y += 6;
    text('CLUE', x, y, PALETTE.accent, FONT_SMALL);
    y += 18;
    const clue = state.clueFound ? clueLine(state) : 'Not yet found — seek the hermit in the Pinewood (region 2).';
    for (const line of wrap(clue, 34)) {
      text(line, x, y, state.clueFound ? PALETTE.quest : PALETTE.dim, FONT_SMALL);
      y += 16;
    }
    y += 6;
    text('GEAR', x, y, PALETTE.accent, FONT_SMALL);
    y += 18;
    for (const key of Object.keys(GEAR)) {
      const has = state.gear[key];
      text(`${has ? '✓' : '·'} ${GEAR[key].name}`, x, y, has ? PALETTE.ok : PALETTE.dim, FONT_SMALL);
      y += 16;
    }
    y += 6;
    const p = state.player;
    const hpColor = p.hp <= 8 ? PALETTE.hpLow : PALETTE.hp;
    text(`HP ${p.hp}/${p.maxHp}`, x, y, hpColor, FONT_BIG);
    context.fillStyle = '#2a1210';
    context.fillRect(x + 110, y + 3, 150, 10);
    context.fillStyle = hpColor;
    context.fillRect(x + 110, y + 3, 150 * (p.hp / p.maxHp), 10);
    y += 24;
    text(`Stance: ${p.stance === 'guard' ? 'GUARD (halved blows)' : 'STRIKE'}`, x, y, PALETTE.text, FONT_SMALL);
    y += 16;
    text(`Draughts ${p.draughts}  ·  Stones ${p.stones}  ·  Kills ${state.kills}`, x, y, PALETTE.text, FONT_SMALL);
    y += 22;
    text(`Turns ${state.turns}  ·  Regions ${state.visited.size}/9`, x, y, PALETTE.dim, FONT_SMALL);
    y += 24;
    context.strokeStyle = PALETTE.panelLine;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + PANEL.width, y);
    context.stroke();
    y += 10;
    text('TACTICS', x, y, PALETTE.accent, FONT_SMALL);
    y += 18;
    for (const line of wrap(tacticHint(state), 34)) {
      text(line, x, y, PALETTE.text, FONT_SMALL);
      y += 16;
    }
    y += 8;
    text('HJKL/arrows move · bump to strike', x, y, PALETTE.dim, FONT_SMALL);
    y += 16;
    text('. wait · S guard · Q drink · T throw', x, y, PALETTE.dim, FONT_SMALL);
    y += 16;
    text('? help · R restart · N new seed', x, y, PALETTE.dim, FONT_SMALL);
    y += 26;
    text('ASCII only · original · no art', x, y, PALETTE.dim, FONT_SMALL);
  }

  function drawLog(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(LOG.x - 8, LOG.y - 8, LOG.width + 16, LOG.height + 16);
    context.strokeStyle = PALETTE.panelLine;
    context.strokeRect(LOG.x - 8, LOG.y - 8, LOG.width + 16, LOG.height + 16);
    const lines = state.log.slice(-LOG.lines);
    lines.forEach((line, i) => {
      const wrapped = wrap(line, 118);
      wrapped.slice(0, 1).forEach((w) => {
        text(w, LOG.x, LOG.y + i * 26, i === lines.length - 1 ? PALETTE.text : PALETTE.dim, FONT_SMALL);
      });
    });
    if (state.phase === 'return' && !state.over) {
      text('— THE PASS HAS CHANGED: fog, rockslide, scavengers —', LOG.x + 700, LOG.y + 52, PALETTE.danger, FONT_SMALL);
    }
  }

  function drawTopBar(state) {
    text('WHEN THE MOUNTAIN CALLS', 8, 8, PALETTE.bright, FONT_BIG);
    const region = regionAt(state.player.x, state.player.y);
    text(`Seed ${state.seed}  ·  ${state.quest.title}  ·  Region ${region}/9 ${regionName(region)}  ·  Turn ${state.turns}`, 400, 10, PALETTE.dim, FONT_SMALL);
    if (state.phase === 'return' && !state.over) {
      text('RETURNING — the pass has changed', 1000, 10, PALETTE.danger, FONT_SMALL);
    }
  }

  function drawTitle(state) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const mountain = [
      '              /\\',
      '             /  \\      /\\',
      '            /    \\    /  \\   /\\',
      '           /      \\  /    \\ /  \\',
      '          /   @    \\/      \\    \\',
      '         /          \\      /\\    \\',
      '        /____________\\/____\\/______\\',
    ];
    context.font = FONT_BIG;
    context.fillStyle = PALETTE.wall;
    mountain.forEach((line, i) => {
      context.fillText(line, 380, 130 + i * 20);
    });
    text('WHEN THE MOUNTAIN CALLS', 640, 300, PALETTE.bright, FONT_TITLE, 'center');
    text('an original ASCII roguelike  ·  nine regions  ·  one @  ·  one quest', 640, 356, PALETTE.dim, FONT_SUB, 'center');
    text(`Seed ${state.seed} — ${state.quest.title}`, 640, 396, PALETTE.accent, FONT, 'center');
    for (const line of wrap(state.quest.objective, 60)) {
      text(line, 640, 424, PALETTE.text, FONT, 'center');
    }
    text('Move  HJKL / arrows     Bump a foe to strike     . wait     S guard     Q draught     T throw a stone', 640, 480, PALETTE.text, FONT, 'center');
    text('Talk to the hermit for the true clue. Gear opens the way. Death ends the run.', 640, 508, PALETTE.dim, FONT, 'center');
    text('Press ENTER to climb  ·  N for a new seed', 640, 560, PALETTE.bright, FONT_BIG, 'center');
    text('ASCII only · original game · no external art · no libraries', 640, 660, PALETTE.dim, FONT_SMALL, 'center');
  }

  function drawHelp(state) {
    drawPlay(state);
    context.fillStyle = 'rgba(10,12,18,0.88)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const lines = [
      ['HOW TO CLIMB', PALETTE.bright, FONT_BIG],
      ['', PALETTE.text, FONT],
      ['Move ............ HJKL or arrow keys (bump a foe to strike it)', PALETTE.text, FONT],
      ['Wait ............ . (let the mountain come to you)', PALETTE.text, FONT],
      ['Guard ........... S toggles Guard: you take half damage and deal half', PALETTE.text, FONT],
      ['Draught ......... Q drinks a healing draught (+10 HP)', PALETTE.text, FONT],
      ['Throw stone ..... T lures the nearest foe out of its pack', PALETTE.text, FONT],
      ['Talk / read ..... bump the hermit H or a signpost !', PALETTE.text, FONT],
      ['Restart ......... R restarts this seed · N starts a new seed', PALETTE.text, FONT],
      ['', PALETTE.text, FONT],
      ['TACTICS THAT WIN ORDINARY FIGHTS', PALETTE.accent, FONT_BIG],
      ['Doorways are your friend: only one foe can reach you at a time.', PALETTE.text, FONT],
      ['A goat rears up before it charges — step aside and it rushes past.', PALETTE.text, FONT],
      ['Wolves will not close on wolfsbane fire. Raiders fall back when hurt.', PALETTE.text, FONT],
      ['Finish the quest, then find a NEW way down: the pass will have changed.', PALETTE.text, FONT],
      ['', PALETTE.text, FONT],
      ['Press ? or Esc to return to the climb.', PALETTE.dim, FONT],
    ];
    let y = 150;
    for (const [line, color, font] of lines) {
      text(line, 640, y, color, font, 'center');
      y += 28;
    }
  }

  function drawOver(state) {
    drawPlay(state);
    context.fillStyle = 'rgba(10,12,18,0.92)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const won = state.over.kind === 'won';
    text(won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', 640, 220, won ? PALETTE.ok : PALETTE.danger, FONT_TITLE, 'center');
    const outcome = won
      ? `${state.quest.title} — done. You walked out of the pass alive.`
      : `You died — ${state.over.cause}. The run ends here; the mountain forgets no one.`;
    text(outcome, 640, 300, PALETTE.text, FONT_SUB, 'center');
    const stats = `Turns ${state.turns}  ·  Foes felled ${state.kills}  ·  Regions visited ${state.visited.size}/9  ·  Seed ${state.seed}  ·  ${state.quest.title}`;
    text(stats, 640, 344, PALETTE.dim, FONT, 'center');
    const gearList = Object.keys(GEAR).filter((k) => state.gear[k]).map((k) => GEAR[k].name).join(', ') || 'no gear';
    text(`Gear carried: ${gearList}`, 640, 376, PALETTE.dim, FONT, 'center');
    text(won ? 'Press R to climb again, N for a new mountain.' : 'Press R to try this seed again, N for a new mountain.', 640, 440, PALETTE.bright, FONT_BIG, 'center');
    text('ASCII only · original · no external art', 640, 660, PALETTE.dim, FONT_SMALL, 'center');
  }

  function drawPlay(state) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    drawTopBar(state);
    drawMap(state);
    drawPanel(state);
    drawLog(state);
  }

  function draw(state, screen) {
    resize();
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_HELP) drawHelp(state);
    else if (screen === SCREEN_OVER) drawOver(state);
    else drawPlay(state);
  }

  return { draw, resize };
}
