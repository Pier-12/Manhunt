alter table games
  add column if not exists host_id uuid default auth.uid(),
  add column if not exists nb_hunters int not null default 1 check (nb_hunters >= 1),
  add column if not exists duration_min int not null default 30 check (duration_min between 5 and 180),
  add column if not exists head_start_min int not null default 5 check (head_start_min between 0 and 30),
  add column if not exists zone_lat double precision,
  add column if not exists zone_lng double precision,
  add column if not exists zone_radius_m int not null default 500 check (zone_radius_m between 50 and 5000),
  add column if not exists zone_mode text not null default 'fixed' check (zone_mode in ('fixed', 'moving')),
  add column if not exists reveal_min int not null default 5,
  add column if not exists deathtime_min int not null default 5 check (deathtime_min between 0 and 60),
  add column if not exists caught_mode text not null default 'eliminated' check (caught_mode in ('join_hunters', 'eliminated')),
  add column if not exists victory_mode text not null default 'time' check (victory_mode in ('time', 'extraction')),
  add column if not exists extraction_after_min int not null default 20 check (extraction_after_min >= 1);

alter table games alter column reveal_min set default 5;

create or replace function save_settings(p_game_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (p->>'reveal_min')::int < 1 then
    raise exception 'Intervalle de révélation invalide';
  end if;
  update games g set
    (nb_hunters, duration_min, head_start_min, zone_lat, zone_lng, zone_radius_m,
     zone_mode, reveal_min, deathtime_min, caught_mode, victory_mode, extraction_after_min)
    = (select n.nb_hunters, n.duration_min, n.head_start_min, n.zone_lat, n.zone_lng, n.zone_radius_m,
       n.zone_mode, n.reveal_min, n.deathtime_min, n.caught_mode, n.victory_mode, n.extraction_after_min
       from jsonb_populate_record(g, p) n)
  where g.id = p_game_id and g.host_id = auth.uid() and g.status = 'waiting';
  if not found then
    raise exception 'Seul le créateur peut régler la partie avant son lancement';
  end if;
end; $$;