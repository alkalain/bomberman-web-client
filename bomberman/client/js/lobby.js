/**
 * MODÈLE (Model) : gère les données et l'état du salon d'attente (lobby)
 * ainsi que la logique métier liée aux joueurs et aux codes de salle.
 */
class LobbyModel {
  constructor() {
    // Palette de couleurs attribuée aux joueurs dans le salon
    this.bomberColors = ["#ffffff", "#2b2d42", "#e63946", "#3a86ff"];

    // État courant du salon et de la navigation
    this.state = {
      roomCode: "",          // Code de la salle active (ex: "K7P9")
      currentPlayerId: "p1", // Identifiant du joueur local
      maxPlayers: 4,         // Nombre maximum de joueurs autorisés dans la salle
      players: [],           // Liste des joueurs présents dans le salon
      originScreen: "create" // Écran d'origine ("create" ou "join") pour le bouton retour
    };
  }

  /**
   * Génère un code aléatoire de 4 caractères alphanumériques
   * (en excluant les caractères ambigus comme O, 0, I, 1).
   */
  generateRoomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  /**
   * Initialise les données d'une nouvelle salle (créée ou rejointe)
   * avec le joueur local et les joueurs de simulation.
   */
  initLobby(code, isHost, playerName, originScreen) {
    this.state = {
      roomCode: code,
      currentPlayerId: "p1",
      maxPlayers: 4,
      originScreen: originScreen,
      players: [
        { id: "p1", name: playerName, color: this.bomberColors[0], isReady: false, isHost: isHost },
        { id: "p2", name: "Sami", color: this.bomberColors[1], isReady: true, isHost: !isHost },
        { id: "p3", name: "Chloé", color: this.bomberColors[2], isReady: true, isHost: false }
      ]
    };
  }

  /**
   * Enregistre l'écran d'origine ("create" ou "join") afin de savoir vers quel écran revenir.
   */
  setOriginScreen(screenName) {
    this.state.originScreen = screenName;
  }

  /**
   * Récupère l'objet représentant le joueur local dans la liste des joueurs.
   */
  getCurrentPlayer() {
    return this.state.players.find((p) => p.id === this.state.currentPlayerId);
  }

  /**
   * Inverse le statut "Prêt / Pas prêt" du joueur local et le retourne.
   */
  toggleCurrentPlayerReady() {
    const me = this.getCurrentPlayer();
    if (me) {
      me.isReady = !me.isReady;
    }
    return me;
  }

  /**
   * Vérifie si la partie peut démarrer : au moins 2 joueurs connectés et tous prêts.
   */
  canStartGame() {
    return this.state.players.length >= 2 && this.state.players.every((p) => p.isReady);
  }
}

/**
 * VUE (View) : gère uniquement l'affichage, la lecture des champs HTML
 * et l'attachement des écouteurs d'événements sur les éléments du DOM.
 */
class LobbyView {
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
    this.btnBackMenuImg = document.getElementById("loading-back-menu");
    this.backMenuImgEl = document.getElementById("back-menu-img");
  }

  /**
   * Affiche l'écran demandé ("create", "join" ou "lobby") en cachant les autres,
   * et adapte l'image du bouton retour selon si l'on est dans le lobby ou non.
   */
  switchScreen(screenName) {
    if (!this.createView || !this.joinView || !this.lobbyView) return;

    this.createView.classList.remove("active");
    this.joinView.classList.remove("active");
    this.lobbyView.classList.remove("active");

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
   * Retourne le pseudo saisi dans l'écran "Créer une partie" (sans espaces superflus).
   */
  getCreatePlayerName() {
    return this.createNameInput?.value.trim() || "";
  }

  /**
   * Retourne le pseudo saisi dans l'écran "Rejoindre une partie" (sans espaces superflus).
   */
  getJoinPlayerName() {
    return this.joinNameInput?.value.trim() || "";
  }

  /**
   * Retourne le code de salle saisi, nettoyé et converti en majuscules.
   */
  getRoomCodeInput() {
    return this.roomCodeInput?.value.trim().toUpperCase() || "";
  }

  /**
   * Affiche un message d'alerte à l'utilisateur.
   */
  showAlert(message) {
    alert(message);
  }

  /**
   * Met à jour l'icône du bouton copier pour indiquer que le code a bien été copié.
   */
  setCopyFeedback(isCopied) {
    if (!this.btnCopyCode) return;
    this.btnCopyCode.textContent = isCopied ? "✅" : "📋";
  }

  /**
   * Met à jour visuellement le salon d'attente : code de salle, compteur,
   * liste des joueurs (et emplacements vides), ainsi que les boutons Prêt / Lancer.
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
          ${player.isReady ? "✔ Prêt" : "En attente..."}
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
      this.btnToggleReady.textContent = me.isReady ? "Annuler Prêt" : "Prêt(e)";
      this.btnToggleReady.className = me.isReady ? "btn btn-secondary" : "btn btn-primary";

      this.btnStartGame.style.display = me.isHost ? "inline-block" : "none";
      this.btnStartGame.disabled = !canStart;
    }
  }

  /**
   * Relie les événements DOM (clics sur les boutons) aux fonctions fournies par le Controller.
   */
  bindEvents(handlers) {
    this.view.btnCreateRoom?.addEventListener("click", handlers.onCreateRoom);
    this.view.btnJoinRoom?.addEventListener("click", handlers.onJoinRoom);
    this.view.btnCopyCode?.addEventListener("click", handlers.onCopyCode);
    this.view.btnToggleReady?.addEventListener("click", handlers.onToggleReady);
    this.view.btnStartGame?.addEventListener("click", handlers.onStartGame);
    this.view.btnBackMenuImg?.addEventListener("click", handlers.onBackMenu);
  }
}

// Correction propre de bindEvents pour utiliser les propriétés de la classe
LobbyView.prototype.bindEvents = function (handlers) {
  this.btnCreateRoom?.addEventListener("click", handlers.onCreateRoom);
  this.btnJoinRoom?.addEventListener("click", handlers.onJoinRoom);
  this.btnCopyCode?.addEventListener("click", handlers.onCopyCode);
  this.btnToggleReady?.addEventListener("click", handlers.onToggleReady);
  this.btnStartGame?.addEventListener("click", handlers.onStartGame);
  this.btnBackMenuImg?.addEventListener("click", handlers.onBackMenu);
};

/**
 * CONTRÔLEUR (Controller) : fait le lien entre le Modèle (données/état)
 * et la Vue (affichage/interactions utilisateur).
 */
class LobbyController {
  constructor(model, view) {
    this.model = model;
    this.view = view;
  }

  /**
   * Initialise les écouteurs d'événements de la vue au démarrage.
   */
  init() {
    this.view.bindEvents({
      onCreateRoom: () => this.handleCreateRoom(),
      onJoinRoom: () => this.handleJoinRoom(),
      onCopyCode: () => this.handleCopyCode(),
      onToggleReady: () => this.handleToggleReady(),
      onStartGame: () => this.handleStartGame(),
      onBackMenu: () => this.handleBackMenu()
    });
  }

  /**
   * Ouvre l'écran de création ("create") ou de jointure ("join") et mémorise l'origine.
   */
  openScreen(screenName) {
    if (screenName !== "create" && screenName !== "join") return;
    this.model.setOriginScreen(screenName);
    this.view.switchScreen(screenName);
  }

  /**
   * Initialise le modèle, affiche le salon d'attente puis bascule sur la vue "lobby".
   */
  enterLobby(code, isHost, playerName, originScreen) {
    this.model.initLobby(code, isHost, playerName, originScreen);
    this.view.renderLobby(this.model.state, this.model.canStartGame());
    this.view.switchScreen("lobby");
  }

  /**
   * Gère la création d'une salle après validation du pseudo.
   */
  handleCreateRoom() {
    const enteredName = this.view.getCreatePlayerName();
    if (!enteredName) {
      this.view.showAlert("Entrez un pseudo !");
      return;
    }

    this.enterLobby(this.model.generateRoomCode(), true, enteredName, "create");
  }

  /**
   * Gère l'entrée dans une salle existante après validation du pseudo et du code.
   */
  handleJoinRoom() {
    const enteredName = this.view.getJoinPlayerName();
    if (!enteredName) {
      this.view.showAlert("Entrez un pseudo !");
      return;
    }

    const enteredCode = this.view.getRoomCodeInput();
    if (!enteredCode) {
      this.view.showAlert("Entre un code de salle.");
      return;
    }

    this.enterLobby(enteredCode, false, enteredName, "join");
  }

  /**
   * Copie le code de salle dans le presse-papiers et affiche un retour visuel temporaire.
   */
  handleCopyCode() {
    if (!this.model.state.roomCode) return;
    navigator.clipboard?.writeText(this.model.state.roomCode);
    this.view.setCopyFeedback(true);
    setTimeout(() => this.view.setCopyFeedback(false), 1500);
  }

  /**
   * Bascule l'état "Prêt" du joueur local et re-rend le salon d'attente.
   */
  handleToggleReady() {
    const me = this.model.toggleCurrentPlayerReady();
    if (me) {
      this.view.renderLobby(this.model.state, this.model.canStartGame());
    }
  }

  /**
   * Déclenche le lancement de la partie (actuellement une alerte de confirmation).
   */
  handleStartGame() {
    this.view.showAlert(`Lancement de la partie dans la salle ${this.model.state.roomCode} !`);
  }

  /**
   * Retourne vers l'écran d'origine ("create" ou "join") depuis lequel le lobby a été ouvert.
   */
  handleBackMenu() {
    this.view.switchScreen(this.model.state.originScreen);
  }
}

// Instanciation des composants MVC et démarrage du contrôleur
const lobbyModel = new LobbyModel();
const lobbyView = new LobbyView();
const lobbyController = new LobbyController(lobbyModel, lobbyView);
lobbyController.init();

// Point d'entrée exposé globalement pour le menu principal : "create" ou "join"
window.openLobbyScreen = (screenName) => lobbyController.openScreen(screenName);