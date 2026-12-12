// =========================================================================
// 1. MODEL : Représente l'ÉTAT du loading screen (aucun accès au DOM)
// =========================================================================

// Classe chargée de conserver les données d'état de l'écran de chargement
// (titre, détail, fonction d'annulation et identifiant du minuteur auto-hide).
class LoadingScreenModel {
  /**
   * Initialise les valeurs par défaut de l'état du loading screen.
   */
  constructor() {
    // Texte principal affiché pendant le chargement
    this.title = "Connexion à la marre en cours...";

    // Texte secondaire / sous-titre décrivant l'étape courante
    this.detail = "Synchronisation WebSocket";

    // Callback optionnel exécuté si l'utilisateur annule et revient au menu
    this.onCancel = null;

    // Référence vers le setTimeout de fermeture automatique (ou null si inactif)
    this.autoHideTimeoutId = null;
  }

  /**
   * Met à jour les informations d'affichage et le callback d'annulation optionnel.
   * @param {string} [title="Connexion à la marre en cours..."] - Titre à afficher
   * @param {string} [detail="Synchronisation WebSocket"] - Détail secondaire à afficher
   * @param {Function|null} [cancelFn=null] - Fonction à appeler en cas d'annulation
   */
  setLoadingState(
    title = "Connexion à la marre en cours...",
    detail = "Synchronisation WebSocket",
    cancelFn = null
  ) {
    // Enregistre le nouveau titre
    this.title = title;

    // Enregistre le nouveau texte de détail
    this.detail = detail;

    // Stocke `cancelFn` uniquement si c'est bien une fonction, sinon `null`
    this.onCancel = typeof cancelFn === "function" ? cancelFn : null;
  }

  /**
   * Exécute le callback d'annulation s'il existe, puis réinitialise la référence.
   */
  triggerCancel() {
    // Appelle la fonction d'annulation si elle est définie
    if (this.onCancel) {
      this.onCancel();
    }

    // Efface la référence pour éviter un double appel ultérieur
    this.onCancel = null;
  }

  /**
   * Réinitialise le callback d'annulation à la fermeture de l'overlay.
   */
  clearCancel() {
    // Supprime la fonction d'annulation enregistrée
    this.onCancel = null;
  }

  /**
   * Planifie un masquage automatique (ex. après une erreur ou un refus du serveur).
   * @param {Function} callback - Fonction exécutée à l'expiration du délai
   * @param {number} [delayMs=2200] - Durée avant exécution en millisecondes
   */
  scheduleAutoHide(callback, delayMs = 2200) {
    // Nettoie d'abord tout minuteur précédent pour éviter les doublons
    this.clearAutoHide();

    // Programme l'exécution après `delayMs` puis remet l'ID du timer à null
    this.autoHideTimeoutId = setTimeout(() => {
      this.autoHideTimeoutId = null;
      callback();
    }, delayMs);
  }

  /**
   * Annule le minuteur de masquage automatique s'il est actif.
   */
  clearAutoHide() {
    // Vérifie qu'un minuteur est en cours avant d'appeler clearTimeout
    if (this.autoHideTimeoutId) {
      clearTimeout(this.autoHideTimeoutId);
      this.autoHideTimeoutId = null;
    }
  }
}


// =========================================================================
// 2. VIEW : S'occupe uniquement de l'AFFICHAGE dans le HTML (DOM)
// =========================================================================

// Classe responsable de la lecture et de la mise à jour des éléments HTML
// associés à l'overlay de chargement et au retour vers l'écran du menu.
class LoadingScreenView {
  /**
   * Récupère et met en cache les références vers les éléments du DOM.
   */
  constructor() {
    // Conteneur principal de l'écran de chargement (overlay)
    this.overlay = document.getElementById("loading-overlay");

    // Élément affichant le titre principal du chargement
    this.titleEl = document.getElementById("loading-title");

    // Élément affichant le message de détail ou d'état technique
    this.detailEl = document.getElementById("loading-detail");

    // Bouton permettant d'annuler / revenir au menu principal
    this.backBtn = document.getElementById("loading-back-menu");

    // Élément représentant l'écran du menu principal
    this.menuScreen = document.getElementById("menu-screen");
  }

  /**
   * Affiche l'overlay avec le titre, le détail et l'état du bouton retour/annulation.
   * @param {string} title - Texte principal à afficher
   * @param {string} detail - Texte secondaire à afficher
   * @param {boolean} hasCancel - Indique si une action d'annulation est disponible
   */
  renderShow(title, detail, hasCancel) {
    // Si l'overlay n'existe pas dans la page, on ne fait rien
    if (!this.overlay) return;

    // Met à jour le titre si l'élément correspondant est présent
    if (this.titleEl) {
      this.titleEl.textContent = title;
    }

    // Met à jour le détail et masque l'élément s'il est vide
    if (this.detailEl) {
      this.detailEl.textContent = detail;
      this.detailEl.style.display = detail ? "block" : "none";
    }

    // Affiche ou masque le bouton retour selon la présence d'une fonction d'annulation
    if (this.backBtn) {
      this.backBtn.classList.toggle("is-hidden", !hasCancel);
    }

    // Rend l'overlay visible en retirant la classe utilitaire `is-hidden`
    this.overlay.classList.remove("is-hidden");
  }

  /**
   * Masque l'overlay de chargement.
   */
  renderHide() {
    // Sécurité si `#loading-overlay` est absent du DOM
    if (!this.overlay) return;

    // Cache l'overlay en ajoutant la classe `is-hidden`
    this.overlay.classList.add("is-hidden");
  }

  /**
   * Masque tous les écrans `.screen` et affiche `#menu-screen`.
   */
  showMenuScreen() {
    // Vérifie que l'écran du menu existe avant de manipuler les écrans
    if (!this.menuScreen) return;

    // Masque chaque écran de l'application en ajoutant la classe `hidden`
    document.querySelectorAll(".screen").forEach((el) => el.classList.add("hidden"));

    // Affiche uniquement l'écran du menu principal
    this.menuScreen.classList.remove("hidden");
  }
}


// =========================================================================
// 3. CONTROLLER : Orchestre les ÉVÉNEMENTS (UI + WebSocket), le MODEL et la VIEW
// =========================================================================

// Classe qui coordonne l'état (`LoadingScreenModel`), l'affichage (`LoadingScreenView`),
// les clics utilisateur et les événements du cycle de vie WebSocket.
class LoadingScreenController {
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
        if (msg.type === "room_joined" || msg.type === "joined_room" || msg.type === "room_created") {
          this.hide();
        } else if (msg.type === "error") {
          // En cas d'erreur applicative renvoyée par le serveur, affiche le message puis cache après 2,2 s
          this.show("Connexion impossible", msg.message || "La marre est inaccessible.", null);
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