export const WORLD_WIDTH = 1560;
export const WORLD_HEIGHT = 840;
export const FIXED_STEP_MS = 50;

function createState() {
  return {
    mode: 'title',
    score: 0,
    statusLine: 'Scaffold ready. Implementation lands on the feature branch.',
    recentEvents: ['Scaffold initialized.'],
  };
}

export function renderGameToText(state) {
  return JSON.stringify(state, null, 2);
}

export function createGame() {
  let state = createState();

  return {
    start() {
      state = {
        ...state,
        mode: 'running',
        statusLine: 'Scaffold run started.',
      };
    },
    reset() {
      state = createState();
    },
    togglePause() {
      state = {
        ...state,
        mode: state.mode === 'paused' ? 'running' : 'paused',
      };
    },
    advance() {},
    getState() {
      return structuredClone(state);
    },
  };
}
