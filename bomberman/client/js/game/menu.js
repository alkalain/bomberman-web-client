// =========================================================================
// 1. MODEL MENU SAKINA : Représente les DONNÉES et les RÈGLES du jeu (aucun accès au DOM)
// =========================================================================

class DemoArenaModel {
  /**
   * Le constructeur s'exécute automatiquement quand on fait `new DemoArenaModel()`.
   * Il prépare la grille de départ, ses dimensions et appelle `reset()`.
   */
  constructor() {
    // Grille de référence (5 lignes x 7 colonnes).
    // Chaque chiffre représente un type de case :
    // 0 = eau / nénuphar (case libre où l'on peut marcher)
    // 1 = rocher indestructible (bloque le déplacement ET bloque les flammes)
    // 2 = roseau destructible (bloque le déplacement, mais peut être détruit par une bombe)
    // 3 = bonus flamme "Croassement Ardent" (augmente la portée de la bombe)
    this.initialLayout = [
      [0, 0, 2, 0, 2, 0, 0], // Ligne y = 0
      [0, 1, 0, 1, 0, 1, 0], // Ligne y = 1
      [2, 0, 2, 0, 2, 0, 2], // Ligne y = 2
      [0, 1, 0, 1, 0, 1, 0], // Ligne y = 3
      [0, 0, 2, 0, 2, 0, 0]  // Ligne y = 4
    ];

    // Nombre de lignes (hauteur de la grille, index y de 0 à rows - 1)
    this.rows = this.initialLayout.length;

    // Nombre de colonnes (largeur de la grille, index x de 0 à cols - 1)
    this.cols = this.initialLayout[0].length;

    // Initialise toutes les variables d'état de la partie de démo
    this.reset();
  }

  /**
   * Remet la mini-arène à zéro (nouvelle copie de la grille, grenouille au départ,
   * pas de bombe, pas de flammes, portée normale).
   */
  reset() {
    // On crée une copie de chaque ligne (`[...row]`) afin de ne pas modifier `this.initialLayout`.
    // Si on faisait `this.grid = this.initialLayout`, une réinitialisation garderait les roseaux détruits !
    this.grid = this.initialLayout.map((row) => [...row]);

    // Position actuelle de la grenouille : x = colonne (gauche -> droite), y = ligne (haut -> bas)
    this.frog = { x: 0, y: 0 };

    // Contiendra `{ x, y }` quand une bombe est posée, ou `null` s'il n'y en a pas
    this.bomb = null;

    // Tableau des cases actuellement en feu, ex. : [{ x: 0, y: 0 }, { x: 1, y: 0 }]
    this.flames = [];

    // Portée des flammes : 1 = 1 case dans chaque direction autour de la bombe
    this.range = 1;

    // Message d'information à afficher sous/dans la démo
    this.statusMessage = "Déplacez la grenouille et posez une nenuf-bombe près des roseaux 🌾 !";
  }

  /**
   * Vérifie si une case (x, y) se trouve bien à l'intérieur de la grille.
   * @param {number} x - Coordonnée horizontale (colonne)
   * @param {number} y - Coordonnée verticale (ligne)
   * @returns {boolean} `true` si la case existe dans la grille, `false` sinon
   */
  isInside(x, y) {
    return x >= 0 && x < this.cols && y >= 0 && y < this.rows;
  }

  /**
   * Essaie de déplacer la grenouille selon un décalage (dx, dy).
   * @param {number} dx - Déplacement en x (-1 = gauche, +1 = droite, 0 = pas de mouvement horizontal)
   * @param {number} dy - Déplacement en y (-1 = haut, +1 = bas, 0 = pas de mouvement vertical)
   * @returns {boolean} `true` si la grenouille a pu bouger, `false` si le mouvement est bloqué
   */
  moveFrog(dx, dy) {
    // Calcule les coordonnées de la case visée
    const nx = this.frog.x + dx;
    const ny = this.frog.y + dy;

    // 1. Refuse le mouvement si on sort des bords de la grille
    if (!this.isInside(nx, ny)) return false;

    // 2. Refuse le mouvement si la case cible est un rocher (1) ou un roseau (2)
    if (this.grid[ny][nx] === 1 || this.grid[ny][nx] === 2) return false;

    // 3. Refuse le mouvement si une bombe est déjà posée sur cette case
    if (this.bomb && this.bomb.x === nx && this.bomb.y === ny) return false;

    // Si tous les tests sont passés, on valide la nouvelle position de la grenouille
    this.frog.x = nx;
    this.frog.y = ny;

    // 4. Vérifie si la grenouille vient d'arriver sur un bonus flamme (valeur 3)
    if (this.grid[ny][nx] === 3) {
      this.grid[ny][nx] = 0; // Le bonus est ramassé : la case redevient libre (0)
      this.range = 2;       // La portée passe de 1 à 2 cases
      this.statusMessage = "🔥 Bonus Croassement Ardent ramassé ! Portée des bombes passée à 2 cases.";
    }

    return true;
  }

  /**
   * Pose une bombe à la position actuelle de la grenouille.
   * @returns {boolean} `true` si la bombe a été posée, `false` si une bombe est déjà active
   */
  placeBomb() {
    // Une seule bombe à la fois dans cette démo
    if (this.bomb) return false;

    // Enregistre la position de la bombe (on copie x et y pour ne pas lier l'objet à `this.frog`)
    this.bomb = { x: this.frog.x, y: this.frog.y };

    // Prépare le message d'attente pendant que le minuteur tourne
    this.statusMessage = "⏳ Tic-tac... Éloignez-vous de la bombe avant la détonation !";

    return true;
  }

  /**
   * Fait exploser la bombe active en croix (4 directions) selon `this.range`.
   * Met à jour la grille, les flammes et le message de statut.
   * @returns {boolean} `true` si la grenouille a été touchée par l'explosion, `false` sinon
   */
  explodeBomb() {
    // Sécurité : s'il n'y a plus de bombe active, on arrête immédiatement
    if (!this.bomb) return false;

    // Récupère les coordonnées de la bombe puis la retire (`this.bomb = null`) car elle explose
    const { x: bx, y: by } = this.bomb;
    this.bomb = null;

    // La case où était la bombe est toujours enflammée au centre de l'explosion
    this.flames = [{ x: bx, y: by }];

    // Les 4 directions cardinales : droite, gauche, bas, haut
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    // Pour chacune des 4 directions...
    dirs.forEach(([dx, dy]) => {
      // ...on avance case par case de 1 jusqu'à `this.range`
      for (let step = 1; step <= this.range; step++) {
        const tx = bx + dx * step;
        const ty = by + dy * step;

        // Si on sort de la grille, on arrête cette branche (mais on continue les autres directions)
        if (!this.isInside(tx, ty)) break;

        // Si c'est un rocher (1), la flamme est bloquée et ne va pas plus loin dans cette direction
        if (this.grid[ty][tx] === 1) break;

        // Ajoute la case touchée dans la liste des flammes
        this.flames.push({ x: tx, y: ty });

        // Si c'est un roseau destructible (2) :
        if (this.grid[ty][tx] === 2) {
          // 60 % de chance de laisser un bonus flamme (3), 40 % de laisser une case libre (0)
          this.grid[ty][tx] = Math.random() < 0.6 ? 3 : 0;

          // Le roseau absorbe l'explosion : la flamme ne traverse pas un roseau déjà touché
          break;
        }
      }
    });

    // Vérifie si la position actuelle de la grenouille correspond à l'une des cases en feu
    const hitFrog = this.flames.some((f) => f.x === this.frog.x && f.y === this.frog.y);

    // Met à jour le message selon que la grenouille a été touchée ou non
    this.statusMessage = hitFrog
      ? "😵 Oups ! Votre grenouille a été touchée par le souffle. Reculez la prochaine fois !"
      : "💥 Boum ! Roseau détruit. Ramassez le bonus 🔥 s'il est apparu !";

    return hitFrog;
  }

  /**
   * Vide la liste des flammes une fois l'animation d'explosion terminée.
   */
  clearFlames() {
    this.flames = [];
  }
}


// =========================================================================
// 2. VIEW MENU SAKINA : S'occupe uniquement de l'AFFICHAGE dans le HTML (DOM)
// =========================================================================

class MenuView {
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


// =========================================================================
// 3. CONTROLLER MENU SAKINA : Fait le lien entre les ACTIONS utilisateur, le MODEL et la VIEW
// =========================================================================

class MenuController {
  /**
   * Reçoit les instances du Model et de la View (injection de dépendances)
   * et initialise les identifiants de minuteurs (`setTimeout`).
   * @param {DemoArenaModel} model
   * @param {MenuView} view
   */
  constructor(model, view) {
    this.model = model;
    this.view = view;
    this.bombTimeoutId = null;  // Garde l'ID du timer avant l'explosion de la bombe
    this.flameTimeoutId = null; // Garde l'ID du timer avant la disparition des flammes
  }

  /**
   * Point de départ du contrôleur : branche les événements et affiche l'état initial.
   */
  init() {
    this.bindNavigationEvents();
    this.bindDemoEvents();
    this.resetDemo();
  }

  /**
   * Annule les minuteurs en cours s'ils existent (évite des explosions fantômes
   * après un clic sur "Réinitialiser").
   */
  clearTimers() {
    if (this.bombTimeoutId) {
      clearTimeout(this.bombTimeoutId);
      this.bombTimeoutId = null;
    }
    if (this.flameTimeoutId) {
      clearTimeout(this.flameTimeoutId);
      this.flameTimeoutId = null;
    }
  }

  /**
   * Réinitialise la démo dans le modèle puis redessine la vue.
   */
  resetDemo() {
    this.clearTimers();
    this.model.reset();
    this.view.updateStatus(this.model.statusMessage);
    this.view.renderArena(this.model);
  }

  /**
   * Gère une demande de déplacement de la grenouille.
   * @param {number} dx - Déplacement horizontal (-1, 0 ou +1)
   * @param {number} dy - Déplacement vertical (-1, 0 ou +1)
   */
  handleMove(dx, dy) {
    // Demande au Model de déplacer la grenouille
    const moved = this.model.moveFrog(dx, dy);

    // Si le déplacement était impossible (mur, bord, bombe), inutile de redessiner
    if (!moved) return;

    // Met à jour le message (ex. si un bonus a été ramassé) et redessine la grille
    this.view.updateStatus(this.model.statusMessage);
    this.view.renderArena(this.model);
  }

  /**
   * Gère la pose d'une bombe, lance le compte à rebours d'explosion,
   * puis programme la disparition des flammes.
   */
  handlePlaceBomb() {
    // Demande au Model de poser la bombe
    const placed = this.model.placeBomb();
    if (!placed) return;

    // Affiche la bombe et le message "Tic-tac..."
    this.view.updateStatus(this.model.statusMessage);
    this.view.renderArena(this.model);

    // Planifie l'explosion dans 2000ms = 2 secondes
    this.bombTimeoutId = setTimeout(() => {
      // Déclenche le calcul de l'explosion dans le Model
      const hitFrog = this.model.explodeBomb();
      if (this.model.flames.length === 0) return;

      // Affiche les flammes et le résultat de l'explosion
      this.view.updateStatus(this.model.statusMessage);
      this.view.renderArena(this.model);

      // Planifie l'extinction des flammes dans 650 ms
      this.flameTimeoutId = setTimeout(() => {
        this.model.clearFlames();
        this.view.renderArena(this.model);
      }, 650);
    }, 2000);
  }

  /**
   * Attache les écouteurs de clic pour passer du menu aux règles et inversement
   */
  bindNavigationEvents() {
    if (this.view.btnRules) {
      this.view.btnRules.addEventListener("click", () => this.view.showRules());
    }
    if (this.view.btnBackFromRules) {
      this.view.btnBackFromRules.addEventListener("click", () => this.view.showMenu());
    }
  }

  /**
   * Attache les écouteurs de clic (boutons de la démo) et les touches du clavier
   */
  bindDemoEvents() {
    const { btnUp, btnDown, btnLeft, btnRight, btnBomb, btnReset } = this.view;

    // Boutons directionnels, bombe et réinitialisation
    if (btnUp) btnUp.addEventListener("click", () => this.handleMove(0, -1));
    if (btnDown) btnDown.addEventListener("click", () => this.handleMove(0, 1));
    if (btnLeft) btnLeft.addEventListener("click", () => this.handleMove(-1, 0));
    if (btnRight) btnRight.addEventListener("click", () => this.handleMove(1, 0));
    if (btnBomb) btnBomb.addEventListener("click", () => this.handlePlaceBomb());
    if (btnReset) btnReset.addEventListener("click", () => this.resetDemo());

    // Écouteur global du clavier
    document.addEventListener("keydown", (e) => {
      // Ignore les touches si l'utilisateur n'est pas sur l'écran des règles
      if (!this.view.isRulesVisible()) return;

      if (e.key === "ArrowUp" || e.key === "z" || e.key === "Z") {
        e.preventDefault(); // Empêche le défilement vertical de la page
        this.handleMove(0, -1);
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        this.handleMove(0, 1);
      } else if (e.key === "ArrowLeft" || e.key === "q" || e.key === "Q") {
        e.preventDefault();
        this.handleMove(-1, 0);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        this.handleMove(1, 0);
      } else if (e.key === " ") {
        e.preventDefault(); // Empêche de re-cliquer sur un bouton actif avec Espace
        this.handlePlaceBomb();
      }
    });
  }
}


// =========================================================================
// POINT D'ENTRÉE : Attend que le HTML soit prêt puis démarre l'application
// =========================================================================

document.addEventListener("DOMContentLoaded", () => {
  const model = new DemoArenaModel();          // 1. Crée les données et règles
  const view = new MenuView();                  // 2. Crée la couche d'affichage
  const controller = new MenuController(model, view); // 3. Connecte les deux
  controller.init();                            // 4. Lance les événements et le 1er rendu
});