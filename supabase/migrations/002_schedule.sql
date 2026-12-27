-- week_start is the Sunday of the week. day: 0 = motzaei shabbat (the evening before that Sunday), 1 = Sunday ... 6 = Friday.
create table lessons (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups (id),
  subject_id uuid not null references subjects (id) on delete restrict,
  week_start date not null check (extract(dow from week_start) = 0),
  day smallint not null check (day between 0 and 6),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);
create index lessons_week on lessons (group_id, week_start);

alter table lessons enable row level security;
