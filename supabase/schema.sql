create table games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null default 'waiting'
    check (status in ('waiting', 'playing', 'finished')),
  started_at timestamptz,
  created_at timestamptz not null default now()
);

create table players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  pseudo text not null,
  role text check (role in ('hunter', 'hidden')),
  is_caught boolean not null default false,
  unique (game_id, user_id)
);

create table positions (
  player_id uuid primary key references players(id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  updated_at timestamptz not null default now()
);

alter table games enable row level security;
alter table players enable row level security;
alter table positions enable row level security;