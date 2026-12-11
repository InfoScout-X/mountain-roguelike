// Keyboard only: every key maps to one turn's action, or to a screen change.
// No mouse play is needed — the roguelike runs on keyboard turns — but a
// click on the canvas focuses it so the keys always land.
export const ACTION_MOVE = 'move';

const MOVES = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  k: { dx: 0, dy: -1 },
  j: { dx: 0, dy: 1 },
  h: { dx: -1, dy: 0 },
  l: { dx: 1, dy: 0 },
};

// 's' is Guard, so WASD is out — HJKL and the arrow keys move.

export function createInput(canvas, handlers) {
  function onKey(event) {
    const key = event.key;
    if (MOVES[key]) {
      event.preventDefault();
      handlers.move(MOVES[key]);
      return;
    }
    if (key === '.' || key === ' ') {
      event.preventDefault();
      handlers.action({ type: 'wait' });
    } else if (key === 's' || key === 'S') {
      handlers.action({ type: 'stance' });
    } else if (key === 'q' || key === 'Q') {
      handlers.action({ type: 'quaff' });
    } else if (key === 't' || key === 'T') {
      handlers.action({ type: 'throw' });
    } else if (key === 'Enter') {
      handlers.confirm();
    } else if (key === '?' || key === '/') {
      handlers.help();
    } else if (key === 'Escape') {
      handlers.help();
    } else if (key === 'r' || key === 'R') {
      handlers.restart();
    } else if (key === 'n' || key === 'N') {
      handlers.newSeed();
    }
  }
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('click', () => canvas.focus());
  canvas.setAttribute('tabindex', '0');
  return {
    destroy() {
      window.removeEventListener('keydown', onKey);
    },
  };
}
