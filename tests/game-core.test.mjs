import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame } from '../src/game-core.js';

test('scaffold exposes a title state', () => {
  const game = createGame();
  assert.equal(game.getState().mode, 'title');
});
