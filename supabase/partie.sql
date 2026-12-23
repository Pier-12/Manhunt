-- Déroulement de la partie : positions, révélation, minuteur, victoire.
-- À coller en entier dans Supabase > SQL Editor > Run. Peut être relancé sans danger.

begin;

-- 1. Réglages et résultat de la partie
alter table games add column if not exists duration_min int not null default 30;
alter table games add column if not exists reveal_min int not null default 2;
alter table games add column if not exists winner text
  check (winner in ('hunter', 'runner'));

-- 2. Dernière position révélée aux hunters (seen = vue)
alter table positions add column if not exists seen_latitude double precision;
alter table positions add column if not exists seen_longitude double precision;
alter table positions add column if not exists seen_at timestamptz;
alter table positions add column if not exists seen_round int not null default 0;

-- 3. Appelée par chaque téléphone toutes les 4 secondes :
--    elle enregistre ma position, puis renvoie ce que j'ai le droit de voir
create or replace function sync_game(
  p_game_id uuid,
  p_lat double precision default null,
  p_lng double precision default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  moi players;
  g games;
  ecoule double precision := 0;  -- secondes depuis le début
  duree int;                     -- durée totale en secondes
  pas int;                       -- secondes entre deux révélations
  gagnant text;
  liste jsonb;
begin
  -- Seul un joueur de la partie peut l'utiliser
  select * into moi from players
    where game_id = p_game_id and user_id = auth.uid();
  if not found then
    raise exception 'Tu n''es pas dans cette partie';
  end if;

  select * into g from games where id = p_game_id for update;
  duree := g.duration_min * 60;
  pas := g.reveal_min * 60;

  if g.status = 'playing' then
    ecoule := extract(epoch from now() - g.started_at);

    -- Fin : tous les runners sont pris, ou le temps est écoulé
    if not exists (select 1 from players
        where game_id = g.id and role = 'runner' and not is_caught) then
      gagnant := 'hunter';
    elsif ecoule >= duree then
      gagnant := 'runner';
    end if;

    if gagnant is not null then
      update games set status = 'finished', winner = gagnant
        where id = g.id returning * into g;

    elsif p_lat is not null and p_lng is not null and not moi.is_caught then
      -- J'enregistre ma position
      insert into positions (player_id, latitude, longitude)
        values (moi.id, p_lat, p_lng)
        on conflict (player_id) do update
        set latitude = p_lat, longitude = p_lng, updated_at = now();
      -- Toutes les 2 minutes, elle devient visible pour les hunters
      update positions
        set seen_latitude = p_lat, seen_longitude = p_lng, seen_at = now(),
            seen_round = floor(ecoule / pas)
        where player_id = moi.id and floor(ecoule / pas) > seen_round;
    end if;
  end if;

  -- Qui je vois : mon équipe en direct, et les runners révélés si je suis hunter
  if g.status = 'playing' and not moi.is_caught then
    select jsonb_agg(jsonb_build_object(
        'id', p.id, 'pseudo', p.pseudo, 'role', p.role,
        'latitude', case when p.role = moi.role then pos.latitude else pos.seen_latitude end,
        'longitude', case when p.role = moi.role then pos.longitude else pos.seen_longitude end
      ) order by p.pseudo) into liste
      from players p join positions pos on pos.player_id = p.id
      where p.game_id = g.id and p.id <> moi.id and not p.is_caught
        and (p.role = moi.role or (moi.role = 'hunter' and pos.seen_at is not null));
  end if;

  return jsonb_build_object(
    'status', g.status,
    'gagnant', g.winner,
    'role', moi.role,
    'tempsRestant', greatest(0, ceil(duree - ecoule)),
    'prochaineRevelation', ceil(pas - (ecoule - floor(ecoule / pas) * pas)),
    'runnersLibres', (select count(*) from players
      where game_id = g.id and role = 'runner' and not is_caught),
    'joueurs', coalesce(liste, '[]'::jsonb)
  );
end;
$$;

grant execute on function sync_game to authenticated;

commit;