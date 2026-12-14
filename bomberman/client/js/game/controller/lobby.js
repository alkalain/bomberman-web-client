import { LobbyView } from "../view/GameView.js";
import { LobbyModel } from "../model/lobbyModel.js";
import LoadingScreen from "./loading.js";

/**
- CONTRÔLEUR (Controller) : fait le lien entre le Modèle (données/état)
- et la Vue (affichage/interactions utilisateur).
 */
export class LobbyController {
  constructor(model, view) {
    this.model = model;
    this.view = view;
    this.loadingToken = 0;
  }

  /**
- Initialise les écouteurs d'événements de la vue au démarrage.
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
- Annule tout chargement en cours et renvoie vers le menu principal.
   */
  cancelLoadingToMenu() {
    this.loadingToken += 1;
    this.view.switchScreen("menu");
  }

  /**
- Ouvre l'écran de création ("create") ou de jointure ("join") et mémorise l'origine.
   */
  openScreen(screenName) {
    if (screenName !== "create" && screenName !== "join") return;
    this.model.setOriginScreen(screenName);
    this.view.switchScreen(screenName);
  }

  /**
- Initialise le modèle, affiche le salon d'attente puis bascule sur la vue "lobby".
   */
  enterLobby(code, isHost, playerName, originScreen) {
    this.model.initLobby(code, isHost, playerName, originScreen);
    this.view.renderLobby(this.model.state, this.model.canStartGame());
    this.view.switchScreen("lobby");
  }

  /**
- Gère la création d'une salle après validation du pseudo avec écran de chargement.
   */
  handleCreateRoom() {
    const enteredName = this.view.getCreatePlayerName();
    if (!enteredName) {
      this.view.showAlert("Entrez un pseudo !");
      return;
    }

    const currentToken = ++this.loadingToken;
    const roomCode = this.model.generateRoomCode();

    LoadingScreen.show(
      "CHARGEMENT...",
      "CRÉATION DU LOBBY EN COURS...",
      () => this.cancelLoadingToMenu()
    );

    // Si tu passes par un WebSocket, appelle enterLobby + LoadingScreen.hide()
    // dans le callback de confirmation serveur plutôt que dans un setTimeout.
    setTimeout(() => {
      if (currentToken !== this.loadingToken) return;
      this.enterLobby(roomCode, true, enteredName, "create");
      LoadingScreen.hide();
    }, 300);
  }

  /**
- Gère l'entrée dans une salle existante après validation du pseudo et du code avec écran de chargement.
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

    const currentToken = ++this.loadingToken;

    LoadingScreen.show(
      "CHARGEMENT...",
      "CONNEXION AU LOBBY EN COURS...",
      () => this.cancelLoadingToMenu()
    );

    // Si tu passes par un WebSocket, appelle enterLobby + LoadingScreen.hide()
    // dans le callback de confirmation serveur plutôt que dans un setTimeout.
    setTimeout(() => {
      if (currentToken !== this.loadingToken) return;
      this.enterLobby(enteredCode, false, enteredName, "join");
      LoadingScreen.hide();
    }, 300);
  }

  /**
- Copie le code de salle dans le presse-papiers et affiche un retour visuel temporaire.
   */
  handleCopyCode() {
    if (!this.model.state.roomCode) return;
    navigator.clipboard?.writeText(this.model.state.roomCode);
    this.view.setCopyFeedback(true);
    setTimeout(() => this.view.setCopyFeedback(false), 1500);
  }

  /**
- Bascule l'état "Prêt" du joueur local et re-rend le salon d'attente.
   */
  handleToggleReady() {
    const me = this.model.toggleCurrentPlayerReady();
    if (me) {
      this.view.renderLobby(this.model.state, this.model.canStartGame());
    }
  }

  /**
- Déclenche le lancement de la partie et affiche l'écran de chargement.
   */
  handleStartGame() {
    LoadingScreen.show(
      "CHARGEMENT...",
      "CONNEXION À LA ROOM EN COURS...",
      () => this.view.switchScreen("menu")
    );
  }

  /**
- Retourne vers l'écran d'origine ("create" ou "join") depuis lequel le lobby a été ouvert.
   */
  handleBackMenu() {
    const isInLobby = this.view.lobbyView?.classList.contains("active");

    if (isInLobby) {
      // Revient à l'écran "create" ou "join"
      this.view.switchScreen(this.model.state.originScreen);
    } else {
      // Revient au menu principal
      this.view.switchScreen("menu");
    }
  }
}

// Instanciation des composants MVC et démarrage du contrôleur
const lobbyModel = new LobbyModel();
const lobbyView = new LobbyView();
const lobbyController = new LobbyController(lobbyModel, lobbyView);
lobbyController.init();

// Point d'entrée exposé globalement pour le menu principal : "create" ou "join"
window.openLobbyScreen = (screenName) => lobbyController.openScreen(screenName);