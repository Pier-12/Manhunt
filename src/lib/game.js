import { supabase } from "@/lib/supabase";

// ---------- Avant la partie ----------

// Lit les paramètres de la partie. Renvoie { data, error }.
export async function lireParametres(gameId) {
  return supabase
    .from("games")
    .select(
      "nb_hunters, duration_min, head_start_min, reveal_min, reveal_blur_pct, deathtime_min, zone_radius_m, zone_final_m, zone_mode, out_tolerance_m, caught_mode, victory_mode, extraction_after_min, extract_radius_m",
    )
    .eq("id", gameId)
    .single();
}

// Enregistre les paramètres. Renvoie l'erreur, ou null si tout va bien.
export async function enregistrerParametres(gameId, parametres) {
  const { error } = await supabase.rpc("set_settings", {
    p_game_id: gameId,
    p_settings: parametres,
  });
  return error;
}

// Tire les rôles selon les paramètres et démarre la partie.
// Renvoie l'erreur, ou null si tout va bien.
export async function lancerPartie(gameId) {
  const { error } = await supabase.rpc("start_game", { p_game_id: gameId });
  return error;
}

// ---------- Pendant la partie ----------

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
    .select("id, started_at, duration_min, head_start_min")
    .eq("status", "playing")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const minutes = data.head_start_min + data.duration_min;
  const fin = new Date(data.started_at).getTime() + minutes * 60000;
  return fin > Date.now() ? data.id : null;
}

// ---------- Petits calculs ----------

// Transforme 125 secondes en "2:05"
export function formatTemps(secondes) {
  const s = Math.max(0, Math.ceil(secondes));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Distance en mètres entre deux points GPS (formule de haversine)
export function distanceMetres(a, b) {
  const rad = (degres) => (degres * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
