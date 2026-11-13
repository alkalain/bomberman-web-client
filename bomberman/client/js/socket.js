export function connectSocket() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${location.host}`);

  socket.addEventListener("open", () => {
    console.info("WebSocket connecté");
    socket.send(JSON.stringify({ type: "hello", protocolVersion: 1 }));
  });

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);

    if (message.type === "welcome") {
      console.info("Réponse du serveur :", message);
    } else if (message.type === "error") {
      console.error("Erreur serveur :", message.message);
    }
  });

  socket.addEventListener("error", (event) => {
    console.error("Erreur de connexion WebSocket :", event);
  });

  socket.addEventListener("close", () => {
    console.info("WebSocket déconnecté");
  });

  return socket;
}