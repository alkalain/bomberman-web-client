// =========================================================================
// 1. MODEL MENU SAKINA : Représente les DONNÉES et les RÈGLES du jeu (aucun accès au DOM)
// =========================================================================

export class DemoArenaModel {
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





