//Import classes menu sakina
import {DemoArenaModel} from "../model/menuModel.js"
import {MenuView} from "../view/GameView.js";

// =========================================================================
// 3. CONTROLLER MENU SAKINA : Fait le lien entre les ACTIONS utilisateur, le MODEL et la VIEW
// =========================================================================

export class MenuController {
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

    // Boutons vers Créer / Rejoindre une partie
    const btnMulti = document.getElementById("btn-multi");
    const btnJoin = document.getElementById("btn-join");

    if (btnMulti) {
      btnMulti.addEventListener("click", () => window.openLobbyScreen?.("create"));
    }
    if (btnJoin) {
      btnJoin.addEventListener("click", () => window.openLobbyScreen?.("join"));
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
// POINT D'ENTRÉE MENU : Attend que le HTML soit prêt puis démarre l'application
// =========================================================================

document.addEventListener("DOMContentLoaded", () => {
  const model = new DemoArenaModel();          // 1. Crée les données et règles
  const view = new MenuView();                  // 2. Crée la couche d'affichage
  const controller = new MenuController(model, view); // 3. Connecte les deux
  controller.init();                            // 4. Lance les événements et le 1er rendu
});