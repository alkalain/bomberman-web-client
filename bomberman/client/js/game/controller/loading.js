import { LoadingScreenModel } from "../model/loadingModel.js";
import { LoadingScreenView } from "../view/GameView.js";


// =========================================================================
// 3. CONTROLLER : Orchestre les ÉVÉNEMENTS (UI + WebSocket), le MODEL et la VIEW
// =========================================================================

// Classe qui coordonne l'état (`LoadingScreenModel`), l'affichage (`LoadingScreenView`),
// les clics utilisateur et les événements du cycle de vie WebSocket.
export class LoadingScreenController {
  /**
   * Injecte le modèle et la vue, puis branche les écouteurs d'événements UI.
   * @param {LoadingScreenModel} model - Instance du modèle d'état
   * @param {LoadingScreenView} view - Instance de la vue DOM
   */
  constructor(model, view) {
    // Conserve la référence vers le modèle
    this.model = model;

    // Conserve la référence vers la vue
    this.view = view;

    // Attache immédiatement les événements de l'interface utilisateur
    this.bindEvents();
  }

  /**
   * Branche les interactions UI (bouton retour au menu).
   */
  bindEvents() {
    // Écoute le clic sur le bouton retour pour déclencher `returnToMenu()`
    if (this.view.backBtn) {
      this.view.backBtn.addEventListener("click", () => this.returnToMenu());
    }
  }

  /**
   * Annule l'opération en cours si nécessaire, cache l'overlay et revient au menu.
   */
  returnToMenu() {
    // Stoppe tout masquage automatique programmé
    this.model.clearAutoHide();

    // Déclenche le callback d'annulation (ex. fermeture d'un socket en cours)
    this.model.triggerCancel();

    // Masque l'overlay de chargement
    this.view.renderHide();

    // Ramène l'utilisateur sur l'écran du menu
    this.view.showMenuScreen();
  }

  /**
   * Affiche l'écran de chargement.
   * @param {string} [title] - Titre affiché sur l'overlay
   * @param {string} [detail] - Détail affiché sous le titre
   * @param {Function|null} [cancelFn=null] - Fonction d'annulation associée
   */
  show(
    title = "Connexion à la marre en cours...",
    detail = "Synchronisation WebSocket",
    cancelFn = null
  ) {
    // Annule un éventuel minuteur de fermeture automatique précédent
    this.model.clearAutoHide();

    // Met à jour les données d'état dans le modèle
    this.model.setLoadingState(title, detail, cancelFn);

    // Demande à la vue d'afficher l'overlay avec les valeurs à jour
    this.view.renderShow(this.model.title, this.model.detail, Boolean(this.model.onCancel));
  }

  /**
   * Masque l'écran de chargement et nettoie l'état associé.
   */
  hide() {
    // Nettoie le minuteur d'auto-hide s'il est actif
    this.model.clearAutoHide();

    // Efface le callback d'annulation courant
    this.model.clearCancel();

    // Masque visuellement l'overlay dans le DOM
    this.view.renderHide();
  }

  /**
   * Synchronise l'état de l'écran de chargement avec un socket WebSocket.
   * @param {WebSocket} socket - Instance WebSocket à observer
   * @param {Object|null} [joinPayload=null] - Données JSON à envoyer dès l'ouverture de la connexion
   */
  attachSocket(socket, joinPayload = null) {
    // Ne fait rien si aucun socket valide n'est fourni
    if (!socket) return;

    // Affiche immédiatement l'état initial de connexion avec possibilité d'annuler
    this.show(
      "Connexion au serveur...",
      "Ouverture du canal WebSocket",
      () => {
        // Ferme le socket uniquement s'il est encore en cours d'ouverture ou ouvert
        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
          socket.close();
        }
      }
    );

    // Événement déclenché lorsque la connexion WebSocket est établie
    socket.addEventListener("open", () => {
      // Passe à l'étape suivante d'entrée dans la salle / marre
      this.show("Entrée dans la marre...", "En attente de la réponse du serveur");

      // Envoie le payload de création/jonction de salon si fourni
      if (joinPayload) {
        socket.send(JSON.stringify(joinPayload));
      }
    });

    // Événement déclenché à la réception d'un message envoyé par le serveur
    socket.addEventListener("message", (event) => {
      try {
        // Tente de décoder le message reçu au format JSON
        const msg = JSON.parse(event.data);

        // Si le salon est rejoint ou créé avec succès, on masque l'écran de chargement
        if (
          msg.type === "roomCreated" ||
          msg.type === "roomJoined" ||
          msg.type === "roomResumed"
        ) {
          this.hide();
        } else if (msg.type === "error") {
          // En cas d'erreur applicative renvoyée par le serveur, affiche le message puis cache après 2,2 s
          this.show(
            "Connexion impossible",
            msg.message || "La marre est inaccessible.",
            null
          );
          this.model.scheduleAutoHide(() => this.hide(), 2200);
        }
      } catch (_) {
        // Message non-JSON ignoré
      }
    });

    // Événement déclenché si une erreur réseau/protocole survient sur le WebSocket
    socket.addEventListener("error", () => {
      // Informe l'utilisateur puis masque automatiquement l'overlay après 2,2 s
      this.show("Erreur WebSocket", "Impossible de joindre le serveur.", null);
      this.model.scheduleAutoHide(() => this.hide(), 2200);
    });

    // Événement déclenché lorsque le WebSocket se ferme (quelle qu'en soit la cause)
    socket.addEventListener("close", () => {
      // Cache l'overlay dès que la connexion est fermée
      this.hide();
    });
  }
}


// =========================================================================
// INSTANCIATION & EXPOSITION : Garde la même API publique (`LoadingScreen`)
// =========================================================================

// Instancie le modèle, la vue et le contrôleur MVC
const loadingModel = new LoadingScreenModel();
const loadingView = new LoadingScreenView();
const loadingController = new LoadingScreenController(loadingModel, loadingView);

// Objet façade exposant uniquement les méthodes publiques attendues par le reste du jeu
const LoadingScreen = {
  show: (title, detail, cancelFn) => loadingController.show(title, detail, cancelFn),
  hide: () => loadingController.hide(),
  attachSocket: (socket, joinPayload) => loadingController.attachSocket(socket, joinPayload)
};

// Rend LoadingScreen accessible globalement malgré type="module"
window.LoadingScreen = LoadingScreen;
export default LoadingScreen;