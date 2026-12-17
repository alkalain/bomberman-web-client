import { connectSocket } from "../../socket.js";

export const gameSocket = connectSocket();

const STORAGE_KEY = "bomberman.roomSession";

export const roomSession = {
  roomId: null,
  roomCode: null,
  playerId: null,
  reconnectToken: null,
};

export function loadRoomSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (!saved || typeof saved !== "object") return;

    roomSession.roomId = saved.roomId ?? null;
    roomSession.roomCode = saved.roomCode ?? null;
    roomSession.playerId = saved.playerId ?? null;
    roomSession.reconnectToken = saved.reconnectToken ?? null;
  } catch {
    clearRoomSession();
  }
}

export function saveRoomSession(message) {
  roomSession.roomId = message.roomId ?? roomSession.roomId;
  roomSession.roomCode = message.roomCode ?? roomSession.roomCode;
  roomSession.playerId = message.playerId ?? roomSession.playerId;
  roomSession.reconnectToken =
    message.reconnectToken ?? roomSession.reconnectToken;

  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(roomSession));
}

export function clearRoomSession() {
  roomSession.roomId = null;
  roomSession.roomCode = null;
  roomSession.playerId = null;
  roomSession.reconnectToken = null;
  sessionStorage.removeItem(STORAGE_KEY);
}

loadRoomSession();