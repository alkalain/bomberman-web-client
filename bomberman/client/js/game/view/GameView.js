import { BOMB_DUREE_EXPLOSION } from "../model/entities/Bomb.js";

//import classe menu sakina
import {DemoArenaModel} from "../model/menuModel.js"; 

//import classe lobbyModel sakina 
import { LobbyModel } from "../model/lobbyModel.js";

//import class loadingscreenmodel sakina
import { LoadingScreenModel } from "../model/loadingModel.js";

import { MAX_PV } from "../model/ScoreboardModel.js";

const TAILLE_SELECTION = 96; // taille d'affichage dans l'écran de choix (à adapter)

export class GameView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    if (!this.ctx) {
      throw new Error("Could not get the canvas 2D context");
    }

    this.ctx.imageSmoothingEnabled = false;
    this.horlogeSelection = 0;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawSelection({ couleurs, choix, apercus }) {
    const { ctx, canvas } = this;

    const ESPACE = 150;
    const DEBUT_X = canvas.width / 2 - (ESPACE * (couleurs.length - 1)) / 2;
    const centreY = 250;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.horlogeSelection++;

    ctx.fillStyle = "#222";
    ctx.font = "32px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Choisis ton personnage", canvas.width / 2, 80);

    couleurs.forEach((couleur, index) => {
      const centreX = DEBUT_X + index * ESPACE;
      const selectionne = index === choix;

      // Le perso sélectionné s'anime (alterne 2 images), les autres restent fixes
      const frame = selectionne
        ? Math.floor(this.horlogeSelection / 30) % apercus[couleur].length
        : 0;
      const img = apercus[couleur][frame];

      const taille = selectionne ? TAILLE_SELECTION * 1.3 : TAILLE_SELECTION;

      // Cadre autour du perso sélectionné
      if (selectionne) {
        ctx.strokeStyle = "#222";
        ctx.lineWidth = 4;
        ctx.strokeRect(centreX - 80, centreY - 100, 160, 200);
      }

      if (img.complete && img.naturalWidth > 0) {
        ctx.globalAlpha = selectionne ? 1 : 0.6;
        ctx.drawImage(
          img,
          centreX - taille / 2,
          centreY - taille / 2,
          taille,
          taille
        );
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = "#222";
      ctx.font = selectionne ? "bold 20px sans-serif" : "18px sans-serif";
      ctx.fillText(couleur, centreX, centreY + 130);
    });

    ctx.font = "18px sans-serif";
    ctx.fillStyle = "#555";
    ctx.fillText(
      "← →  pour choisir      Entrée  pour valider",
      canvas.width / 2,
      440
    );
  }

  drawPersonnage(perso, sprites) {
    if (!perso.vivant) return;

    const img = sprites[perso.couleur]?.[perso.direction]?.[perso.frame];
    if (img?.complete && img.naturalWidth > 0) {
      this.ctx.drawImage(img, perso.col, perso.row);
    }
  }

  // Dessin des bombes et flammes
  drawBombes(bombes, bombSprites, gameMap) {
    const now = performance.now();

    for (const bomb of bombes) {
      if (bomb.etat === "explosion") {
        const progression = Math.min(
          1,
          (now - bomb.debutExplosion) / BOMB_DUREE_EXPLOSION
        );

        this.ctx.save();
        this.ctx.globalAlpha = 1 - progression * 0.6;

        for (const c of bomb.cases) {
          const x = c.col * gameMap.tileSize;
          const y = c.row * gameMap.tileSize;

          this.ctx.fillStyle = "orange";
          this.ctx.fillRect(x + 4, y + 4, gameMap.tileSize - 8, gameMap.tileSize - 8);
          this.ctx.fillStyle = "yellow";
          this.ctx.fillRect(x + 14, y + 14, gameMap.tileSize - 28, gameMap.tileSize - 28);
        }

        this.ctx.restore();
        continue;
      }

      const img =
        bomb.etat === "allumee" ? bombSprites.allumee : bombSprites.normale;

      if (img.complete && img.naturalWidth > 0) {
        this.ctx.drawImage(
          img,
          bomb.col * gameMap.tileSize,
          bomb.row * gameMap.tileSize,
          gameMap.tileSize,
          gameMap.tileSize
        );
      }
    }
  }

  // ---------- HUD ----------
  drawHUD(perso) {
    this.ctx.fillStyle = "white";
    this.ctx.font = "18px sans-serif";
    this.ctx.textAlign = "left";
    this.ctx.fillText(
      `Vies : ${perso.getVies()}   Bombes : ${perso.getBombesRestantes()}`,
      10,
      this.canvas.height - 10
    );
  }

  // --------- DEATH ---------
  drawMort() {
    // Voile sombre sur toute la map
    this.ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.ctx.textAlign = "center";
    this.ctx.fillStyle = "#e63946";
    this.ctx.font = "bold 64px sans-serif";
    this.ctx.fillText("TU ES MORT", this.canvas.width / 2, this.canvas.height / 2);

    this.ctx.fillStyle = "white";
    this.ctx.font = "22px sans-serif";
    this.ctx.fillText(
      "Appuie sur Entrée pour rejouer",
      this.canvas.width / 2,
      this.canvas.height / 2 + 50
    );
  }

  // ----------- MAP -----------
  drawMap(gameMap, mapAssets) {
    const { ctx } = this;
    const tileSize = gameMap.tileSize;

        for (let row = 0; row < gameMap.height; row++) {
            for (let col = 0; col < gameMap.width; col++) {
            const tile = gameMap.tiles[row][col];
            const x = col * tileSize;
            const y = row * tileSize;
            const key = `${col},${row}`;

            // Every tile gets a floor image first.
            const floor = mapAssets.sols[gameMap.floorVariants[row][col]];
            if (floor?.complete && floor.naturalWidth > 0) {
                ctx.drawImage(floor, x, y, tileSize, tileSize);
            }

            // Spawn marker, if this coordinate is a spawn tile.
            const spawnColor = gameMap.spawnTiles.find(
                (spawn) => spawn.x === col && spawn.y === row,
                )?.color;
            const spawnImage = spawnColor && mapAssets.spawn[spawnColor];
            if (spawnImage?.complete && spawnImage.naturalWidth > 0) {
                ctx.drawImage(spawnImage, x, y, tileSize, tileSize);
            }

            // Debris remains visible after a breakable block is destroyed.
            const debrisVariant = gameMap.destroyedBlocks.find(
                (block) => block.x === col && block.y === row,
                )?.variant;
            if (tile === 0 && debrisVariant !== undefined) {
                const debris = mapAssets.decombres[debrisVariant];
                if (debris?.complete && debris.naturalWidth > 0) {
                ctx.drawImage(debris, x, y, tileSize, tileSize);
                }
            }

            if (tile === 1) {
                const isBorder =
                col === 0 ||
                row === 0 ||
                col === gameMap.width - 1 ||
                row === gameMap.height - 1;

                ctx.fillStyle = "#6b4226";
                ctx.fillRect(x, y, tileSize, tileSize);

                const wall = isBorder ? mapAssets.bordure : mapAssets.mur;
                if (wall?.complete && wall.naturalWidth > 0) {
                    ctx.drawImage(wall, x, y, tileSize, tileSize);
                }
            } else if (tile === 2) {
                const block = mapAssets.bloc;
                if (block?.complete && block.naturalWidth > 0) {
                    ctx.drawImage(block, x, y, tileSize, tileSize);
                }
            }

            ctx.strokeStyle = "#333";
            ctx.strokeRect(x, y, tileSize, tileSize);
            }
        }

        // Spawn marker, if this coordinate is a spawn tile.
        const spawnColor = gameMap.spawnByTile.get(key);
        const spawnImage = spawnColor && mapAssets.spawn[spawnColor];
        if (spawnImage?.complete && spawnImage.naturalWidth > 0) {
          ctx.drawImage(spawnImage, x, y, tileSize, tileSize);
        }

        // Debris remains visible after a breakable block is destroyed.
        const debrisVariant = gameMap.destroyedBlocks.get(key);
        if (tile === 0 && debrisVariant !== undefined) {
          const debris = mapAssets.decombres[debrisVariant];
          if (debris?.complete && debris.naturalWidth > 0) {
            ctx.drawImage(debris, x, y, tileSize, tileSize);
          }
        }

        if (tile === 1) {
          const isBorder =
            col === 0 ||
            row === 0 ||
            col === gameMap.width - 1 ||
            row === gameMap.height - 1;

          ctx.fillStyle = "#6b4226";
          ctx.fillRect(x, y, tileSize, tileSize);

          const wall = isBorder ? mapAssets.bordure : mapAssets.mur;
          if (wall?.complete && wall.naturalWidth > 0) {
            ctx.drawImage(wall, x, y, tileSize, tileSize);
          }
        } else if (tile === 2) {
          const block = mapAssets.bloc;
          if (block?.complete && block.naturalWidth > 0) {
            ctx.drawImage(block, x, y, tileSize, tileSize);
          }
        }

        ctx.strokeStyle = "#333";
        ctx.strokeRect(x, y, tileSize, tileSize);
      }


    drawJeu({perso, bombes, gameMap, mapAssets, sprites, bombSprites}) {
        this.clear();
        this.drawMap(gameMap, mapAssets);
        this.drawBombes(bombes, bombSprites, gameMap); // bombes et flammes sous le perso
        this.drawPersonnage(perso, sprites);
        this.drawHUD(perso);
        if (!perso.getVivant()) this.drawMort();
    }

    // ---------- SERVER DRAW ----------
    drawServerBombs(bombs, bombSprites, gameMap) {
      const { ctx } = this;
      const tileSize = gameMap.tileSize;

      for (const bomb of bombs) {
        if (bomb.etat === "explosion") {
          for (const tile of bomb.cases) {
            const x = tile.col * tileSize;
            const y = tile.row * tileSize;

            ctx.fillStyle = "orange";
            ctx.fillRect(x + 4, y + 4, tileSize - 8, tileSize - 8);

            ctx.fillStyle = "yellow";
            ctx.fillRect(x + 14, y + 14, tileSize - 28, tileSize - 28);
          }
          continue;
        }

        const image =
          bomb.etat === "allumee"
            ? bombSprites.allumee
            : bombSprites.normale;

        if (image?.complete && image.naturalWidth > 0) {
          ctx.drawImage(
            image,
            bomb.col * tileSize,
            bomb.row * tileSize,
            tileSize,
            tileSize,
          );
        }
      }
    }

    // ---------- SERVER sended HUD ----------
    drawServerHUD(player) {
      if (!player) return;

      this.ctx.fillStyle = "white";
      this.ctx.font = "18px sans-serif";
      this.ctx.textAlign = "left";
      this.ctx.fillText(
        `Bombes restantes : ${player.bombsRemaining ?? 0}`,
        10,
        this.canvas.height - 10,
      );
    }

    // ----------- SERVER GAME -----------

    /**
     * Dessine l'état du jeu reçu du serveur sur le canvas.
     * @param {*} param0 
     */
    drawServerGame({
      gameMap,
      mapAssets,
      sprites,
      players,
      bombs = [],
      bombSprites,
      localPlayerId,
      matchResult,
    }) {
      this.clear();
      this.drawMap(gameMap, mapAssets);
      this.drawServerBombs(bombs, bombSprites, gameMap);

      for (const player of players) {
        if (!player.alive) continue;

        const frames = sprites[player.color]?.[player.direction ?? "bas"];
        const frame = Number.isInteger(player.frame) ? player.frame : 0;
        const image = frames?.[frame] ?? frames?.[0];

        if (image?.complete && image.naturalWidth > 0) {
          this.ctx.drawImage(
            image,
            player.x,
            player.y,
            gameMap.tileSize,
            gameMap.tileSize,
          );
        }
      }

  const localPlayer = players.find((player) => player.id === localPlayerId);
  this.drawServerHUD(localPlayer);
  this.drawServerStatus(localPlayer, localPlayerId, matchResult);
}

    /**
     * Dessine le statut du serveur (victoire, défaite, élimination) sur le canvas.
     * @param {*} localPlayer 
     * @param {*} localPlayerId 
     * @param {*} matchResult 
     * @returns 
     */
    drawServerStatus(localPlayer, localPlayerId, matchResult) {
      let text = "";

      if (matchResult) {
        if (matchResult.winnerId === localPlayerId) {
          text = "Vous avez gagne !";
        } else if (matchResult.winnerId) {
          text = `Partie terminee - victoire de ${matchResult.winnerColor}`;
        } else {
          text = "Partie terminee - aucun vainqueur";
        }
      } else if (localPlayer && !localPlayer.alive) {
        text = "Vous etes elimine - vous regardez la partie";
      }

      if (!text) return;

      const { ctx, canvas } = this;

      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
      ctx.fillRect(0, 0, canvas.width, 44);

      ctx.fillStyle = "white";
      ctx.font = "18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(text, canvas.width / 2, 29);
      ctx.restore();
    }
}


// =========================================================================
// VIEW MENU SAKINA : S'occupe uniquement de l'AFFICHAGE dans le HTML (DOM)
// =========================================================================

export class MenuView {
  /**
- Récupère une seule fois les éléments HTML nécessaires à l'affichage.
   */
  constructor() {
    // Écrans principaux et boutons de navigation des règles
    this.menuScreen = document.getElementById("menu-screen");
    this.rulesScreen = document.getElementById("rules-screen");
    this.btnRules = document.getElementById("btn-rules");
    this.btnBackFromRules = document.getElementById("btn-back-from-rules");

    // Zone d'affichage de la grille et texte de statut de la mini-arène
    this.demoGridEl = document.getElementById("bc-demo-grid");
    this.demoStatusEl = document.getElementById("bc-demo-status");

    // Boutons de contrôle de la mini-arène
    this.btnUp = document.getElementById("bc-btn-up");
    this.btnDown = document.getElementById("bc-btn-down");
    this.btnLeft = document.getElementById("bc-btn-left");
    this.btnRight = document.getElementById("bc-btn-right");
    this.btnBomb = document.getElementById("bc-btn-bomb");
    this.btnReset = document.getElementById("bc-btn-reset");
  }

  /**
- Ajoute ou retire la classe CSS "hidden" sur un écran donné.
- @param {HTMLElement|null} screenEl - L'élément de l'écran à afficher/masquer
- @param {boolean} isVisible - `true` pour afficher, `false` pour masquer
   */
  setScreenVisibility(screenEl, isVisible) {
    if (!screenEl) return;
    // `toggle("hidden", !isVisible)` ajoute "hidden" si isVisible est false, et le retire si true
    screenEl.classList.toggle("hidden", !isVisible);
    screenEl.classList.toggle("active", isVisible);
  }

  /**
- Affiche l'écran des règles et masque le menu principal.
   */
  showRules() {
    this.setScreenVisibility(this.menuScreen, false);
    this.setScreenVisibility(this.rulesScreen, true);
    if (this.rulesScreen) {
        this.rulesScreen.scrollTop = 0;
    }
}
  /**
- Masque l'écran des règles et réaffiche le menu principal.
   */
  showMenu() {
    this.setScreenVisibility(this.rulesScreen, false);
    this.setScreenVisibility(this.menuScreen, true);
  }

  /**
- Indique si l'écran des règles est actuellement visible à l'écran.
- @returns {boolean}
   */
  isRulesVisible() {
    return Boolean(this.rulesScreen && !this.rulesScreen.classList.contains("hidden"));
  }

  /**
- Affiche un message texte dans la zone de statut de la mini-arène.
- @param {string} message - Texte à afficher
   */
  updateStatus(message) {
    if (this.demoStatusEl) {
      this.demoStatusEl.textContent = message;
    }
  }

  /**
- Construit et affiche toutes les cases de la mini-arène dans le DOM
- en lisant les données contenues dans `model`.
- @param {DemoArenaModel} model - Instance du modèle contenant l'état courant
   */
  renderArena(model) {
    if (!this.demoGridEl) return;

    // Efface l'ancien contenu de la grille avant de recréer les cases
    this.demoGridEl.innerHTML = "";

    // Parcourt la grille ligne par ligne (y) puis case par case (x)
    for (let y = 0; y < model.rows; y++) {
      for (let x = 0; x < model.cols; x++) {
        // Crée un élément <div> pour représenter une case
        const cell = document.createElement("div");
        cell.className = "bc-cell";

        // Vérifie si une flamme est présente sur la case (x, y)
        const isFlame = model.flames.some((f) => f.x === x && f.y === y);

        // Choisit quoi afficher et quelle classe CSS appliquer selon l'état de la case
        if (model.grid[y][x] === 1) {
          cell.classList.add("rock");
          cell.textContent = "🪨";
        } else if (isFlame) {
          cell.classList.add("flame");
          cell.textContent = "💥";
        } else if (model.frog.x === x && model.frog.y === y) {
          cell.textContent = "🐸";
        } else if (model.bomb && model.bomb.x === x && model.bomb.y === y) {
          cell.textContent = "💣";
        } else if (model.grid[y][x] === 2) {
          cell.classList.add("reed");
          cell.textContent = "🌾";
        } else if (model.grid[y][x] === 3) {
          cell.textContent = "🔥";
        }

        // Ajoute la case créée dans la grille HTML
        this.demoGridEl.appendChild(cell);
      }
    }
  }
}

/**
- VUE (View) : gère uniquement l'affichage, la lecture des champs HTML
- et l'attachement des écouteurs d'événements sur les éléments du DOM.
 */
export class LobbyView {
  constructor() {
    // Conteneurs des différents écrans
    this.createView = document.getElementById("create-view");
    this.joinView = document.getElementById("join-view");
    this.lobbyView = document.getElementById("lobby-view");

    // Champs de saisie des formulaires créer / rejoindre
    this.createNameInput = document.getElementById("create-player-name");
    this.joinNameInput = document.getElementById("join-player-name");
    this.roomCodeInput = document.getElementById("input-room-code");

    // Éléments d'affichage du salon d'attente
    this.displayRoomCode = document.getElementById("display-room-code");
    this.playersListEl = document.getElementById("players-list");
    this.playerCountEl = document.getElementById("player-count");

    // Boutons d'action et image du bouton retour
    this.btnCreateRoom = document.getElementById("btn-create-room");
    this.btnJoinRoom = document.getElementById("btn-join-room");
    this.btnCopyCode = document.getElementById("btn-copy-code");
    this.btnToggleReady = document.getElementById("btn-toggle-ready");
    this.btnStartGame = document.getElementById("btn-start-game");
    this.btnBackMenuImg = document.getElementById("lobby-back-menu"); 
    this.backMenuImgEl = document.getElementById("back-menu-img");
  }

/**
- Affiche l'écran demandé ("create", "join" ou "lobby") en cachant les autres,
- et adapte l'image du bouton retour selon si l'on est dans le lobby ou non.
   */
  switchScreen(screenName) {
    if (!this.createView || !this.joinView || !this.lobbyView) return;

    const menuScreen = document.getElementById("menu-screen");
    const backContainer = document.getElementById("back-menu-container");

    // 1. On retire "active" de tous les écrans du lobby
    this.createView.classList.remove("active");
    this.joinView.classList.remove("active");
    this.lobbyView.classList.remove("active");

    // 2. Si on demande le retour au menu principal
    if (screenName === "menu") {
      menuScreen?.classList.remove("hidden");
      menuScreen?.classList.add("active");
      backContainer?.classList.add("hidden");
      return;
    }

    // 3. Sinon, on cache le menu principal et on affiche le bouton retour
    menuScreen?.classList.add("hidden");
    menuScreen?.classList.remove("active");
    backContainer?.classList.remove("hidden");

    if (screenName === "create") this.createView.classList.add("active");
    if (screenName === "join") this.joinView.classList.add("active");
    if (screenName === "lobby") this.lobbyView.classList.add("active");

    if (this.backMenuImgEl) {
      if (screenName === "lobby") {
        this.backMenuImgEl.src = "img/bouton-retour.webp";
        this.backMenuImgEl.alt = "Retour";
      } else {
        this.backMenuImgEl.src = "./img/retour-menu.webp";
        this.backMenuImgEl.alt = "Retour au menu";
      }
    }
  }

  /**
- Retourne le pseudo saisi dans l'écran "Créer une partie" (sans espaces superflus).
   */
  getCreatePlayerName() {
    return this.createNameInput?.value.trim() || "";
  }

  /**
- Retourne le pseudo saisi dans l'écran "Rejoindre une partie" (sans espaces superflus).
   */
  getJoinPlayerName() {
    return this.joinNameInput?.value.trim() || "";
  }

  /**
- Retourne le code de salle saisi, nettoyé et converti en majuscules.
   */
  getRoomCodeInput() {
    return this.roomCodeInput?.value.trim().toUpperCase() || "";
  }

  /**
- Affiche un message d'alerte à l'utilisateur.
   */
  showAlert(message) {
    alert(message);
  }

  /**
- Met à jour l'icône du bouton copier pour indiquer que le code a bien été copié.
   */
  setCopyFeedback(isCopied) {
    if (!this.btnCopyCode) return;
    this.btnCopyCode.textContent = isCopied ? "✅" : "📋";
  }

  /**
- Met à jour visuellement le salon d'attente : code de salle, compteur,
- liste des joueurs (et emplacements vides), ainsi que les boutons Prêt / Lancer.
   */
  renderLobby(state, canStart) {
    if (!this.displayRoomCode || !this.playerCountEl || !this.playersListEl) return;

    this.displayRoomCode.textContent = state.roomCode;
    this.playerCountEl.textContent = `${state.players.length} / ${state.maxPlayers}`;
    this.playersListEl.innerHTML = "";

    // Rendu de chaque joueur connecté
    state.players.forEach((player) => {
      const li = document.createElement("li");
      li.className = "player-item";
      li.innerHTML = `
        <div class="player-info">
          <span class="avatar" style="background-color: ${player.color};"></span>
          <span>${player.name} ${player.id === state.currentPlayerId ? "(Toi)" : ""}</span>
          ${player.isHost ? '<span class="host-tag">HÔTE</span>' : ""}
        </div>
        <span class="status-badge ${player.isReady ? "status-ready" : "status-waiting"}">
          ${player.isReady ? "Prêt" : "En attente..."}
        </span>
      `;
      this.playersListEl.appendChild(li);
    });

    // Complète avec des lignes "En attente d'un joueur..." jusqu'à maxPlayers
    const emptySlots = state.maxPlayers - state.players.length;
    for (let i = 0; i < emptySlots; i++) {
      const li = document.createElement("li");
      li.className = "player-item empty";
      li.textContent = "En attente d'un joueur...";
      this.playersListEl.appendChild(li);
    }

    // Mise à jour des boutons selon le statut du joueur local et son rôle d'hôte
    const me = state.players.find((p) => p.id === state.currentPlayerId);
    if (me && this.btnToggleReady && this.btnStartGame) {
      const readyImg = document.getElementById("btn-toggle-ready-img");
      if (readyImg) {
        readyImg.src = me.isReady ? "img/bouton-annuler-pret.webp" : "img/bouton-pret.webp";
        readyImg.alt = me.isReady ? "Annuler Prêt" : "Prêt(e)";
      }
      this.btnToggleReady.setAttribute("aria-label", me.isReady ? "Annuler Prêt" : "Prêt(e)");

      this.btnStartGame.style.display = me.isHost ? "inline-flex" : "none";
      this.btnStartGame.disabled = !canStart;
    }
  }

  /**
- Relie les événements DOM (clics sur les boutons) aux fonctions fournies par le Controller.
   */
  bindEvents(handlers) {
    this.btnCreateRoom?.addEventListener("click", handlers.onCreateRoom);
    this.btnJoinRoom?.addEventListener("click", handlers.onJoinRoom);
    this.btnCopyCode?.addEventListener("click", handlers.onCopyCode);
    this.btnToggleReady?.addEventListener("click", handlers.onToggleReady);
    this.btnStartGame?.addEventListener("click", handlers.onStartGame);
    this.btnBackMenuImg?.addEventListener("click", handlers.onBackMenu);
  }

  switchGameScreen() {
    const gameScreen = document.getElementById("game-screen");
    if (!gameScreen) throw new Error("Game screen is missing");

    document.querySelectorAll(".screen").forEach((screen) => {
      screen.classList.remove("active");
      screen.classList.add("hidden");
    });

    gameScreen.classList.remove("hidden");
    gameScreen.classList.add("active");
    document.getElementById("back-menu-container")?.classList.add("hidden");
  }
}




// =========================================================================
// 2. VIEW : S'occupe uniquement de l'AFFICHAGE dans le HTML (DOM)
// =========================================================================

// Classe responsable de la lecture et de la mise à jour des éléments HTML
// associés à l'overlay de chargement et au retour vers l'écran du menu.
export class LoadingScreenView {
  /**
- Récupère et met en cache les références vers les éléments du DOM.
   */
  constructor() {
    // Conteneur principal de l'écran de chargement (overlay)
    this.overlay = document.getElementById("loading-overlay");

    // Élément affichant le titre principal du chargement
    this.titleEl = document.getElementById("loading-title");

    // Élément affichant le message de détail ou d'état technique
    this.detailEl = document.getElementById("loading-detail");

    // Bouton permettant d'annuler / revenir au menu principal
    this.backBtn = document.getElementById("loading-back-menu");

    // Élément représentant l'écran du menu principal
    this.menuScreen = document.getElementById("menu-screen");
  }

  /**
- Affiche l'overlay avec le titre, le détail et l'état du bouton retour/annulation.
- @param {string} title - Texte principal à afficher
- @param {string} detail - Texte secondaire à afficher
- @param {boolean} hasCancel - Indique si une action d'annulation est disponible
   */
  renderShow(title, detail, hasCancel) {
    // Si l'overlay n'existe pas dans la page, on ne fait rien
    if (!this.overlay) return;

    // Met à jour le titre si l'élément correspondant est présent
    if (this.titleEl) {
      this.titleEl.textContent = title;
    }

    // Met à jour le détail et masque l'élément s'il est vide
    if (this.detailEl) {
      this.detailEl.textContent = detail;
      this.detailEl.style.display = detail ? "block" : "none";
    }

    // Affiche ou masque le bouton retour selon la présence d'une fonction d'annulation
    if (this.backBtn) {
      this.backBtn.classList.toggle("is-hidden", !hasCancel);
    }

    // Rend l'overlay visible en retirant la classe utilitaire `is-hidden`
    this.overlay.classList.remove("is-hidden");
  }

  /**
- Masque l'overlay de chargement.
   */
  renderHide() {
    // Sécurité si `#loading-overlay` est absent du DOM
    if (!this.overlay) return;

    // Cache l'overlay en ajoutant la classe `is-hidden`
    this.overlay.classList.add("is-hidden");
  }

  /**
- Masque tous les écrans `.screen` et affiche `#menu-screen`.
   */
showMenuScreen() {
    if (!this.menuScreen) return;

    document.querySelectorAll(".screen").forEach((el) => {
      el.classList.remove("active");
    });

    this.menuScreen.classList.remove("hidden");
    this.menuScreen.classList.add("active");
  }
    // ---------- SCOREBOARD ----------
    creerIconeVie(couleur, scoreboardAssets, estPerdue = false) {
    const conf = scoreboardAssets[couleur] || scoreboardAssets.bleu;

    const slot = document.createElement("span");
    slot.className = "life-icon-slot" + (estPerdue ? " lost" : "");
    slot.title = estPerdue ? "Point de vie perdu" : `Point de vie (${conf.label})`;

    const img = conf.iconeVie.cloneNode();
    img.className = "life-icon";
    img.alt = `Vie ${conf.label}`;

    slot.appendChild(img);
    return slot;
  }

  afficherScoreboard({ classement, sousTitre, scoreboardAssets, scoreboardModel }) {
    const tbody = document.getElementById("scoreboard-body");
    const overlay = document.getElementById("scoreboard-overlay");
    const subtitleEl = document.getElementById("scoreboard-subtitle");

    if (!tbody || !overlay) return;

    if (subtitleEl) {
      subtitleEl.textContent = sousTitre;
    }


    tbody.innerHTML = "";

    classement.forEach((joueur, index) => {
      const rang = index + 1;
      const enVie = joueur.pvRestants > 0;
      const conf = scoreboardAssets[joueur.couleur] || scoreboardAssets.bleu;

      const tr = document.createElement("tr");
      tr.className = `row-rank-${rang} ${enVie ? "row-alive" : "row-dead"}`;

      // 1. Cellule Rang
      const tdRang = document.createElement("td");
      tdRang.className = "col-rang";
      const badgeRang = document.createElement("span");
      badgeRang.className = `rank-badge rank-${rang}`;
      badgeRang.textContent = scoreboardModel.formaterRang(rang);
      tdRang.appendChild(badgeRang);

      // 2. Cellule Joueur (avatar + nom + couleur)
      const tdJoueur = document.createElement("td");
      tdJoueur.innerHTML = `
        <div class="player-cell">
          <div class="player-avatar-box border-${joueur.couleur}">
            <img class="player-avatar" src="${conf.avatar}" alt="Avatar ${joueur.nom}" />
          </div>
          <div class="player-info">
            <span class="player-name">${joueur.nom}</span>
            <span class="player-color-tag color-${joueur.couleur}">
              <span class="color-dot"></span>
              Personnage ${conf.label}
            </span>
          </div>
        </div>
      `;

      // 3. Cellule Statut / Ordre de mort
      const tdStatut = document.createElement("td");
      if (enVie) {
        const estVainqueur = rang === 1;
        tdStatut.innerHTML = `
          <span class="status-badge ${estVainqueur ? "status-alive-winner" : "status-alive"}">
            ${estVainqueur ? "👑 En vie (Vainqueur)" : "✅ En vie (Survivant)"}
          </span>
        `;
      } else {
        const texteOrdre = scoreboardModel.formaterOrdreMort(joueur.ordreMort);
        const texteTemps = joueur.tempsMort
          ? `<span class="death-time">Éliminé à ${joueur.tempsMort}</span>`
          : "";
        tdStatut.innerHTML = `
          <span class="status-badge status-dead">${texteOrdre}</span>
          ${texteTemps}
        `;
      }

      // 4. Cellule Points de vie restants
      const tdPv = document.createElement("td");
      const containerPv = document.createElement("div");
      containerPv.className = "lives-container";

      const iconsWrapper = document.createElement("div");
      iconsWrapper.className = "lives-icons";

      const pvActuels = Math.max(0, Math.min(MAX_PV, joueur.pvRestants));

      for (let i = 0; i < MAX_PV; i++) {
        const estPerdue = i >= pvActuels;
        iconsWrapper.appendChild(
          this.creerIconeVie(joueur.couleur, scoreboardAssets, estPerdue)
        );
      }

      containerPv.appendChild(iconsWrapper);
      tdPv.appendChild(containerPv);

      tr.appendChild(tdRang);
      tr.appendChild(tdJoueur);
      tr.appendChild(tdStatut);
      tr.appendChild(tdPv);

      tbody.appendChild(tr);
    });

    overlay.classList.remove("hidden");
  }

  masquerScoreboard() {
    const overlay = document.getElementById("scoreboard-overlay");
    if (overlay) overlay.classList.add("hidden");
  }
}