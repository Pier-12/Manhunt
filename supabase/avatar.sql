alter table players add column if not exists photo text;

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