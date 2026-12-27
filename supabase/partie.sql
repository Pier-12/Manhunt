-- Déroulement de la partie : paramètres, positions, révélations, zone, extraction, victoire.
-- À lancer après roles.sql. Remplace l'ancien partie.sql.
-- À coller en entier dans Supabase > SQL Editor > Run. Peut être relancé sans danger.

begin;

-- ============ 1. LES COLONNES ============

-- Paramètres de la partie (min = minutes, m = mètres).
-- Une colonne qui existe déjà n'est pas modifiée.
alter table games add column if not exists host_id uuid default auth.uid();
alter table games add column if not exists nb_hunters int not null default 1
  check (nb_hunters >= 1);
alter table games add column if not exists duration_min int not null default 30;
alter table games add column if not exists head_start_min int not null default 5
  check (head_start_min between 0 and 30);
alter table games add column if not exists zone_lat double precision;
alter table games add column if not exists zone_lng double precision;
alter table games add column if not exists zone_radius_m int not null default 500
  check (zone_radius_m between 50 and 5000);
alter table games add column if not exists zone_final_m int not null default 100;
alter table games add column if not exists zone_mode text not null default 'fixed'
  check (zone_mode in ('fixed', 'moving'));
alter table games add column if not exists out_tolerance_m int not null default 50;
alter table games add column if not exists reveal_min int not null default 5;
alter table games alter column reveal_min set default 5;
alter table games add column if not exists reveal_blur_pct int not null default 20;
alter table games add column if not exists deathtime_min int not null default 5
  check (deathtime_min between 0 and 60);
alter table games add column if not exists caught_mode text not null default 'eliminated'
  check (caught_mode in ('join_hunters', 'eliminated'));
alter table games add column if not exists victory_mode text not null default 'time'
  check (victory_mode in ('time', 'extraction'));
alter table games add column if not exists extraction_after_min int not null default 20
  check (extraction_after_min >= 1);
alter table games add column if not exists extract_radius_m int not null default 20;

-- Équipe gagnante
alter table games add column if not exists winner text
  check (winner in ('hunter', 'runner'));

-- Supprime les colonnes en double créées par l'ancienne version de ce fichier
alter table games
  drop column if exists death_time_min,
  drop column if exists win_mode,
  drop column if exists extract_after_min,
  drop column if exists zone_latitude,
  drop column if exists zone_longitude;

-- Résultat de chaque joueur
alter table players add column if not exists extracted_at timestamptz;
alter table players add column if not exists has_won boolean;

-- Dernière position approximative montrée aux hunters (seen = vue)
alter table positions add column if not exists seen_latitude double precision;
alter table positions add column if not exists seen_longitude double precision;
alter table positions add column if not exists seen_radius_m double precision;
alter table positions add column if not exists seen_at timestamptz;
alter table positions add column if not exists seen_round int not null default 0;

-- Ce que personne ne doit lire en avance : trajet de la zone et point d'extraction.
-- Aucun droit pour les joueurs : seules les fonctions ci-dessous y ont accès.
create table if not exists game_secrets (
  game_id uuid primary key references games(id) on delete cascade,
  zone_path jsonb,
  extract_latitude double precision,
  extract_longitude double precision
);
alter table game_secrets enable row level security;
revoke all on game_secrets from anon, authenticated;

-- ============ 2. LES CALCULS ============

-- Distance en mètres entre deux points GPS
create or replace function distance_m(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision
)
returns double precision
language sql
immutable
as $$
  select 2 * 6371000 * asin(sqrt(least(1,
    sin(radians(lat2 - lat1) / 2) ^ 2
    + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2
  )));
$$;

-- Déplace un point de dx mètres vers l'est et dy mètres vers le nord
create or replace function move_point(
  lat double precision, lng double precision,
  dx double precision, dy double precision,
  out latitude double precision, out longitude double precision
)
language sql
immutable
as $$
  select lat + dy / 111195, lng + dx / (111195 * cos(radians(lat)));
$$;

-- Point au hasard dans un cercle
create or replace function random_point(
  lat double precision, lng double precision, rayon double precision,
  out latitude double precision, out longitude double precision
)
language plpgsql
volatile
as $$
declare
  angle double precision := 2 * pi() * random();
  distance double precision := rayon * sqrt(random());
begin
  select m.latitude, m.longitude into latitude, longitude
    from move_point(lat, lng, distance * cos(angle), distance * sin(angle)) m;
end;
$$;

-- Centre du cercle flou : jamais sur le joueur, qui reste toujours dans le cercle
create or replace function blurred_point(
  lat double precision, lng double precision, rayon double precision,
  out latitude double precision, out longitude double precision
)
language plpgsql
volatile
as $$
declare
  angle double precision := 2 * pi() * random();
  distance double precision := rayon * (0.35 + 0.55 * random());
begin
  select m.latitude, m.longitude into latitude, longitude
    from move_point(lat, lng, distance * cos(angle), distance * sin(angle)) m;
end;
$$;

-- Trajet du centre en 6 étapes. À chaque étape, le centre avance moins que la
-- zone ne rétrécit : la nouvelle zone reste donc toujours dans la précédente.
create or replace function random_zone_path(rayon int, rayon_final int)
returns jsonb
language plpgsql
volatile
as $$
declare
  pas double precision := (rayon - rayon_final) / 6.0;
  angle double precision := 2 * pi() * random();
  distance double precision;
  x double precision := 0;
  y double precision := 0;
  trajet jsonb := '[[0, 0]]';
begin
  for i in 1..6 loop
    angle := angle + (random() - 0.5) * pi();  -- tourne de 90° au maximum
    distance := pas * (0.5 + 0.45 * random());
    x := x + distance * cos(angle);
    y := y + distance * sin(angle);
    trajet := trajet || jsonb_build_array(jsonb_build_array(x, y));
  end loop;
  return trajet;
end;
$$;

-- La zone à la seconde t : son centre et son rayon
create or replace function zone_at(
  g games, trajet jsonb, t double precision,
  out latitude double precision, out longitude double precision,
  out rayon double precision
)
language plpgsql
immutable
as $$
declare
  part double precision := least(1, greatest(0, t / (g.duration_min * 60)));
  etape int;
  reste double precision;
  dx double precision := 0;
  dy double precision := 0;
begin
  rayon := g.zone_radius_m - (g.zone_radius_m - g.zone_final_m) * part;
  if trajet is not null then
    etape := least(5, floor(part * 6));
    reste := part * 6 - etape;
    dx := (trajet->etape->>0)::float8 * (1 - reste)
        + (trajet->(etape + 1)->>0)::float8 * reste;
    dy := (trajet->etape->>1)::float8 * (1 - reste)
        + (trajet->(etape + 1)->>1)::float8 * reste;
  end if;
  select m.latitude, m.longitude into latitude, longitude
    from move_point(g.zone_lat, g.zone_lng, dx, dy) m;
end;
$$;

-- ============ 3. LES PARAMÈTRES ============

-- Enregistre les paramètres : seulement le créateur, et avant le lancement
create or replace function set_settings(p_game_id uuid, p_settings jsonb)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  g games;
begin
  select * into g from games
    where id = p_game_id and host_id = auth.uid() and status = 'waiting'
    for update;
  if not found then
    raise exception 'Seul le créateur peut régler la partie, avant son lancement';
  end if;

  -- Remplace les valeurs reçues, garde les autres
  g := jsonb_populate_record(g, p_settings);

  if g.nb_hunters < 1 then
    raise exception 'Il faut au moins 1 hunter'; end if;
  if g.duration_min not between 1 and 600 then
    raise exception 'La durée doit être entre 1 et 600 minutes'; end if;
  if g.head_start_min not between 0 and 30 then
    raise exception 'L''avance doit être entre 0 et 30 minutes'; end if;
  if g.reveal_min < 1 then
    raise exception 'L''intervalle des révélations doit être d''au moins 1 minute'; end if;
  if g.reveal_blur_pct not between 0 and 100 then
    raise exception 'Le flou doit être entre 0 et 100 %%'; end if;
  if g.deathtime_min not between 0 and least(60, g.duration_min) then
    raise exception 'Le DeathTime ne peut pas dépasser la durée, ni 60 minutes'; end if;
  if g.zone_radius_m not between 50 and 5000 then
    raise exception 'Le rayon de départ doit être entre 50 et 5000 mètres'; end if;
  if g.zone_final_m not between 10 and g.zone_radius_m then
    raise exception 'Le rayon final doit être entre 10 mètres et le rayon de départ'; end if;
  if (g.zone_lat is null) <> (g.zone_lng is null)
      or g.zone_lat not between -85 and 85 or g.zone_lng not between -180 and 180 then
    raise exception 'Le centre de la zone est invalide'; end if;
  if g.out_tolerance_m < 0 then
    raise exception 'La tolérance ne peut pas être négative'; end if;
  if g.victory_mode = 'extraction' then
    if g.extraction_after_min not between 1 and g.duration_min - 1 then
      raise exception 'L''extraction doit apparaître après 1 minute au moins, et avant la fin'; end if;
    if g.extract_radius_m < 5 then
      raise exception 'Le rayon d''extraction doit être d''au moins 5 mètres'; end if;
  end if;

  update games set
    nb_hunters = g.nb_hunters,
    duration_min = g.duration_min,
    head_start_min = g.head_start_min,
    zone_lat = g.zone_lat,  -- null : le centre sera choisi au lancement
    zone_lng = g.zone_lng,
    zone_radius_m = g.zone_radius_m,
    zone_final_m = g.zone_final_m,
    zone_mode = g.zone_mode,
    out_tolerance_m = g.out_tolerance_m,
    reveal_min = g.reveal_min,
    reveal_blur_pct = g.reveal_blur_pct,
    deathtime_min = g.deathtime_min,
    caught_mode = g.caught_mode,
    victory_mode = g.victory_mode,
    extraction_after_min = g.extraction_after_min,
    extract_radius_m = g.extract_radius_m
    where id = p_game_id;
end;
$$;

-- ============ 4. LE LANCEMENT ============

create or replace function start_game(p_game_id uuid, p_nb_hunters int default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  g games;
  nb_joueurs int;
  nb int;
begin
  if not is_in_game(p_game_id) then
    raise exception 'Tu n''es pas dans cette partie';
  end if;

  update games set status = 'playing', started_at = now()
    where id = p_game_id and status = 'waiting'
    returning * into g;
  if not found then
    raise exception 'Partie déjà lancée';
  end if;

  -- Le nombre de hunters vient des paramètres
  nb := coalesce(p_nb_hunters, g.nb_hunters);
  select count(*) into nb_joueurs from players where game_id = g.id;
  if nb < 1 or nb >= nb_joueurs then
    raise exception 'Il faut au moins un hunter et un runner (% joueur(s), % hunter(s) demandé(s))',
      nb_joueurs, nb;
  end if;

  update players set role = 'runner' where game_id = g.id;
  update players set role = 'hunter' where id in (
    select id from players where game_id = g.id
    order by random() limit nb
  );
end;
$$;

-- Quitter la salle d'attente. Si le créateur part, un autre joueur le remplace.
create or replace function leave_game(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  g games;
begin
  select * into g from games where id = p_game_id and status = 'waiting' for update;
  if not found or not is_in_game(p_game_id) then
    return;  -- partie déjà lancée ou déjà quittée : rien à faire
  end if;

  delete from players where game_id = g.id and user_id = auth.uid();
  if not exists (select 1 from players where game_id = g.id) then
    delete from games where id = g.id;
  else
    -- Cette mise à jour prévient aussi les autres téléphones en direct
    update games set host_id = case when g.host_id = auth.uid()
        then (select user_id from players where game_id = g.id limit 1)
        else g.host_id end
      where id = g.id;
  end if;
end;
$$;

-- ============ 5. PENDANT LA PARTIE ============

-- Appelée par chaque téléphone toutes les 4 secondes : elle enregistre ma
-- position, fait avancer la partie, puis renvoie ce que j'ai le droit de voir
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
  s game_secrets;
  z record;                      -- la zone actuelle
  p record;                      -- un point
  t double precision := 0;       -- secondes de jeu, négatif pendant l'avance
  duree int;                     -- durée totale en secondes
  pas int;                       -- secondes entre deux révélations
  flou double precision;
  death_time boolean := false;
  proche double precision;       -- distance du hunter le plus proche
  liste jsonb;
  resultats jsonb;
begin
  if not is_in_game(p_game_id) then
    raise exception 'Tu n''es pas dans cette partie';
  end if;
  select * into g from games where id = p_game_id for update;
  select * into moi from players where game_id = g.id and user_id = auth.uid();
  select * into s from game_secrets where game_id = g.id;

  duree := g.duration_min * 60;
  pas := g.reveal_min * 60;
  -- Pas de zone tant qu'aucune position n'est arrivée
  select null::float8 as latitude, null::float8 as longitude, null::float8 as rayon into z;

  if g.status = 'playing' then
    t := extract(epoch from now() - g.started_at) - g.head_start_min * 60;
    death_time := g.deathtime_min > 0 and t >= duree - g.deathtime_min * 60;

    if t < duree and p_lat is not null and p_lng is not null
        and not moi.is_caught and moi.extracted_at is null then

      -- Si aucun centre n'est choisi, la première position reçue devient le centre
      if g.zone_lat is null or g.zone_lng is null then
        update games set zone_lat = p_lat, zone_lng = p_lng
          where id = g.id returning * into g;
      end if;

      -- J'enregistre ma position
      insert into positions (player_id, latitude, longitude)
        values (moi.id, p_lat, p_lng)
        on conflict (player_id) do update
        set latitude = p_lat, longitude = p_lng, updated_at = now();
    end if;

    if g.zone_lat is not null and g.zone_lng is not null then
      -- Au début, on tire au hasard le trajet de la zone mobile
      if s.game_id is null then
        insert into game_secrets (game_id, zone_path)
          values (g.id, case when g.zone_mode = 'moving'
            then random_zone_path(g.zone_radius_m, g.zone_final_m) end)
          returning * into s;
      end if;
      select * into z from zone_at(g, s.zone_path, t);

      -- Révélation : une position floue, tirée au hasard autour de la vraie
      if t >= pas and t < duree and moi.role = 'runner' and p_lat is not null
          and p_lng is not null and not moi.is_caught and moi.extracted_at is null then
        -- Au moins 60 m, sinon une petite zone donne presque la position exacte.
        -- Avec un flou de 0 %, la position reste exacte.
        flou := case when g.reveal_blur_pct = 0 then 0 else least(z.rayon,
          greatest(60, z.rayon * g.reveal_blur_pct / 100.0)) end;
        select * into p from blurred_point(p_lat, p_lng, flou);
        update positions
          set seen_latitude = p.latitude, seen_longitude = p.longitude,
              seen_radius_m = flou, seen_at = now(), seen_round = floor(t / pas)
          where player_id = moi.id and floor(t / pas) > seen_round;
      end if;

      -- Extraction : apparaît au hasard dans la zone restante
      if g.victory_mode = 'extraction' and t >= g.extraction_after_min * 60 then
        if s.extract_latitude is null then
          select * into p from random_point(z.latitude, z.longitude,
            greatest(0, z.rayon - g.extract_radius_m));
          update game_secrets
            set extract_latitude = p.latitude, extract_longitude = p.longitude
            where game_id = g.id returning * into s;
        end if;
        -- Un runner libre qui l'atteint à temps est sauvé
        if t < duree and moi.role = 'runner' and not moi.is_caught
            and moi.extracted_at is null and p_lat is not null and p_lng is not null
            and distance_m(p_lat, p_lng, s.extract_latitude, s.extract_longitude)
              <= g.extract_radius_m then
          update players set extracted_at = now()
            where id = moi.id returning * into moi;
        end if;
      end if;
    end if;

    -- Fin : le temps est écoulé, ou plus aucun runner n'est en jeu
    if t >= duree or not exists (select 1 from players
        where game_id = g.id and role = 'runner'
        and not is_caught and extracted_at is null) then
      update players set has_won = false where game_id = g.id;
      if g.victory_mode = 'extraction' then
        update players set has_won = true
          where game_id = g.id and role = 'runner' and extracted_at is not null;
      elsif g.zone_lat is not null then
        -- Libre et pas trop loin de la zone finale
        update players set has_won = true
          from positions pos
          where players.game_id = g.id and pos.player_id = players.id
            and players.role = 'runner' and not players.is_caught
            and distance_m(pos.latitude, pos.longitude, z.latitude, z.longitude)
              <= z.rayon + g.out_tolerance_m;
      end if;
      -- Les hunters gagnent si aucun runner n'a gagné
      update games set status = 'finished', winner = case when exists (
          select 1 from players where game_id = g.id and has_won)
          then 'runner' else 'hunter' end
        where id = g.id returning * into g;
      if g.winner = 'hunter' then
        update players set has_won = true where game_id = g.id and role = 'hunter';
      end if;
    end if;
  end if;

  if g.status = 'playing' and not moi.is_caught and moi.extracted_at is null then
    -- Mon équipe en direct
    if moi.role = 'runner' or t < 0 then
      select jsonb_agg(jsonb_build_object(
          'id', pl.id, 'pseudo', pl.pseudo, 'role', pl.role,
          'latitude', pos.latitude, 'longitude', pos.longitude, 'precision', 0
        ) order by pl.pseudo) into liste
        from players pl join positions pos on pos.player_id = pl.id
        where pl.game_id = g.id and pl.id <> moi.id and pl.role = moi.role
          and not pl.is_caught and pl.extracted_at is null;
    else
      -- Hunter : mon équipe en direct, et les runners.
      -- Runner hors zone ou DeathTime : position exacte. Sinon, la dernière révélée.
      select jsonb_agg(jsonb_build_object(
          'id', v.id, 'pseudo', v.pseudo, 'role', v.role,
          'latitude', case when v.exact then v.latitude else v.seen_latitude end,
          'longitude', case when v.exact then v.longitude else v.seen_longitude end,
          'precision', case when v.exact then 0 else round(v.seen_radius_m) end
        ) order by v.pseudo) into liste
        from (
          select pl.id, pl.pseudo, pl.role, pos.latitude, pos.longitude,
            pos.seen_latitude, pos.seen_longitude, pos.seen_radius_m, pos.seen_at,
            pl.role = 'hunter' or death_time or distance_m(
              pos.latitude, pos.longitude, z.latitude, z.longitude) > z.rayon as exact
          from players pl join positions pos on pos.player_id = pl.id
          where pl.game_id = g.id and pl.id <> moi.id
            and not pl.is_caught and pl.extracted_at is null
        ) v
        where v.exact or v.seen_at is not null;
    end if;

    -- Vibration : distance du hunter le plus proche, si sa position est récente
    if moi.role = 'runner' and t >= 0 and p_lat is not null and p_lng is not null then
      select min(distance_m(p_lat, p_lng, pos.latitude, pos.longitude)) into proche
        from players pl join positions pos on pos.player_id = pl.id
        where pl.game_id = g.id and pl.role = 'hunter'
          and pos.updated_at > now() - interval '30 seconds';
    end if;
  end if;

  if g.status = 'finished' then
    select jsonb_agg(jsonb_build_object(
        'id', id, 'pseudo', pseudo, 'role', role, 'gagne', coalesce(has_won, false),
        'attrape', is_caught, 'extrait', extracted_at is not null
      ) order by has_won desc nulls last, pseudo) into resultats
      from players where game_id = g.id;
  end if;

  return jsonb_build_object(
    'status', g.status,
    'gagnant', g.winner,
    'role', moi.role,
    'attrape', moi.is_caught,
    'extrait', moi.extracted_at is not null,
    'avanceRestante', case when g.status = 'playing' then ceil(greatest(0, -t)) else 0 end,
    'tempsRestant', ceil(greatest(0, duree - greatest(0, t))),
    'prochaineRevelation', case when g.status = 'playing' and not death_time
      then ceil(case when t < 0 then pas - t else pas - (t - floor(t / pas) * pas) end) end,
    'deathTime', death_time and g.status = 'playing',
    'runnersLibres', (select count(*) from players where game_id = g.id
      and role = 'runner' and not is_caught and extracted_at is null),
    'proximite', case when proche <= 25 then 3 when proche <= 50 then 2
      when proche <= 100 then 1 else 0 end,
    'zone', case when g.status = 'playing' and g.zone_lat is not null
      then jsonb_build_object('latitude', z.latitude, 'longitude', z.longitude,
        'rayon', round(z.rayon)) end,
    'extractionDans', case when g.status = 'playing' and g.victory_mode = 'extraction'
      then ceil(greatest(0, g.extraction_after_min * 60 - t)) end,
    'extraction', case when g.status = 'playing' and s.extract_latitude is not null
      then jsonb_build_object('latitude', s.extract_latitude,
        'longitude', s.extract_longitude, 'rayon', g.extract_radius_m) end,
    'joueurs', coalesce(liste, '[]'::jsonb),
    'resultats', coalesce(resultats, '[]'::jsonb)
  );
end;
$$;

grant execute on function set_settings to authenticated;
grant execute on function start_game to authenticated;
grant execute on function leave_game to authenticated;
grant execute on function sync_game to authenticated;

commit;