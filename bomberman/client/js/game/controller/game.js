import { GameView } from "../view/GameView.js";
import { Personnage } from "../model/entities/Personnage.js";
import { connectSocket } from "../../socket.js";
import {
  SPAWN_COULEUR,
  GameMap
} from "../model/map.js";

import { Bomb } from "../model/entities/Bomb.js";
import { chargerAssets } from "../view/assets.js";
import {
  ScoreboardModel,
  SCENARIOS_FICTIFS
} from "./model/ScoreboardModel.js";

const canvas = document.getElementById("game");


// ---------- Dimentions ----------
const LARGEUR = canvas.width;
const HAUTEUR = canvas.height;
canvas.height = (LARGEUR / 100) * 86;

// ---------- Charge la Map ----------
let gameMap = null;
let tileSize = null;
// ---------- Scoreboard (Model) ----------
const scoreboardModel = new ScoreboardModel();

// ---------- Chargement des images ----------
const {
  sprites, apercus, couleurs, bombSprites, map: mapAssets, scoreboard: scoreboardAssets,
} = chargerAssets();

// ---------- rendering game ----------
const gameView = new GameView(canvas);

// ---------- Scoreboard (Controller) ----------
function afficherScoreboard(
  joueurs = scoreboardModel.getScenarioActuel().joueurs,
  sousTitre = null
) {
  gameView.afficherScoreboard({
    classement: scoreboardModel.trierClassement(joueurs),
    sousTitre: sousTitre || scoreboardModel.getScenarioActuel().titre,
    scoreboardAssets,
    scoreboardModel,
  });
}

function masquerScoreboard() {
  gameView.masquerScoreboard();
}

const btnOpen = document.getElementById("btn-open-scoreboard");
const btnClose = document.getElementById("btn-close-scoreboard");
const btnScenario = document.getElementById("btn-switch-scenario");

if (btnOpen) {
  btnOpen.addEventListener("click", () => {
    afficherScoreboard(scoreboardModel.getScenarioActuel().joueurs);
  });
}

if (btnClose) {
  btnClose.addEventListener("click", masquerScoreboard);
}

if (btnScenario) {
  btnScenario.addEventListener("click", () => {
    const scenario = scoreboardModel.changerScenario();
    btnScenario.textContent = `🔄 Changer de scénario fictif (${scoreboardModel.indexScenarioActuel + 1}/${SCENARIOS_FICTIFS.length})`;
    afficherScoreboard(scenario.joueurs);
  });
}

// Affiche le scoreboard fictif au chargement pour visualiser directement le résultat
afficherScoreboard(SCENARIOS_FICTIFS[0].joueurs);

// ---------- Bombes ----------
const COOLDOWN_BOMBE = 2000; // 2 s entre deux dépôts
const MAX_BOMBES = 10;
let bombes = [];

// ---------- État général ----------
let etat = "loading"; // "selection" ou "jeu" ou "loading"
let choix = 0; // index de la couleur survolée

// ---------- web sockets : server connction ----------
const socket = connectSocket();
socket.addEventListener("open", () => {
  socket.send(JSON.stringify({ type: "getGameState" }));
});

socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.type !== "gameStarted" || !message.map) return;

  gameMap = GameMap.fromSnapshot(
    message.map,
    canvas.width / message.map.width,
  );
  tileSize = gameMap.tileSize;
  perso.gameMap = gameMap;
  etat = "selection";
});

// ---------- Le personnage (créé après le choix) ----------
const perso = new Personnage({
  col: 100,
  row: 100,
  vitesse: 3,
  couleur: "bleu",
  gameMap,
  isBombAtPixel,
  getBombes: () => bombes,
  BombClass: Bomb,
  cooldownBombe: COOLDOWN_BOMBE,
});

function demarrerJeu() {
  etat = "jeu";

  perso.setCouleur(couleurs[choix]);
  // coin de spawn correspondant à la couleur choisie
  const spawn = gameMap.getSpawnPosition(perso.couleur ?? 0);

  perso.setSpawn(spawn.x, spawn.y);

  perso.setDirection("bas");
  perso.setFrame(0);
  perso.setCompteur(0);

  perso.setBombesRestantes(MAX_BOMBES);

  bombes = [];
}

// ---------- Clavier ----------
const touches = {};

window.addEventListener("keydown", (e) => {
  if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault();

  if (etat === "selection") {
    if (e.key === "ArrowRight") choix = (choix + 1) % couleurs.length;
    if (e.key === "ArrowLeft")
      choix = (choix - 1 + couleurs.length) % couleurs.length;
    if (e.key === "Enter" || e.key === " ") demarrerJeu();
  } else {
    if (!perso.getVivant()) {
      if (e.key === "Enter") {
        for (const k in touches) touches[k] = false;
        etat = "selection"; // retour au choix du personnage
      }
      return;
    }
    touches[e.key] = true;
    if (e.key === " ") perso.poserBombe();
  }
});

window.addEventListener("keyup", (e) => (touches[e.key] = false));

// ---------- Souris (clic sur une couleur) ----------
const ESPACE = 150; // distance entre deux persos
const DEBUT_X = canvas.width / 2 - (ESPACE * (couleurs.length - 1)) / 2;

canvas.addEventListener("click", (e) => {
  if (etat !== "selection") return;
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  couleurs.forEach((c, i) => {
    const centre = DEBUT_X + i * ESPACE;
    if (Math.abs(mx - centre) < ESPACE / 2) {
      if (choix === i)
        demarrerJeu(); // 2e clic sur la même couleur = valider
      else choix = i;
    }
  });
});

// ---------- Bombes : logique ----------

function appliquerDegats(cases) {
  if (!perso.getVivant()) return;

  const p = perso.caseDuPerso();
  if (cases.some((c) => c.col === p.col && c.row === p.row)) {
    perso.prendreDegat();
    console.log("Touché ! Vies restantes :", perso.getVies());
  }
}

function updateBombes() {
  const now = performance.now();
  for (const b of bombes) {
    if (b.update(now)) appliquerDegats(b.cases);
    // Dès que le joueur est sorti de la case, la bombe devient solide
    if (!b.solide && b.etat !== "explosion" && !persoChevauche(b)) {
      b.solide = true;
    }
  }
  bombes = bombes.filter((b) => !b.estTerminee(now));
}

// Y a-t-il une bombe solide à ce pixel ?
function isBombAtPixel(x, y) {
  if (!gameMap || !tileSize) return false;
  const col = Math.floor(x / tileSize);
  const row = Math.floor(y / tileSize);
  return bombes.some((b) => b.solide && b.col === col && b.row === row);
}

// ---------- HITBOXES ----------

// La hitbox du joueur chevauche-t-elle la case de la bombe ?
function persoChevauche(b) {
  const h = perso.hitbox();
  const bx = b.col * tileSize;
  const by = b.row * tileSize;
  return (
    h.left < bx + tileSize &&
    h.right > bx &&
    h.top < by + tileSize &&
    h.bottom > by
  );
}

// ---------- Boucle principale ----------
function loop() {
  //ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (etat === "selection" && gameMap) {
    gameView.drawSelection({
      couleurs,
      choix,
      apercus,
    });
  } else if (etat === "jeu" && gameMap) {
    perso.update(touches);
    updateBombes();
    gameView.drawJeu({
      perso,
      bombes,
      gameMap,
      mapAssets,
      sprites,
      bombSprites,
    });
  } else {
    gameView.clear();
  }

  requestAnimationFrame(loop);
}
loop();

