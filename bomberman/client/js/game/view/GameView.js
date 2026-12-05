import { BOMB_DUREE_EXPLOSION } from "../model/entities/Bomb.js";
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
        const tile = gameMap.grid[row][col];
        const x = col * tileSize;
        const y = row * tileSize;
        const key = `${col},${row}`;

        // Every tile gets a floor image first.
        const floor = mapAssets.sols[gameMap.floorVariants[row][col]];
        if (floor?.complete && floor.naturalWidth > 0) {
          ctx.drawImage(floor, x, y, tileSize, tileSize);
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
    }
  }

  drawJeu({ perso, bombes, gameMap, mapAssets, sprites, bombSprites }) {
    this.clear();
    this.drawMap(gameMap, mapAssets);
    this.drawBombes(bombes, bombSprites, gameMap); // bombes et flammes sous le perso
    this.drawPersonnage(perso, sprites);
    this.drawHUD(perso);
    if (!perso.getVivant()) this.drawMort();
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

      const textePv = document.createElement("span");
      textePv.className = "lives-count-text";
      textePv.textContent = enVie ? `${pvActuels} / ${MAX_PV} PV` : "0 PV (Mort)";

      containerPv.appendChild(iconsWrapper);
      containerPv.appendChild(textePv);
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