import { WebSocket, WebSocketServer } from "ws";
import { GameManager } from "../game/GameManager.js";

export function attachSocketServer(server) {
  const roomSockets = new Map();
  const socketSessions = new WeakMap();

  function send(socket, message) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }

  function sendError(socket, error) {
    send(socket, { type: "error", error });
  }

  function trackSocket(socket, roomId, playerId) {
    socketSessions.set(socket, { roomId, playerId });

    let sockets = roomSockets.get(roomId);
    if (!sockets) {
      sockets = new Set();
      roomSockets.set(roomId, sockets);
    }
    sockets.add(socket);
  }

  const gameManager = new GameManager({
    broadcast(roomId, message) {
      for (const socket of roomSockets.get(roomId) ?? []) {
        send(socket, message);
      }
    },
  });

  const wss = new WebSocketServer({ server });

  wss.on("connection", (socket) => {
    socket.on("message", (rawMessage) => {
      let message;

      try {
        message = JSON.parse(rawMessage.toString());
      } catch {
        sendError(socket, "INVALID_JSON");
        return;
      }

      if (!message || typeof message.type !== "string") {
        sendError(socket, "INVALID_MESSAGE");
        return;
      }

      if (message.type === "createRoom") {
        if (socketSessions.has(socket)) {
          sendError(socket, "ALREADY_IN_ROOM");
          return;
        }

        const result = gameManager.createRoom(socket);
        if (!result.ok) {
          sendError(socket, result.error);
          return;
        }

        trackSocket(socket, result.roomId, result.playerId);
        send(socket, { type: "roomCreated", ...result });
        return;
      }

      if (message.type === "joinRoom") {
      if (socketSessions.has(socket)) {
        sendError(socket, "ALREADY_IN_ROOM");
        return;
      }

      const result = gameManager.joinRoom(
        message.roomCode ?? message.roomId,
        socket,
      );

      if (!result.ok) {
        sendError(socket, result.error);
        return;
      }

      trackSocket(socket, result.roomId, result.playerId);
      send(socket, { type: "roomJoined", ...result });
      return;
    }

      if (message.type === "resumeRoom") {
        if (socketSessions.has(socket)) {
          sendError(socket, "ALREADY_IN_ROOM");
          return;
        }

        const result = gameManager.resumePlayer(
          message.roomId,
          message.playerId,
          socket,
          message.reconnectToken,
        );

        if (!result.ok) {
          sendError(socket, result.error);
          return;
        }

        trackSocket(socket, message.roomId, message.playerId);
        send(socket, {
          type: "roomResumed",
          roomId: message.roomId,
          playerId: message.playerId,
          reconnectToken: result.reconnectToken,
        });
        return;
      }

      const session = socketSessions.get(socket);
      if (!session) {
        sendError(socket, "NOT_IN_ROOM");
        return;
      }

      if (message.type === "startMatch") {
        const result = gameManager.startRoom(
          session.roomId,
          session.playerId,
        );
        if (!result.ok) sendError(socket, result.error);
        return;
      }

      const roomResult = gameManager.getRoom(session.roomId);
      if (!roomResult.ok) {
        sendError(socket, roomResult.error);
        return;
      }

      if (message.type === "playerInput") {
        const result = roomResult.room.setPlayerInput(
          session.playerId,
          message.input,
        );
        if (!result.ok) sendError(socket, result.error);
        return;
      }

      if (message.type === "placeBomb") {
        const result = roomResult.room.placePlayerBomb(session.playerId);
        if (!result.ok) sendError(socket, result.error);
        return;
      }

      sendError(socket, "UNKNOWN_MESSAGE_TYPE");
    });

    socket.on("close", () => {
      const session = socketSessions.get(socket);
      if (!session) return;

      roomSockets.get(session.roomId)?.delete(socket);
      if (roomSockets.get(session.roomId)?.size === 0) {
        roomSockets.delete(session.roomId);
      }

      gameManager.disconnectPlayer(session.roomId, session.playerId);
    });

    socket.on("error", (error) => {
      console.error("WebSocket error:", error);
    });
  });

  return wss;
}