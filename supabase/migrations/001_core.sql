-- Row level security is on with no policies: the browser's public key can read nothing.
-- All access goes through the Node server.
create table groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

-- group_id is a single column, so a student belongs to one group only.
create table profiles (
  id uuid primary key,
  email text not null unique,
  role text not null check (role in ('system_admin', 'group_admin', 'student')),
  group_id uuid references groups (id),
  joined_at timestamptz,
  check ((role = 'system_admin') = (group_id is null))
);
create unique index one_admin_per_group on profiles (group_id) where role = 'group_admin';

create table subjects (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups (id),
  name text not null,
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);

alter table groups enable row level security;
alter table profiles enable row level security;
alter table subjects enable row level security;
