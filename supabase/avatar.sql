-- Avatars des joueurs : emoji, couleur et photo.
-- Copie de ce qui existe déjà dans Supabase. Peut être relancé sans danger.

alter table players add column if not exists avatar text not null default '🦊';
alter table players add column if not exists couleur text not null default '#FF5B14';
alter table players add column if not exists photo text;

create or replace function set_avatar(p_game_id uuid, p_avatar text, p_couleur text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if char_length(p_avatar) > 8 or p_couleur !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'Avatar invalide';
  end if;
  update players set avatar = p_avatar, couleur = p_couleur
    where game_id = p_game_id and user_id = auth.uid();
end; $$;

create or replace function set_photo(p_game_id uuid, p_photo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_photo is not null and
     (p_photo not like 'data:image/jpeg;base64,%' or length(p_photo) > 100000) then
    raise exception 'Photo invalide';
  end if;
  update players set photo = p_photo
    where game_id = p_game_id and user_id = auth.uid();
end; $$;