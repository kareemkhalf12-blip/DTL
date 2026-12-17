import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Supabase stubs so the real migrations run on plain Postgres
const SUPABASE_STUBS = `
  create schema if not exists auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
  create or replace function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create role anon nologin;
  create role authenticated nologin;
  -- real Supabase grants these to the API roles
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

export async function createTestDb() {
  const db = await new PGlite();
  await db.exec(SUPABASE_STUBS);
  const dir = join(root, 'supabase', 'migrations');
  for (const file of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(dir, file), 'utf8'));
  }
  await db.exec(readFileSync(join(root, 'supabase', 'seed.sql'), 'utf8'));
  return db;
}

// Query as a signed-in user (RLS applies: role `authenticated`)
export async function actAs(db, userId) {
  await db.exec('reset role');
  await db.exec('set role authenticated');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId ?? '']);
}

export async function actAsAnon(db) {
  await db.exec('reset role');
  await db.exec('set role anon');
  await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
}

// Create an invite code directly (test fixture).
export async function createCode(db, committeeId, { targetRole = 'supervisor', code = `CODE-${Math.random().toString(36).slice(2, 8)}`, maxUses = 100, expiresAt = null } = {}) {
  const { rows } = await db.query(
    `insert into invite_codes (committee_id, target_role, code, max_uses, expires_at) values ($1,$2,$3,$4,$5) returning code`,
    [committeeId, targetRole, code, maxUses, expiresAt]
  );
  return rows[0].code;
}

// Insert an auth user; the DB trigger should create the profile.
// Supervisors need an invite code - one is provided automatically unless the test passes its own.
export async function signupUser(db, { fullName = 'مستخدم', requestedRole = 'member', branchId, committeeId, phone = '01000000000', code } = {}) {
  await db.exec('reset role');
  if (requestedRole === 'supervisor' && !code && committeeId) {
    code = await createCode(db, committeeId);
  }
  const { rows } = await db.query(
    `insert into auth.users (raw_user_meta_data) values ($1) returning id`,
    [JSON.stringify({ full_name: fullName, phone, requested_role: requestedRole, branch_id: branchId, committee_id: committeeId, invite_code: code })]
  );
  return rows[0].id;
}

export async function branchIds(db) {
  const { rows } = await db.query('select slug, id from branches');
  return Object.fromEntries(rows.map(r => [r.slug, r.id]));
}

export async function committeeId(db, branchId, code) {
  const { rows } = await db.query('select id from committees where branch_id = $1 and code = $2', [branchId, code]);
  return rows[0].id;
}
