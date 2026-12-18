// =========================================================================
// 1. MODEL : Représente l'ÉTAT du loading screen (aucun accès au DOM)
// =========================================================================

// Classe chargée de conserver les données d'état de l'écran de chargement
// (titre, détail, fonction d'annulation et identifiant du minuteur auto-hide).
export class LoadingScreenModel {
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