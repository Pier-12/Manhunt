// Joueurs fictifs pour tester une partie tout seul.
// Utilisation, dans le dossier Manhunt :
//   node --env-file=.env.local outils/joueurs-fictifs.mjs CODE NOMBRE
// Exemple : node --env-file=.env.local outils/joueurs-fictifs.mjs AB12CD 4

import { createClient } from "@supabase/supabase-js";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";

const [code, nombreTexte = "4"] = process.argv.slice(2);
const nombre = Number(nombreTexte);
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const cle = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!code || !Number.isInteger(nombre) || nombre < 1 || nombre > 20) {
  console.log(
    "Il manque le code : node --env-file=.env.local outils/joueurs-fictifs.mjs CODE NOMBRE (1 à 20)",
  );
  process.exit(1);
}
if (!url || !cle) {
  console.log(
    "Adresse ou clé Supabase introuvable : vérifie .env.local et l'option --env-file.",
  );
  process.exit(1);
}

// Les comptes sont réutilisés d'un test à l'autre, car Supabase limite les créations.
// node_modules n'est jamais envoyé sur GitHub.
const DOSSIER = "node_modules/.cache/manhunt";
const FICHIER = `${DOSSIER}/joueurs-fictifs.json`;
let comptes = {};
try {
  comptes = JSON.parse(readFileSync(FICHIER, "utf8"));
} catch {
  // premier lancement : pas encore de fichier
}
function sauver() {
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(FICHIER, JSON.stringify(comptes));
}

const PERIODE = 4; // secondes entre deux envois, comme dans l'app
const METRE = 1 / 111195; // un mètre, en degrés de latitude

const bots = [];
let mode = "normal"; // ou "centre"
let gameId = null;
let etatAffiche = "";

function deplacer(p, dx, dy) {
  return {
    latitude: p.latitude + dy * METRE,
    longitude:
      p.longitude + (dx * METRE) / Math.cos((p.latitude * Math.PI) / 180),
  };
}

// Écart en mètres (est, nord) pour aller de a à b
function ecart(a, b) {
  return {
    dx:
      ((b.longitude - a.longitude) / METRE) *
      Math.cos((a.latitude * Math.PI) / 180),
    dy: (b.latitude - a.latitude) / METRE,
  };
}

async function connecter(nom) {
  const client = createClient(url, cle, {
    auth: { persistSession: false, autoRefreshToken: true },
  });
  client.auth.onAuthStateChange((_, session) => {
    if (!session) return;
    comptes[nom] = {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    };
    sauver();
  });
  if (comptes[nom]) {
    const { data } = await client.auth.setSession(comptes[nom]);
    if (data.session) return client;
  }
  const { error } = await client.auth.signInAnonymously();
  if (error)
    throw new Error(`Connexion de ${nom} impossible : ${error.message}`);
  return client;
}

// Fait marcher un bot jusqu'à son prochain envoi
function avancer(bot, etat) {
  const { zone, role } = etat;
  if (!bot.position) {
    // Départ près du centre, comme de vrais joueurs
    bot.position = deplacer(
      zone,
      Math.random() * 20 - 10,
      Math.random() * 20 - 10,
    );
    return;
  }
  const versCentre = ecart(bot.position, zone);
  const distance = Math.hypot(versCentre.dx, versCentre.dy);
  let pas = (role === "hunter" ? 2.5 : 1.8) * PERIODE;

  if (bot.dehors) {
    // Part tout droit jusqu'à 60 m après le bord
    if (distance > zone.rayon + 60) pas = 0;
    else bot.cap = Math.atan2(-versCentre.dy, -versCentre.dx);
    pas *= 3;
  } else if (role === "hunter" && mode === "centre") {
    bot.cap = Math.atan2(versCentre.dy, versCentre.dx);
    pas = Math.min(pas, distance);
  } else if (distance > zone.rayon * 0.8) {
    bot.cap = Math.atan2(versCentre.dy, versCentre.dx);
  } else {
    bot.cap += (Math.random() - 0.5) * 1.2; // tourne un peu au hasard
  }
  bot.position = deplacer(
    bot.position,
    Math.cos(bot.cap) * pas,
    Math.sin(bot.cap) * pas,
  );
}

async function tour(bot) {
  if (bot.etat?.status === "playing" && bot.etat.zone) avancer(bot, bot.etat);
  const { data, error } = await bot.client.rpc("sync_game", {
    p_game_id: gameId,
    p_lat: bot.position?.latitude ?? null,
    p_lng: bot.position?.longitude ?? null,
  });
  if (error) {
    console.log(`${bot.nom} : ${error.message}`);
    return;
  }
  bot.etat = data;

  if (data.status !== etatAffiche) {
    etatAffiche = data.status;
    if (data.status === "waiting") {
      console.log("En attente : lance la partie depuis ton téléphone.");
    }
    if (data.status === "playing") {
      console.log(
        "Partie lancée ! Les bots bougeront dès que ton téléphone aura envoyé sa position.",
      );
    }
    if (data.status === "finished") {
      console.log(`\nPartie finie : victoire des ${data.gagnant}s`);
      for (const r of data.resultats) {
        console.log(
          `  ${r.gagne ? "GAGNÉ" : "PERDU"}  ${r.pseudo} (${r.role})`,
        );
      }
      process.exit(0);
    }
  }
}

function resume() {
  for (const bot of bots) {
    const e = bot.etat;
    let texte = e?.role ?? "pas encore de rôle";
    if (e?.attrape) texte += ", attrapé";
    if (e?.extrait) texte += ", sauvé";
    if (bot.dehors) texte += ", hors zone";
    if (e?.zone && bot.position) {
      const { dx, dy } = ecart(bot.position, e.zone);
      texte += `, à ${Math.round(Math.hypot(dx, dy))} m du centre (zone : ${e.zone.rayon} m)`;
    }
    console.log(`  ${bot.nom} : ${texte}`);
  }
}

const runnerLibre = () =>
  bots.find(
    (b) =>
      b.etat?.role === "runner" &&
      !b.etat.attrape &&
      !b.etat.extrait &&
      !b.dehors,
  );

async function quitter() {
  // Dans la salle d'attente, les bots quittent la partie. Lancée, ils arrêtent juste d'envoyer.
  if (etatAffiche === "waiting") {
    await Promise.all(
      bots.map((b) => b.client.rpc("leave_game", { p_game_id: gameId })),
    );
  }
  process.exit(0);
}

const AIDE = `
Commandes :
  etat     affiche ce que fait chaque bot
  pris     un bot runner appuie sur « Je suis pris »
  sortir   un bot runner sort de la zone
  rentrer  il revient dans la zone
  centre   les bots hunters foncent au centre de la zone (pour tester la vibration)
  libre    les bots hunters repartent au hasard
  stop     arrête les bots
`;

async function commande(ligne) {
  const mot = ligne.trim().toLowerCase();
  if (mot === "") return;
  if (mot === "etat") return resume();
  if (mot === "stop") return quitter();
  if (mot === "centre" || mot === "libre") {
    mode = mot === "centre" ? "centre" : "normal";
    return console.log(
      mot === "centre"
        ? "Les hunters vont au centre."
        : "Les hunters repartent.",
    );
  }
  if (mot === "rentrer") {
    for (const b of bots) b.dehors = false;
    return console.log("Les bots reviennent dans la zone.");
  }
  if (mot === "sortir" || mot === "pris") {
    const bot = runnerLibre();
    if (!bot) return console.log("Aucun bot runner libre.");
    if (mot === "sortir") {
      bot.dehors = true;
      return console.log(`${bot.nom} sort de la zone.`);
    }
    const { error } = await bot.client.rpc("be_caught", { p_game_id: gameId });
    return console.log(
      error ? `Refusé : ${error.message}` : `${bot.nom} est pris.`,
    );
  }
  console.log(AIDE);
}

try {
  for (let i = 1; i <= nombre; i++) {
    const nom = `Bot ${i}`;
    const client = await connecter(nom);
    const { data, error } = await client.rpc("join_game", {
      p_code: code,
      p_pseudo: nom,
    });
    if (error) throw new Error(error.message);
    gameId = data.id;
    bots.push({
      nom,
      client,
      position: null,
      etat: null,
      dehors: false,
      cap: Math.random() * 2 * Math.PI,
    });
    console.log(`${nom} a rejoint la partie.`);
  }
} catch (e) {
  console.log(`Erreur : ${e.message}`);
  process.exit(1);
}

console.log(AIDE);
bots.forEach((bot, i) => {
  const lancer = () =>
    tour(bot).catch((e) => console.log(`${bot.nom} : ${e.message}`));
  setTimeout(() => {
    lancer();
    setInterval(lancer, PERIODE * 1000);
  }, i * 200);
});
createInterface({ input: process.stdin }).on("line", commande);
process.on("SIGINT", quitter);
