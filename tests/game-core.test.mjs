import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceWithPilot } from '../src/autopilot.js';
import { createGame, renderGameToText } from '../src/game-core.js';

test('pilot builds the rails and finishes the gravity course', () => {
  const game = createGame({ seed: 20260512 });
  let snapshot = game.getState();

  for (let index = 0; index < 320; index += 1) {
    snapshot = advanceWithPilot(game, 100);
    if (snapshot.mode === 'finished') {
      break;
    }
  }

  assert.equal(snapshot.mode, 'finished');
  assert.equal(snapshot.gatesCrossed, 2);
  assert.equal(snapshot.starsCollectedCount, 3);
  assert(snapshot.score >= 1500, `expected score floor, got ${snapshot.score}`);
});

test('starting without the full build wipes out at the first missing rail', () => {
  const game = createGame({ seed: 20260512 });
  game.buildSlot('ridge-bridge');
  game.start();

  for (let index = 0; index < 120; index += 1) {
    game.advance(100);
    if (game.getState().mode === 'gameover') {
      break;
    }
  }

  const snapshot = game.getState();
  assert.equal(snapshot.mode, 'gameover');
  assert.match(snapshot.statusLine, /missing/i);
});

test('pause freezes time and reset clears the build shell', () => {
  const game = createGame({ seed: 20260512 });
  game.buildSlot('ridge-bridge');
  game.buildSlot('canyon-link');
  game.start();
  game.advance(1400);
  const live = game.getState();

  game.togglePause();
  const pausedBefore = game.getState();
  game.advance(2400);
  const pausedAfter = game.getState();
  assert.equal(pausedAfter.elapsedMs, pausedBefore.elapsedMs);
  assert.equal(pausedAfter.progressPercent, pausedBefore.progressPercent);

  game.reset();
  const reset = game.getState();
  assert.equal(reset.mode, 'title');
  assert.equal(reset.placedSlotIds.length, 0);
  assert(reset.bestScore >= live.score);
});

test('render_game_to_text exposes anchor and slot geometry for automation', () => {
  const game = createGame({ seed: 20260512 });
  const payload = JSON.parse(renderGameToText(game.getState()));

  assert.equal(Array.isArray(payload.anchors), true);
  assert.equal(Array.isArray(payload.slots), true);
  assert.equal(typeof payload.world.width, 'number');
  assert.equal(typeof payload.rider.x, 'number');
});
