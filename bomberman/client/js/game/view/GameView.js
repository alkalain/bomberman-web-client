import { BOMB_DUREE_EXPLOSION } from "../model/entities/Bomb.js";

//import classe menu sakina
import {DemoArenaModel} from "../model/menuModel.js"; 

const TAILLE_SELECTION = 96; // taille d'affichage dans l'écran de choix (à adapter)
export class GameView{

    constructor(canvas){
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d")

        if (!this.ctx) {
            throw new Error("Could not get the canvas 2D context");
        }

        this.ctx.imageSmoothingEnabled = false;
        this.horlogeSelection = 0;
    }

    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawSelection({couleurs, choix, apercus}) {
        const {ctx, canvas } = this;

        const ESPACE = 150;
        const DEBUT_X = canvas.width / 2 - (ESPACE * (couleurs.length - 1)) / 2;
        const centreY = 250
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
                    taille,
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
            440,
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
                (now - bomb.debutExplosion) / BOMB_DUREE_EXPLOSION,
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

            const img = bomb.etat === "allumee" 
            ? bombSprites.allumee : bombSprites.normale;

            if (img.complete && img.naturalWidth > 0) {
            this.ctx.drawImage(
                img,
                bomb.col * gameMap.tileSize,
                bomb.row * gameMap.tileSize,
                gameMap.tileSize,
                gameMap.tileSize,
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
            this.canvas.height - 10,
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
            this.canvas.height / 2 + 50,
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
            const spawnColor = gameMap.spawnTile.find(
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
    }

    drawJeu({perso, bombes, gameMap, mapAssets, sprites, bombSprites}) {
        this.clear();
        this.drawMap(gameMap, mapAssets);
        this.drawBombes(bombes, bombSprites, gameMap); // bombes et flammes sous le perso
        this.drawPersonnage(perso, sprites);
        this.drawHUD(perso);
        if (!perso.getVivant()) this.drawMort();
    }
}


// =========================================================================
// VIEW MENU SAKINA : S'occupe uniquement de l'AFFICHAGE dans le HTML (DOM)
// =========================================================================

export class MenuView {
  /**
   * Récupère une seule fois les éléments HTML nécessaires à l'affichage.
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
   * Ajoute ou retire la classe CSS "hidden" sur un écran donné.
   * @param {HTMLElement|null} screenEl - L'élément de l'écran à afficher/masquer
   * @param {boolean} isVisible - `true` pour afficher, `false` pour masquer
   */
  setScreenVisibility(screenEl, isVisible) {
    if (!screenEl) return;
    // `toggle("hidden", !isVisible)` ajoute "hidden" si isVisible est false, et le retire si true
    screenEl.classList.toggle("hidden", !isVisible);
  }

  /**
   * Affiche l'écran des règles et masque le menu principal.
   */
  showRules() {
    this.setScreenVisibility(this.menuScreen, false);
    this.setScreenVisibility(this.rulesScreen, true);
    if (this.rulesScreen) {
        this.rulesScreen.scrollTop = 0;
    }
}
  /**
   * Masque l'écran des règles et réaffiche le menu principal.
   */
  showMenu() {
    this.setScreenVisibility(this.rulesScreen, false);
    this.setScreenVisibility(this.menuScreen, true);
  }

  /**
   * Indique si l'écran des règles est actuellement visible à l'écran.
   * @returns {boolean}
   */
  isRulesVisible() {
    return Boolean(this.rulesScreen && !this.rulesScreen.classList.contains("hidden"));
  }

  /**
   * Affiche un message texte dans la zone de statut de la mini-arène.
   * @param {string} message - Texte à afficher
   */
  updateStatus(message) {
    if (this.demoStatusEl) {
      this.demoStatusEl.textContent = message;
    }
  }

  /**
   * Construit et affiche toutes les cases de la mini-arène dans le DOM
   * en lisant les données contenues dans `model`.
   * @param {DemoArenaModel} model - Instance du modèle contenant l'état courant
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