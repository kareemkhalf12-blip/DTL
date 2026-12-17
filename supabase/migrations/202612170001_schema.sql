-- gen_random_uuid() is built into Postgres 13+ (Supabase and PGlite both qualify)

create type user_role as enum ('super_admin', 'supervisor', 'member');
create type account_status as enum ('pending', 'active', 'rejected');
create type committee_kind as enum ('committee', 'pharmacy');

create table branches (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  is_main boolean not null default false
);

create table committees (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  code text not null,
  kind committee_kind not null default 'committee',
  unique (branch_id, code)
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role user_role not null default 'member',
  branch_id uuid references branches(id),
  committee_id uuid references committees(id),
  status account_status not null default 'pending',
  created_at timestamptz not null default now()
);

create table board_members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  title text,
  image_url text,
  sort_order int not null default 0,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table activities (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  title text not null,
  description text,
  category text not null,          -- 'قوافل' | 'حملات توعية' | 'إنجازات الأطباء'
  image_url text,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table pharmacies (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  name text not null,
  description text,
  image_url text,
  sort_order int not null default 0,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
