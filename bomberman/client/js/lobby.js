// --- ÉTAT FICTIF DU LOBBY (À remplacer par les WebSockets plus tard) ---
let lobbyState = {
  roomCode: "",
  currentPlayerId: "p1",
  maxPlayers: 4,
  players: []
};

// Couleurs disponibles pour les personnages Bomberman
const BOMBER_COLORS = ["#ffffff", "#2b2d42", "#e63946", "#3a86ff"];

// --- RÉFÉRENCES DOM ---
const menuView = document.getElementById("menu-view");
const lobbyView = document.getElementById("lobby-view");

const playerNameInput = document.getElementById("player-name");
const roomCodeInput = document.getElementById("input-room-code");
const displayRoomCode = document.getElementById("display-room-code");
const playersListEl = document.getElementById("players-list");
const playerCountEl = document.getElementById("player-count");

const btnCreateRoom = document.getElementById("btn-create-room");
const btnJoinRoom = document.getElementById("btn-join-room");
const btnCopyCode = document.getElementById("btn-copy-code");
const btnToggleReady = document.getElementById("btn-toggle-ready");
const btnStartGame = document.getElementById("btn-start-game");
const btnLeaveLobby = document.getElementById("btn-leave-lobby");
const btnBackMenuImg = document.getElementById("loading-back-menu");

// --- NAVIGATION ENTRE LES PHASES ---
function switchScreen(screenName) {
  if (!menuView || !lobbyView) return;

  menuView.classList.remove("active");
  lobbyView.classList.remove("active");

  if (screenName === "menu") menuView.classList.add("active");
  if (screenName === "lobby") lobbyView.classList.add("active");
}

// Génère un code de salle de 4 caractères (ex: K7P9)
function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// --- INITIALISATION DU LOBBY (Données fictives) ---
function enterLobby(code, isHost) {
  const myName =
    playerNameInput?.value.trim() ||
    playerNameInput?.placeholder ||
    "Joueur 1";

  lobbyState = {
    roomCode: code,
    currentPlayerId: "p1",
    maxPlayers: 4,
    players: [
      { id: "p1", name: myName, color: BOMBER_COLORS[0], isReady: false, isHost: isHost },
      { id: "p2", name: "Sami", color: BOMBER_COLORS[1], isReady: true, isHost: !isHost },
      { id: "p3", name: "Chloé", color: BOMBER_COLORS[2], isReady: true, isHost: false }
    ]
  };

  renderLobby();
  switchScreen("lobby");
}

// --- MISE À JOUR DE L'INTERFACE LOBBY ---
function renderLobby() {
  if (!displayRoomCode || !playerCountEl || !playersListEl) return;

  displayRoomCode.textContent = lobbyState.roomCode;
  playerCountEl.textContent = `${lobbyState.players.length} / ${lobbyState.maxPlayers}`;
  playersListEl.innerHTML = "";

  // Afficher les joueurs connectés
  lobbyState.players.forEach((player) => {
    const li = document.createElement("li");
    li.className = "player-item";
    li.innerHTML = `
      <div class="player-info">
        <span class="avatar" style="background-color: ${player.color};"></span>
        <span>${player.name} ${player.id === lobbyState.currentPlayerId ? "(Toi)" : ""}</span>
        ${player.isHost ? '<span class="host-tag">HÔTE</span>' : ""}
      </div>
      <span class="status-badge ${player.isReady ? "status-ready" : "status-waiting"}">
        ${player.isReady ? "✔ Prêt" : "En attente..."}
      </span>
    `;
    playersListEl.appendChild(li);
  });

  // Afficher les emplacements vides restants
  const emptySlots = lobbyState.maxPlayers - lobbyState.players.length;
  for (let i = 0; i < emptySlots; i++) {
    const li = document.createElement("li");
    li.className = "player-item empty";
    li.textContent = "En attente d'un joueur...";
    playersListEl.appendChild(li);
  }

  // Gestion des boutons du joueur courant
  const me = lobbyState.players.find((p) => p.id === lobbyState.currentPlayerId);
  if (me && btnToggleReady && btnStartGame) {
    btnToggleReady.textContent = me.isReady ? "Annuler Prêt" : "Prêt(e)";
    btnToggleReady.className = me.isReady ? "btn btn-secondary" : "btn btn-primary";

    // Seul l'hôte voit/active le bouton Lancer si tout le monde est prêt (min 2 joueurs)
    btnStartGame.style.display = me.isHost ? "inline-block" : "none";
    const allReady = lobbyState.players.length >= 2 && lobbyState.players.every((p) => p.isReady);
    btnStartGame.disabled = !allReady;
  }
}

// --- ÉVÉNEMENTS UTILISATEUR ---

// 1. Créer une salle depuis le menu
if (btnCreateRoom) {
  btnCreateRoom.addEventListener("click", () => {
    const enteredName = playerNameInput?.value.trim() || "";
    if (!enteredName) {
      alert("Entrez un pseudo !");
      return;
    }

    const newCode = generateRoomCode();
    enterLobby(newCode, true);
  });
}

// 2. Rejoindre une salle depuis le menu
if (btnJoinRoom && roomCodeInput) {
  btnJoinRoom.addEventListener("click", () => {
    const enteredName = playerNameInput?.value.trim() || "";
    if (!enteredName) {
      alert("Entrez un pseudo !");
      return;
    }

    const enteredCode = roomCodeInput.value.trim().toUpperCase();
    if (!enteredCode) {
      alert("Entre un code de salle.");
      return;
    }
    enterLobby(enteredCode, false);
  });
}

// 3. Copier le code de salle
if (btnCopyCode) {
  btnCopyCode.addEventListener("click", () => {
    if (!lobbyState.roomCode) return;
    navigator.clipboard?.writeText(lobbyState.roomCode);
    btnCopyCode.textContent = "✅";
    setTimeout(() => (btnCopyCode.textContent = "📋"), 1500);
  });
}

// 4. Basculer l'état "Prêt"
if (btnToggleReady) {
  btnToggleReady.addEventListener("click", () => {
    const me = lobbyState.players.find((p) => p.id === lobbyState.currentPlayerId);
    if (me) {
      me.isReady = !me.isReady;
      renderLobby();
    }
  });
}

// 5. Lancer la partie (future transition vers la phase de jeu)
if (btnStartGame) {
  btnStartGame.addEventListener("click", () => {
    alert(`Lancement de la partie dans la salle ${lobbyState.roomCode} ! (Prochaine étape : Canvas de jeu)`);
  });
}

// 6. Quitter le lobby vers le menu
if (btnLeaveLobby) {
  btnLeaveLobby.addEventListener("click", () => {
    switchScreen("menu");
  });
}

// 7. Bouton retour au menu
if (btnBackMenuImg) {
  btnBackMenuImg.addEventListener("click", () => {
    switchScreen("menu");
  });
}