create table messages (
  id bigint generated always as identity primary key,
  game_id uuid not null references games(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  channel text not null check (channel in ('global', 'hunter', 'runner')),
  texte text not null check (char_length(texte) between 1 and 300),
  created_at timestamptz not null default now()
);
alter table messages enable row level security;
grant select, insert on messages to authenticated;

create policy "lire mes canaux" on messages for select to authenticated using (
  exists (select 1 from players p
    where p.game_id = messages.game_id and p.user_id = auth.uid()
      and (messages.channel = 'global' or p.role = messages.channel)));

create policy "ecrire dans mes canaux" on messages for insert to authenticated with check (
  exists (select 1 from players p
    where p.id = messages.player_id and p.game_id = messages.game_id and p.user_id = auth.uid()
      and (messages.channel = 'global' or (p.role = messages.channel and not p.is_caught))));

alter publication supabase_realtime add table messages;