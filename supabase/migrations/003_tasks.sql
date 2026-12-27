create table tasks (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups (id),
  subject_id uuid not null references subjects (id) on delete restrict,
  title text not null,
  description text not null default '',
  due_date date not null,
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);
create index tasks_by_group_date on tasks (group_id, due_date);
create index tasks_by_subject on tasks (subject_id);

-- A row means "this student marked this task done". Each student has her own marks.
create table task_done (
  task_id uuid not null references tasks (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  primary key (task_id, user_id)
);

alter table tasks enable row level security;
alter table task_done enable row level security;
