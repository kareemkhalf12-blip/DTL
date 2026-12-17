import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml } from '../assets/js/lib/escape.js';

test('escapes html special characters', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(escapeHtml(`"quote" & 'single'`), '&quot;quote&quot; &amp; &#39;single&#39;');
  assert.equal(escapeHtml(null), '');
});
