import assert from 'node:assert/strict';
import { advanceWithPilot } from '../src/autopilot.js';
import { createGame, renderGameToText } from '../src/game-core.js';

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
assert(snapshot.score >= 1500, `expected a meaningful score, got ${snapshot.score}`);

console.log(renderGameToText(snapshot));
console.log('self-check ok');
