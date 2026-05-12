import { FIXED_STEP_MS } from './game-core.js';

const BUILD_ORDER = ['ridge-bridge', 'canyon-link', 'ceiling-ribbon', 'landing-spine'];

export function advanceWithPilot(game, ms = FIXED_STEP_MS) {
  const state = game.getState();

  if (state.mode === 'title') {
    BUILD_ORDER.forEach((slotId) => {
      if (!state.placedSlotIds.includes(slotId)) {
        game.buildSlot(slotId);
      }
    });
    game.start();
  } else if (state.mode === 'gameover' || state.mode === 'finished') {
    return state;
  } else if (state.mode === 'paused') {
    game.togglePause();
  }

  let remaining = Math.max(0, ms);
  while (remaining > 0) {
    const step = Math.min(FIXED_STEP_MS, remaining);
    game.advance(step);
    remaining -= step;
  }

  return game.getState();
}
