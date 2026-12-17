import test from 'node:test';
import assert from 'node:assert/strict';
import { latestBoardYear } from '../assets/js/lib/board.js';

test('latest board year picks the max and ignores nulls', () => {
  assert.equal(latestBoardYear([{ year: 2024 }, { year: 2026 }, { year: null }]), 2026);
  assert.equal(latestBoardYear([{ year: null }]), null);
  assert.equal(latestBoardYear([]), null);
});
