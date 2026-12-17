import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv, renderConfig } from '../scripts/generate-config.mjs';

test('parseEnv reads values and strips quotes, ignores comments', () => {
  const env = parseEnv('# comment\nSUPABASE_URL=https://x.supabase.co\nSUPABASE_ANON_KEY="abc"\n\nEMPTY=\n');
  assert.equal(env.SUPABASE_URL, 'https://x.supabase.co');
  assert.equal(env.SUPABASE_ANON_KEY, 'abc');
  assert.equal(env.EMPTY, '');
});

test('renderConfig writes the config module', () => {
  const out = renderConfig({ url: 'https://x', key: 'k' });
  assert.match(out, /export const SUPABASE_URL = "https:\/\/x"/);
  assert.match(out, /export const SUPABASE_ANON_KEY = "k"/);
  assert.match(renderConfig({}), /SUPABASE_URL = ""/);
});
