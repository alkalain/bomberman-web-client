const { randomUUID } = require("node:crypto");
const { WebSocketServer } = require("ws");

function attachSocketServer(server) {
  const wss = new WebSocketServer({ server, maxPayload: 4096 });

  wss.on("connection", (socket) => {
    const connectionId = randomUUID();

    socket.on("message", (rawMessage) => {
      let message;

      try {
        message = JSON.parse(rawMessage.toString());
      } catch {
        socket.send(JSON.stringify({ type: "error", message: "JSON invalide" }));
        return;
      }

      if (message.type !== "hello" || message.protocolVersion !== 1) {
        socket.send(JSON.stringify({ type: "error", message: "Message non reconnu" }));
        return;
      }

      socket.send(JSON.stringify({ type: "welcome", connectionId }));
    });

    socket.on("error", (error) => {
      console.error("Erreur WebSocket :", error);
    });

    console.log("Client WebSocket connecté");
  });

  return wss;
}

module.exports = { attachSocketServer };