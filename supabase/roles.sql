-- Rôles et captures : 'hunter' (celui qui cherche) et 'runner' (celui qui se cache).
-- À coller en entier dans Supabase > SQL Editor > Run. Peut être relancé sans danger.
-- Le lancement de la partie (start_game) est maintenant seulement dans partie.sql.

begin;

-- 1. L'ancien nom 'hidden' devient 'runner'
alter table players drop constraint if exists players_role_check;
update players set role = 'runner' where role = 'hidden';
alter table players add constraint players_role_check
  check (role in ('hunter', 'runner'));

alter table players add column if not exists extracted_at timestamptz;

-- 2. Refuse une capture avant le lancement, pendant l'avance ou après la fin
create or replace function check_capture(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  g games;
begin
  select * into g from games where id = p_game_id;
  if g.status is distinct from 'playing' then
    raise exception 'La partie n''est pas en cours';
  end if;
  if now() < g.started_at + g.head_start_min * interval '1 minute' then
    raise exception 'Les runners ont encore leur avance';
  end if;
end;
$$;

-- 3. Bouton « Je suis pris » : réservé aux runners encore en jeu
create or replace function be_caught(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  perform check_capture(p_game_id);
  update players set is_caught = true
    where game_id = p_game_id and user_id = auth.uid()
      and role = 'runner' and not is_caught and extracted_at is null;
  if not found then
    raise exception 'Tu n''es pas un runner en jeu';
  end if;
end;
$$;

-- 4. Scan du QR code : un hunter attrape un runner de sa partie
create or replace function scan_player(p_code uuid)
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  cible players;
begin
  select p.* into cible from players p
    join catch_codes c on c.player_id = p.id where c.code = p_code;
  if not exists (select 1 from players where game_id = cible.game_id
      and user_id = auth.uid() and role = 'hunter') then
    raise exception 'Scan refusé';
  end if;
  perform check_capture(cible.game_id);
  if cible.extracted_at is not null then
    raise exception 'Trop tard : ce runner est déjà sauvé';
  end if;
  update players set is_caught = true
    where id = cible.id and role = 'runner' and not is_caught and extracted_at is null;
  if not found then raise exception 'Ce runner ne peut pas être pris'; end if;
  return cible.pseudo;
end;
$$;

grant execute on function be_caught to authenticated;
grant execute on function scan_player to authenticated;

commit;