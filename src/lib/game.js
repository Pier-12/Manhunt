import { supabase } from "@/lib/supabase";

// Tire les rôles et démarre la partie. Renvoie l'erreur, ou null si tout va bien.
export async function lancerPartie(gameId, nbHunters = 1) {
  const { error } = await supabase.rpc("start_game", {
    p_game_id: gameId,
    p_nb_hunters: nbHunters,
  });
  return error;
}

// Envoie ma position et reçoit l'état de la partie. Abandonne après 8 secondes.
export async function synchroniser(gameId, position) {
  const controleur = new AbortController();
  const limite = setTimeout(() => controleur.abort(), 8000);
  const { data, error } = await supabase
    .rpc("sync_game", {
      p_game_id: gameId,
      p_lat: position?.latitude ?? null,
      p_lng: position?.longitude ?? null,
    })
    .abortSignal(controleur.signal);
  clearTimeout(limite);
  return { data, error };
}

// Cherche une partie en cours à reprendre. Renvoie son id, ou null.
export async function partieAReprendre() {
  const { data } = await supabase
    .from("games")
    .select("id, started_at, duration_min")
    .eq("status", "playing")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const fin = new Date(data.started_at).getTime() + data.duration_min * 60000;
  return fin > Date.now() ? data.id : null;
}

// Transforme 125 secondes en "2:05"
export function formatTemps(secondes) {
  const s = Math.max(0, Math.ceil(secondes));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
