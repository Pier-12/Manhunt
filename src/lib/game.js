import { supabase } from "@/lib/supabase";

export async function lancerPartie(gameId, nbHunters = 1) {
  const { error } = await supabase.rpc("start_game", {
    p_game_id: gameId,
    p_nb_hunters: nbHunters,
  });
  return error;
}
