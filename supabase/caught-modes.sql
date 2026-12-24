alter table players add column if not exists was_caught boolean not null default false;

create or replace function appliquer_capture() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_caught and not old.is_caught then
    new.was_caught := true;
    if (select caught_mode from games where id = new.game_id) = 'join_hunters' then
      new.role := 'hunter';
      new.is_caught := false;
    end if;
  end if;
  return new;
end; $$;

drop trigger if exists players_capture on players;
create trigger players_capture before update on players
  for each row execute function appliquer_capture();