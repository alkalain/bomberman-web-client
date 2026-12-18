/**
 * MODÈLE (Model) : gère les données et l'état du salon d'attente (lobby)
 * ainsi que la logique métier liée aux joueurs et aux codes de salle.
 */
export class LobbyModel {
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