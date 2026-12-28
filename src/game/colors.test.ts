import test from 'node:test';
import assert from 'node:assert/strict';
import { getFilledTileColor } from './colors';
import { createGameState, generatePuzzle } from './puzzle';

test('getFilledTileColor always returns solid cocoa hex', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const state = createGameState(generatePuzzle(6, rng));
  const info = getFilledTileColor(state.cells, 0, 0);
  assert.equal(info.hex, '#5E3E30');
});
