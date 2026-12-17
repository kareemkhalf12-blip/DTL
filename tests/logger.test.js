import test from 'node:test';
import assert from 'node:assert/strict';
import { log } from '../assets/js/lib/logger.js';

test('logger never throws and maps unknown levels', () => {
  const saved = console.log;
  let calls = 0;
  console.log = () => { calls++; };
  try {
    log('nope', 'event', { a: 1 });
    log('info', 'event2');
  } finally {
    console.log = saved;
  }
  assert.equal(calls, 2);
});
