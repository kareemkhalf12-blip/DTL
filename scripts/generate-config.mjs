// Reads .env and writes assets/js/config.js (the static site has no build step,
// so this is how environment variables reach the browser code).
// Usage: npm.cmd run config   (copy .env.example to .env first)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function parseEnv(text) {
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

export function renderConfig({ url = '', key = '' }) {
  return `// Generated from .env by scripts/generate-config.mjs - do not edit by hand.
// The anon key is public by design; permissions are enforced by RLS.
export const SUPABASE_URL = ${JSON.stringify(url)};
export const SUPABASE_ANON_KEY = ${JSON.stringify(key)};
`;
}

function main() {
  const envPath = join(root, '.env');
  const outPath = join(root, 'assets', 'js', 'config.js');
  if (!existsSync(envPath)) {
    console.error('لا يوجد ملف .env - انسخ .env.example إلى .env واملأ القيم');
    process.exit(1);
  }
  const env = parseEnv(readFileSync(envPath, 'utf8'));
  writeFileSync(outPath, renderConfig({ url: env.SUPABASE_URL ?? '', key: env.SUPABASE_ANON_KEY ?? '' }));
  console.log(`تم تحديث ${outPath}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
