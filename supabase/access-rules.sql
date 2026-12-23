await supabase.rpc('create_game', { p_pseudo: pseudo });
await supabase.rpc('join_game', { p_code: code, p_pseudo: pseudo });
alter publication supabase_realtime add table players;