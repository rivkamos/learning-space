create table links (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups (id),
  subject_id uuid not null references subjects (id) on delete restrict,
  title text not null,
  url text not null,
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);
create index links_by_subject on links (subject_id);

alter table links enable row level security;
