-- Rôles du jeu : 'hunter' (celui qui cherche) et 'runner' (celui qui se cache).
-- À coller en entier dans Supabase > SQL Editor > Run. Peut être relancé sans danger.

begin;

-- 1. L'ancien nom 'hidden' devient 'runner'
alter table players drop constraint if exists players_role_check;
update players set role = 'runner' where role = 'hidden';
alter table players add constraint players_role_check
  check (role in ('hunter', 'runner'));

-- 2. Lancer la partie : tire les hunters au hasard, les autres sont runners
create or replace function start_game(p_game_id uuid, p_nb_hunters int default 1)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  nb_joueurs int;
begin
  -- Seul un joueur de la partie peut la lancer
  if not is_in_game(p_game_id) then
    raise exception 'Tu n''es pas dans cette partie';
  end if;

  -- La partie passe de "en attente" à "en cours"
  update games set status = 'playing', started_at = now()
    where id = p_game_id and status = 'waiting';
  if not found then
    raise exception 'Partie déjà lancée';
  end if;

  -- Il faut au moins un hunter et un runner
  select count(*) into nb_joueurs from players where game_id = p_game_id;
  if p_nb_hunters < 1 or p_nb_hunters >= nb_joueurs then
    raise exception 'Il faut au moins un hunter et un runner';
  end if;

  -- Tout le monde devient runner, puis on tire les hunters au hasard
  update players set role = 'runner' where game_id = p_game_id;
  update players set role = 'hunter' where id in (
    select id from players where game_id = p_game_id
    order by random() limit p_nb_hunters
  );
end;
$$;

grant execute on function start_game to authenticated;

-- 3. Bouton « Je suis pris » : réservé aux runners
create or replace function be_caught(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  update players set is_caught = true
    where game_id = p_game_id and user_id = auth.uid() and role = 'runner';
  if not found then raise exception 'Tu n''es pas un runner'; end if;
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
  update players set is_caught = true
    where id = cible.id and role = 'runner' and not is_caught;
  if not found then raise exception 'Ce runner ne peut pas être pris'; end if;
  return cible.pseudo;
end;
$$;

-- 5. Prévient les téléphones en direct quand la partie démarre
do $$
begin
  if not exists (select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'games') then
    alter publication supabase_realtime add table games;
  end if;
end;
$$;

commit;