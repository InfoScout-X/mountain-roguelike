// Boot and the one loop: the game is turn-based, so there is no frame loop —
// a key press is a turn, the world answers, and the renderer paints what is
// there. The game moves between four screens: title, play, help and over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { createWorld, step } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_HELP, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

// A read-only handle for tests and screenshots: the live state and screen.
window.__probe = { state, screen: () => screen };

let screen = SCREEN_TITLE;

function announce() {
  const region = state.quest.title;
  status.textContent = state.over
    ? state.over.kind === 'won'
      ? `You won: ${region}.`
      : `You died: ${state.over.cause}.`
    : `Turn ${state.turns}. HP ${state.player.hp}. ${region}.`;
}

function paint() {
  renderer.draw(state, screen);
  announce();
}

function runShot(name) {
  const scene = stageShot(name, state);
  screen = scene.screen;
  let painted = 0;
  function paintFrame() {
    renderer.draw(state, screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintFrame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintFrame);
}

function runGame() {
  let input = null;
  function rebuildWorld(newSeed) {
    const fresh = createWorld(createRandom(newSeed), newSeed);
    Object.keys(state).forEach((k) => delete state[k]);
    Object.assign(state, fresh);
    screen = SCREEN_TITLE;
    paint();
  }

  input = createInput(canvas, {
    move(direction) {
      if (screen === SCREEN_TITLE) return;
      if (screen === SCREEN_HELP) {
        screen = SCREEN_PLAY;
        paint();
        return;
      }
      if (screen === SCREEN_OVER) return;
      step(state, direction);
      if (state.over) screen = SCREEN_OVER;
      paint();
    },
    action(action) {
      if (screen !== SCREEN_PLAY) return;
      step(state, action);
      if (state.over) screen = SCREEN_OVER;
      paint();
    },
    confirm() {
      if (screen === SCREEN_TITLE) {
        screen = SCREEN_PLAY;
        paint();
      } else if (screen === SCREEN_OVER) {
        rebuildWorld(seed);
      }
    },
    help() {
      if (screen === SCREEN_PLAY) screen = SCREEN_HELP;
      else if (screen === SCREEN_HELP) screen = SCREEN_PLAY;
      paint();
    },
    restart() {
      rebuildWorld(seed);
    },
    newSeed() {
      rebuildWorld(Math.floor(Math.random() * 4294967296));
    },
  });
  paint();
}

if (shot) runShot(shot);
else runGame();
