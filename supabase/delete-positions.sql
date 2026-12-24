create or replace function effacer_positions() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from positions
  where player_id in (select id from players where game_id = new.id)
     -- filet de sécurité pour les parties abandonnées
     or updated_at < now() - interval '6 hours';
  return new;
end; $$;

drop trigger if exists games_effacer_positions on games;
create trigger games_effacer_positions
  after update of status on games
  for each row when (new.status = 'finished')
  execute function effacer_positions();

-- nettoie les parties déjà terminées
delete from positions where player_id in (
  select p.id from players p join games g on g.id = p.game_id
  where g.status = 'finished');