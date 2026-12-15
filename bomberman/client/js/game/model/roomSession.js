import { connectSocket } from "../../socket.js";

export const gameSocket = connectSocket();

export const roomSession = {
  roomId: null,
  playerId: null,
  reconnectToken: null,
};

export function saveRoomSession(message) {
  roomSession.roomId = message.roomId;
  roomSession.playerId = message.playerId;
  roomSession.reconnectToken = message.reconnectToken;
}