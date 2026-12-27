create table chat_messages (
  id bigint generated always as identity primary key,
  group_id uuid not null references groups (id),
  author_id uuid not null references profiles (id),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index chat_messages_by_group on chat_messages (group_id, id);
alter table chat_messages enable row level security;

-- Realtime Authorization, on Supabase only (plain PostgreSQL has no realtime schema).
-- A group's channel is the private topic 'group:<group id>'. Members may receive on it.
-- There is deliberately no insert policy, so no browser can send on it: only the server does.
do $guard$
begin
  if to_regclass('realtime.messages') is null then
    return;
  end if;

  -- Security definer: profiles has row level security with no policies.
  execute $sql$
    create or replace function public.can_listen_to_group_chat(topic text) returns boolean
    language sql stable security definer set search_path = ''
    as $fn$
      select exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and 'group:' || p.group_id::text = topic
      )
    $fn$
  $sql$;
  execute 'revoke all on function public.can_listen_to_group_chat(text) from public, anon';
  execute 'grant execute on function public.can_listen_to_group_chat(text) to authenticated';

  execute $sql$
    create policy "group members receive their chat" on realtime.messages
    for select to authenticated
    using (
      realtime.messages.extension = 'broadcast'
      and public.can_listen_to_group_chat((select realtime.topic()))
    )
  $sql$;
end
$guard$;
