import { LobbyModel } from "../model/lobbyModel.js";
import LoadingScreen from "./loading.js";

import { GameView, LobbyView } from "../view/GameView.js";
import { GameMap } from "../model/map.js";
import { chargerAssets } from "../view/assets.js";
import { ScoreboardModel } from "../model/ScoreboardModel.js";
import { connectSocket } from "../../socket.js";

import { connectSocket } from "../../socket.js";
import {
  gameSocket,
  roomSession,
  saveRoomSession,
  clearRoomSession,
} from "../model/roomSession.js";

const SERVER_COLORS = {
  bleu: "#3a86ff",
  rose: "#ff70a6",
  rouge: "#e63946",
  jaune: "#ffd166",
};

const GAME_KEYS = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

// Messages d'erreur du serveur pour affichage à l'utilisateur
const SERVER_ERROR_MESSAGES = {
  INVALID_JSON: "Message invalide envoyé au serveur.",
  INVALID_MESSAGE: "Message invalide.",
  ALREADY_IN_ROOM: "Vous êtes déjà dans une salle.",
  NOT_IN_ROOM: "Vous n’appartenez à aucune salle.",
  ROOM_NOT_FOUND: "La salle est introuvable.",
  INVALID_ROOM_ID: "Code de salle invalide.",
  INVALID_PLAYER_ID: "Identifiant joueur invalide.",
  INVALID_RECONNECT_TOKEN: "Votre session de reconnexion a expiré.",
  ROOM_FULL: "La salle est pleine.",
  MATCH_ALREADY_STARTED: "La partie est déjà commencée.",
  MATCH_NOT_RUNNING: "La partie n’est pas en cours.",
  NOT_ENOUGH_PLAYERS: "Il n’y a pas assez de joueurs.",
  NOT_HOST: "Seul l’hôte peut lancer la partie.",
  NO_SPAWN_AVAILABLE: "Aucune position disponible.",
  PLAYER_NOT_AVAILABLE: "Ce joueur n’est pas disponible.",
  INVALID_INPUT: "Commande de déplacement invalide.",
  NO_BOMBS_REMAINING: "Il ne reste plus de bombes.",
  BOMB_COOLDOWN: "Attendez avant de placer une autre bombe.",
  INVALID_BOMB_POSITION: "Position de bombe invalide.",
  BOMB_ALREADY_THERE: "Une bombe occupe déjà cette position.",
  UNKNOWN_MESSAGE_TYPE: "Action non reconnue.",
};

/**
 * CONTRÔLEUR (Controller) : fait le lien entre le Modèle (données/état)
 * et la Vue (affichage/interactions utilisateur).
 */
export class LobbyController {
  constructor(model, view) {
    const canvas = document.getElementById("game");
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error("Game canvas is missing");
    }

    const {
      sprites,
      bombSprites,
      map: mapAssets,
      scoreboard: scoreboardAssets,
    } = chargerAssets();

    this.canvas = canvas;
    this.gameView = new GameView(canvas);
    this.sprites = sprites;
    this.bombSprites = bombSprites;
    this.mapAssets = mapAssets;
    this.scoreboardAssets = scoreboardAssets;
    this.scoreboardModel = new ScoreboardModel();

    this.serverGameMap = null;
    this.serverSnapshot = null;
    this.serverGameActive = false;
    this.matchResult = null;
    this.renderLoopId = null;

    this.matchStartTime = null;
    this.eliminationLog = new Map();
    this.nextDeathOrder = 1;

    this.playerInput = {
      up: false,
      down: false,
      left: false,
      right: false,
    };

    window.addEventListener("keydown", (event) =>
      this.handleGameKeyDown(event),
    );
    window.addEventListener("keyup", (event) =>
      this.handleGameKeyUp(event),
    );
    window.addEventListener("blur", () => this.resetGameInput());

    this.model = model;
    this.view = view;

    this.loadingToken = 0;
    this.localPlayerName = "";

    this.socket = gameSocket;
    this.bindSocket(this.socket);
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
  }

  /**
   * Initialise les écouteurs d'événements de la vue et du scoreboard au démarrage.
   */
  init() {
    this.view.bindEvents({
      onCreateRoom: () => this.handleCreateRoom(),
      onJoinRoom: () => this.handleJoinRoom(),
      onCopyCode: () => this.handleCopyCode(),
      onToggleReady: () => this.handleToggleReady(),
      onStartGame: () => this.handleStartGame(),
      onBackMenu: () => this.handleBackMenu(),
    });

    const btnOpen = document.getElementById("btn-open-scoreboard");
    const btnClose = document.getElementById("btn-close-scoreboard");

    if (btnOpen) {
      btnOpen.addEventListener("click", () => {
        this.afficherScoreboard(this.scoreboardModel.getScenarioActuel().joueurs);
      });
    }

    if (btnClose) {
      btnClose.addEventListener("click", () =>
        this.handleReturnToMenuFromScoreboard(),
      );
    }
  }

  /**
   * Affiche le scoreboard avec le classement trié.
   */
  afficherScoreboard(
    joueurs = this.scoreboardModel.getScenarioActuel().joueurs,
    sousTitre = null,
  ) {
    this.gameView.afficherScoreboard({
      classement: this.scoreboardModel.trierClassement(joueurs),
      sousTitre: sousTitre || this.scoreboardModel.getScenarioActuel().titre,
      scoreboardAssets: this.scoreboardAssets,
      scoreboardModel: this.scoreboardModel,
    });
  }

  /**
   * Masque l'overlay du scoreboard.
   */
  masquerScoreboard() {
    this.gameView.masquerScoreboard();
  }

  /**
   * Ferme le scoreboard, arrête la partie côté client et retourne au menu principal.
   */
  handleReturnToMenuFromScoreboard() {
    this.masquerScoreboard();
    this.serverGameActive = false;
    this.matchResult = null;
    this.serverGameMap = null;
    this.serverSnapshot = null;
    this.matchStartTime = null;
    this.eliminationLog = new Map();
    this.nextDeathOrder = 1;
    this.stopRenderLoop();
    this.resetGameInput();
    clearRoomSession();

    const gameScreen = document.getElementById("game-screen");
    gameScreen?.classList.remove("active");
    gameScreen?.classList.add("hidden");

    this.view.switchScreen("menu");
  }

  /**
   * Arrête proprement la boucle de rendu du jeu serveur.
   */
  stopRenderLoop() {
    if (this.renderLoopId !== null) {
      cancelAnimationFrame(this.renderLoopId);
      this.renderLoopId = null;
    }
  }

  /**
   * Lie le socket WebSocket aux gestionnaires d'événements du contrôleur.
   * @param {*} socket 
   */
  bindSocket(socket) {
    this.socket = socket;

    socket.addEventListener("open", () => {
      this.reconnectAttempts = 0;
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }

      if (
        roomSession.roomId &&
        roomSession.playerId &&
        roomSession.reconnectToken
      ) {
        socket.send(
          JSON.stringify({
            type: "resumeRoom",
            roomId: roomSession.roomId,
            playerId: roomSession.playerId,
            reconnectToken: roomSession.reconnectToken,
          }),
        );
      }
    });

    socket.addEventListener("message", (event) =>
      this.handleSocketMessage(event),
    );

    socket.addEventListener("error", () => {
      LoadingScreen.hide();
      this.view.showAlert("Connexion WebSocket indisponible.");
    });

    socket.addEventListener("close", () => {
      LoadingScreen.hide();
      // Vérifie si les informations de session sont présentes avant d'afficher l'alerte
      if (!roomSession.roomId ||
          !roomSession.playerId ||
          !roomSession.reconnectToken) {
        this.view.showAlert("Connexion au serveur perdue.");
        return;
      }
      // Si les informations de session sont présentes, tente une reconnexion
      this.view.showAlert("Connexion perdue. Reconnexion en cours...");
      this.scheduleSocketReconnect();
    });
  }

  /**
   * Planifie une reconnexion au serveur WebSocket avec un délai exponentiel.
   * @returns 
   */
  scheduleSocketReconnect() {
    if (this.reconnectTimer) return;

    const delay = Math.min(1000 * (2 ** this.reconnectAttempts), 10000);
    this.reconnectAttempts += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;

      const replacement = connectSocket();
      if (replacement !== this.socket) {
        this.bindSocket(replacement);
      } else if (replacement.readyState === WebSocket.CLOSED) {
        this.scheduleSocketReconnect();
      }
    }, delay);
  }

  /**
   * Annule tout chargement en cours et renvoie vers le menu principal.
   */
  cancelLoadingToMenu() {
    this.loadingToken += 1;
    this.view.switchScreen("menu");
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
   * Gère la création d'une salle après validation du pseudo avec écran de chargement.
   */
  handleCreateRoom() {
    const enteredName = this.view.getCreatePlayerName();

    if (!enteredName) {
      this.view.showAlert("Entrez un pseudo !");
      return;
    }

    this.localPlayerName = enteredName;

    LoadingScreen.show(
      "CHARGEMENT...",
      "CRÉATION DU LOBBY EN COURS...",
      () => this.cancelLoadingToMenu(),
    );

    // envoie de la requête de création de salle
    this.send({ type: "createRoom" });
  }

  /**
   * Gère l'entrée dans une salle existante après validation du pseudo et du code avec écran de chargement.
   */
  handleJoinRoom() {
    const enteredName = this.view.getJoinPlayerName();

    if (!enteredName) {
      this.view.showAlert("Entrez un pseudo !");
      return;
    }

    const enteredCode = this.view.roomCodeInput?.value.trim(); // gerer le cas où roomCodeInput est null ou undefined

    if (!enteredCode) {
      this.view.showAlert("Entre un code de salle.");
      return;
    }

    this.localPlayerName = enteredName; // enregistre le pseudo

    LoadingScreen.show(
      "CHARGEMENT...",
      "CONNEXION AU LOBBY EN COURS...",
      () => this.cancelLoadingToMenu(),
    );

    this.send({
      // envoie de la requête de jointure de salle
      type: "joinRoom",
      roomId: enteredCode,
    });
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
   * Déclenche le lancement de la partie et affiche l'écran de chargement.
   */
  handleStartGame() {
    LoadingScreen.show("CHARGEMENT...", "DÉMARRAGE DE LA PARTIE...");
    this.send({ type: "startMatch" });
  }

  /**
   * Retourne vers l'écran d'origine ("create" ou "join") depuis lequel le lobby a été ouvert.
   */
  handleBackMenu() {
    this.masquerScoreboard();
    const isInLobby = this.view.lobbyView?.classList.contains("active");

    if (isInLobby) {
      // Revient à l'écran "create" ou "join"
      this.view.switchScreen(this.model.state.originScreen);
    } else {
      // Revient au menu principal
      this.view.switchScreen("menu");
    }
  }

  /**
   * Envoie un message au serveur via le WebSocket.
   * @param {*} message
   * @returns
   */
  send(message) {
    if (this.socket.readyState !== WebSocket.OPEN) {
      LoadingScreen.hide();
      this.view.showAlert("Le serveur n'est pas connecté.");
      return false;
    }

    this.socket.send(JSON.stringify(message));
    return true;
  }

  /**
   * Traite les messages reçus du serveur via
   * le WebSocket et met à jour le modèle et
   * la vue en conséquence.
   * @param {*} event
   * @returns
   */
  handleSocketMessage(event) {
    let message;

    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }

    if (message.type === "roomResumed") {
      saveRoomSession(message);
      LoadingScreen.hide();
      return;
    }

    if (message.type === "roomClosed") {
      clearRoomSession();
      this.serverGameActive = false;
      this.serverGameMap = null;
      this.serverSnapshot = null;
      this.matchStartTime = null;
      this.eliminationLog = new Map();
      this.nextDeathOrder = 1;
      this.stopRenderLoop();
      this.masquerScoreboard();
      LoadingScreen.hide();
      const gameScreen = document.getElementById("game-screen");
      gameScreen?.classList.remove("active");
      gameScreen?.classList.add("hidden");
      this.view.switchScreen("menu");
      this.view.showAlert(message.reason ?? "La salle a été fermée.");
      return;
    }

    if (message.type === "roomCreated" || message.type === "roomJoined") {
      saveRoomSession(message);
      this.applyServerLobby(message.lobby, message.playerId);
      this.view.switchScreen("lobby");
      LoadingScreen.hide();
      return;
    }

    if (message.type === "lobbyUpdate") {
      this.applyServerLobby(message.players, roomSession.playerId);
      return;
    }

    if (message.type === "gameStarted") {
      this.handleGameStarted(message);
      return;
    }

    if (message.type === "snapshot") {
      this.handleGameSnapshot(message);
      return;
    }

    if (message.type === "matchFinished") {
      console.log("[matchFinished]", message);

      if (!message.result || !Object.hasOwn(message.result, "winnerId")) {
        console.error("Invalid matchFinished message:", message);
        return;
      }

      this.matchResult = message.result;
      this.resetGameInput();

      const matchDurationMs =
        this.matchStartTime !== null
          ? Math.max(0, performance.now() - this.matchStartTime)
          : null;

      try {
        const participantsBruts =
          Array.isArray(message.matchSummary?.players) &&
          message.matchSummary.players.length > 0
            ? message.matchSummary.players
            : (this.serverSnapshot?.players ?? []);

        const joueurs = this.scoreboardModel.adapterParticipantsServeur(
          participantsBruts,
          message.result,
          this.eliminationLog,
          matchDurationMs,
        );

        // Synchronise aussi le HUD du haut et la scène derrière le scoreboard
        if (this.serverSnapshot?.players) {
          const hasWinnerId =
            message.result.winnerId !== null &&
            message.result.winnerId !== undefined &&
            String(message.result.winnerId).trim() !== "";
          const winnerColor = message.result.winnerColor
            ? String(message.result.winnerColor).toLowerCase().trim()
            : null;

          this.serverSnapshot = {
            ...this.serverSnapshot,
            players: this.serverSnapshot.players.map((p) => {
              const pColor = String(p.color ?? "").toLowerCase().trim();
              const isWinner = hasWinnerId
                ? String(p.id) === String(message.result.winnerId)
                : Boolean(winnerColor && pColor === winnerColor);
              return isWinner ? p : { ...p, alive: false, lives: 0 };
            }),
          };
          this.gameView.updateTopHUD(this.serverSnapshot.players);
        }

        const sousTitre = message.result.winnerColor
          ? `Victoire du joueur ${message.result.winnerColor}`
          : message.result.winnerId
            ? "Partie terminée"
            : "Égalité — aucun survivant";

        this.afficherScoreboard(joueurs, sousTitre);
      } catch (error) {
        console.error("Erreur lors de l'affichage du scoreboard :", error);
      }
      return;
    }

    if (message.type === "leaderboardUpdated") {
      console.log("Classement global MongoDB Atlas :", message.leaderboard);
      if (typeof this.gameView.afficherLeaderboardBDD === "function") {
        this.gameView.afficherLeaderboardBDD(message.leaderboard);
      }
      return;
    }

    if (message.type === "error") {
      LoadingScreen.hide();

      const code =
        typeof message.error === "string" ? message.error : "SERVER_ERROR";

      if (code === "INVALID_RECONNECT_TOKEN" ||
          code === "ROOM_NOT_FOUND") {
        clearRoomSession();
        this.serverGameActive = false;
        this.view.switchScreen("menu");
      }

      const text = SERVER_ERROR_MESSAGES[code] ??
        "Le serveur a refusé l’opération.";

      this.view.showAlert(text);
      console.warn("Server error:", code);
      return;
    }
  }

  /**
   * Gère l'appui sur une touche pour le jeu côté serveur.
   * @param {*} event
   * @returns
   */
  handleGameKeyDown(event) {
    if (!this.serverGameActive || this.matchResult) return;

    if (event.code === "Space") {
      event.preventDefault();

      if (!event.repeat) {
        this.send({ type: "placeBomb" });
      }
      return;
    }

    const direction = GAME_KEYS[event.key];
    if (!direction) return;

    event.preventDefault();

    if (this.playerInput[direction]) return;

    this.playerInput[direction] = true;
    this.sendPlayerInput();
  }

  /**
   * Gère le relâchement d'une touche de direction pour le jeu côté serveur.
   * @param {*} event
   * @returns
   */
  handleGameKeyUp(event) {
    const direction = GAME_KEYS[event.key];
    if (!direction || !this.playerInput[direction]) return;

    event.preventDefault();
    this.playerInput[direction] = false;

    if (this.serverGameActive) {
      this.sendPlayerInput();
    }
  }

  /**
   * Réinitialise les entrées du joueur pour le jeu côté serveur.
   * @returns
   */
  resetGameInput() {
    const wasMoving = Object.values(this.playerInput).some(Boolean);
    if (!wasMoving) return;

    this.playerInput = {
      up: false,
      down: false,
      left: false,
      right: false,
    };

    if (this.serverGameActive) {
      this.sendPlayerInput();
    }
  }

  /**
   * Envoie les entrées du joueur au serveur pour le jeu côté serveur.
   */
  sendPlayerInput() {
    this.send({
      type: "playerInput",
      input: { ...this.playerInput },
    });
  }

  /**
   * Applique les données du serveur pour mettre à
   * jour le modèle et la vue du lobby.
   * @param {*} lobbySnapshot
   * @param {*} localPlayerId
   */
  applyServerLobby(lobbySnapshot, localPlayerId) {
    if (!lobbySnapshot || !Array.isArray(lobbySnapshot.players)) {
      throw new TypeError("Invalid server lobby snapshot");
    }

    this.model.state = {
      roomCode: lobbySnapshot.roomCode ?? lobbySnapshot.roomId,
      currentPlayerId: localPlayerId,
      maxPlayers: 4,
      originScreen: this.model.state.originScreen,
      players: lobbySnapshot.players.map((player) => ({
        id: player.id,
        name:
          player.id === localPlayerId
            ? this.localPlayerName
            : player.color,
        color: SERVER_COLORS[player.color] ?? "#ffffff",
        isReady: player.connectionStatus === "connected",
        isHost: player.id === lobbySnapshot.hostId,
      })),
    };

    this.view.renderLobby(
      this.model.state,
      this.model.canStartGame(),
    );
  }

  /**
   * Gère le démarrage du jeu côté serveur.
   * @param {*} message
   */
  handleGameStarted(message) {
    try {
      if (
        !message.map ||
        !Array.isArray(message.players) ||
        !Number.isFinite(message.map.tileSize) ||
        message.map.tileSize <= 0
      ) {
        throw new TypeError("Invalid gameStarted message");
      }

      this.serverGameMap = GameMap.fromSnapshot(
        message.map,
        message.map.tileSize,
      );
      this.serverSnapshot = message;

      this.canvas.width = this.serverGameMap.width * this.serverGameMap.tileSize;
      this.canvas.height = this.serverGameMap.height * this.serverGameMap.tileSize;

      this.matchResult = null;
      this.serverGameActive = true;
      this.matchStartTime = performance.now();
      this.eliminationLog = new Map();
      this.nextDeathOrder = 1;
      this.masquerScoreboard();
      this.view.switchGameScreen();
      LoadingScreen.hide();
      this.stopRenderLoop();
      this.renderServerGame();
    } catch (error) {
      console.error("Could not start server game:", error);
      LoadingScreen.hide();
      this.view.showAlert("Impossible de démarrer la partie.");
    }
  }

  /**
   * Gère la réception d'un snapshot du jeu côté serveur et met à jour le modèle et la vue en conséquence.
   * @param {*} message
   * @returns
   */
  handleGameSnapshot(message) {
    if (!this.serverGameActive || this.matchResult) return;

    try {
      if (
        !message.map ||
        !Array.isArray(message.players) ||
        !Number.isFinite(message.map.tileSize) ||
        message.map.tileSize <= 0
      ) {
        throw new TypeError("Invalid game snapshot");
      }

      if (this.matchStartTime === null) {
        this.matchStartTime = performance.now();
      }

      for (const player of message.players) {
        if (!player || player.id === undefined || player.id === null) continue;
        const key = String(player.id);
        const estMort =
          player.alive === false ||
          (Number.isFinite(player.lives) && player.lives <= 0);
        if (estMort && !this.eliminationLog.has(key)) {
          this.eliminationLog.set(key, {
            ordreMort: this.nextDeathOrder++,
            tempsMortMs: Math.max(0, performance.now() - this.matchStartTime),
          });
        }
      }

      this.serverGameMap = GameMap.fromSnapshot(
        message.map,
        message.map.tileSize,
      );
      this.serverSnapshot = message;
    } catch (error) {
      console.error("Could not apply server snapshot:", error);
    }
  }

  /**
   * Rendu du jeu côté serveur en utilisant les données du modèle et de la vue.
   * Utilise requestAnimationFrame pour une animation fluide.
   * @returns
   */
  renderServerGame() {
    if (!this.serverGameActive || !this.serverGameMap || !this.serverSnapshot) {
      this.renderLoopId = null;
      return;
    }

    this.gameView.drawServerGame({
      gameMap: this.serverGameMap,
      mapAssets: this.mapAssets,
      sprites: this.sprites,
      players: this.serverSnapshot.players,
      bombs: this.serverSnapshot.bombs ?? [],
      bombSprites: this.bombSprites,
      localPlayerId: roomSession.playerId,
      matchResult: this.matchResult,
    });

    this.renderLoopId = requestAnimationFrame(() => this.renderServerGame());
  }
}

// Instanciation des composants MVC et démarrage du contrôleur
const lobbyModel = new LobbyModel();
const lobbyView = new LobbyView();
const lobbyController = new LobbyController(lobbyModel, lobbyView);
lobbyController.init();

// Point d'entrée exposé globalement pour le menu principal : "create" ou "join"
window.openLobbyScreen = (screenName) => lobbyController.openScreen(screenName);