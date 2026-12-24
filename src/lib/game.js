import { supabase } from "@/lib/supabase";

// ---------- Avant la partie ----------

// Lit les paramètres de la partie. Renvoie { data, error }.
export async function lireParametres(gameId) {
  return supabase
    .from("games")
    .select(
      "nb_hunters, duration_min, head_start_min, reveal_min, reveal_blur_pct, deathtime_min, zone_lat, zone_lng, zone_radius_m, zone_final_m, zone_mode, out_tolerance_m, caught_mode, victory_mode, extraction_after_min, extract_radius_m",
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

// Quitte la salle d'attente. Renvoie l'erreur, ou null si tout va bien.
export async function quitterSalle(gameId) {
  const { error } = await supabase.rpc("leave_game", { p_game_id: gameId });
  return error;
}

// ---------- Retrouver sa partie ----------

// Vrai une seule fois, juste après l'ouverture de l'app
let premiereFois = true;
export function vientDeDemarrer() {
  const reponse = premiereFois;
  premiereFois = false;
  return reponse;
}

// Cherche ma partie en cours, ou ma salle d'attente de moins de 3 heures.
// horsLigne vaut true si la base n'a pas répondu : il faut réessayer.
export async function partieAReprendre() {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return { partie: null, horsLigne: false };

  const { data, error } = await supabase
    .from("games")
    .select(
      "id, code, status, created_at, started_at, duration_min, head_start_min",
    )
    .in("status", ["waiting", "playing"])
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) return { partie: null, horsLigne: !error.code };

  const maintenant = Date.now();
  const enCours = data.find((g) => {
    if (g.status !== "playing") return false;
    // 10 minutes de marge, pour voir le résultat si on revient juste après la fin
    const minutes = g.head_start_min + g.duration_min + 10;
    return new Date(g.started_at).getTime() + minutes * 60000 > maintenant;
  });
  const enAttente = data.find(
    (g) =>
      g.status === "waiting" &&
      new Date(g.created_at).getTime() + 3 * 3600000 > maintenant,
  );
  return { partie: enCours ?? enAttente ?? null, horsLigne: false };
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
