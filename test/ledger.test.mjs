// The Ledger controller's template check (src/ledger.js indefiniteTracks): template mode pairs the head and every row
// only when each track has one definite size, so it warns on auto, content-sized, and bare fr tracks. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { indefiniteTracks } from '../src/ledger.js';
test('definite tracks pass', () => {
  assert.deepEqual(indefiniteTracks('[open] 40px [name] 220px [tags] 140px [best] 110px [a] 120px [b] minmax(120px, 1fr) [end]'), []);
  assert.deepEqual(indefiniteTracks('2.5rem repeat(6, 108px) minmax(calc(10rem + 4px), 2fr) 10%'), []);
});
test('auto, content-sized, and bare fr tracks are flagged', () => {
  assert.deepEqual(indefiniteTracks('40px [b] 1fr'), ['1fr']);
  assert.deepEqual(indefiniteTracks('auto max-content minmax(auto, 1fr) fit-content(10rem) 40px'), ['auto', 'max-content', 'minmax(auto, 1fr)', 'fit-content(10rem)']);
  assert.deepEqual(indefiniteTracks('repeat(2, 1fr 40px)'), ['1fr']);
  assert.deepEqual(indefiniteTracks('repeat(auto-fill, 100px)'), ['repeat(auto-fill, 100px)']);
});
