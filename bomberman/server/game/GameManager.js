import { randomInt, randomUUID } from "node:crypto";
import { Room } from "./model/Room.js";
import { Player } from "./model/Player.js";

const ROOM_CODE_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 4;
const ROOM_CODE_MAX_ATTEMPTS = 100;

export class GameManager {
  constructor({ broadcast = () => {} } = {}) {
    if (typeof broadcast !== "function") {
      throw new TypeError("broadcast must be a function");
    }

    this.rooms = new Map();
    this.roomCodes = new Map();
    this.broadcast = broadcast;
  }

  generateRoomCode() {
    for (let attempt = 0; attempt < ROOM_CODE_MAX_ATTEMPTS; attempt++) {
      let code = "";

      for (let index = 0; index < ROOM_CODE_LENGTH; index++) {
        const characterIndex = randomInt(ROOM_CODE_CHARACTERS.length);
        code += ROOM_CODE_CHARACTERS[characterIndex];
      }

      if (!this.roomCodes.has(code)) {
        return code;
      }
    }

    return null;
  }

  createRoom(socket) {
    if (!socket) {
      return { ok: false, error: "INVALID_SOCKET" };
    }

    const roomCode = this.generateRoomCode();
    if (!roomCode) {
      return { ok: false, error: "ROOM_CODE_GENERATION_FAILED" };
    }

    const roomId = randomUUID();
    const room = new Room(
      roomId,
      this.broadcast,
      (closedRoomId, closedRoom) =>
        this.removeRoom(closedRoomId, closedRoom),
      roomCode,
    );

    this.rooms.set(roomId, room);
    this.roomCodes.set(roomCode, roomId);

    const player = new Player(randomUUID(), socket, roomId);
    player.reconnectToken = randomUUID();
    const joined = room.join(player);

    if (!joined.ok) {
      room.close();
      return joined;
    }

    return {
      ok: true,
      roomId,
      roomCode,
      playerId: player.id,
      reconnectToken: player.reconnectToken,
      lobby: room.getLobbySnapshot(),
    };
  }

  joinRoom(roomCodeOrId, socket) {
    if (typeof roomCodeOrId !== "string" || roomCodeOrId.trim() === "") {
      return { ok: false, error: "INVALID_ROOM_ID" };
    }
    if (!socket) {
      return { ok: false, error: "INVALID_SOCKET" };
    }

    const value = roomCodeOrId.trim();

    // Keep UUID joining compatible, but also resolve the short code.
    const roomId =
      this.rooms.has(value)
        ? value
        : this.roomCodes.get(value.toUpperCase());

    if (!roomId) {
      return { ok: false, error: "ROOM_NOT_FOUND" };
    }

    const room = this.rooms.get(roomId);
    if (!room || room.roomState === "closed") {
      return { ok: false, error: "ROOM_NOT_FOUND" };
    }

    const player = new Player(randomUUID(), socket, roomId);
    player.reconnectToken = randomUUID();
    const joined = room.join(player);

    if (!joined.ok) return joined;

    return {
      ok: true,
      roomId,
      roomCode: room.roomCode,
      playerId: player.id,
      reconnectToken: player.reconnectToken,
      lobby: room.getLobbySnapshot(),
    };
  }

  startRoom(roomId, playerId) {
    const room = this.getRoom(roomId);
    if (!room.ok) return room;
    if (typeof playerId !== "string" || playerId.length === 0) {
      return { ok: false, error: "INVALID_PLAYER_ID" };
    }

    return room.room.start(playerId);
  }

  disconnectPlayer(roomId, playerId) {
    const room = this.getRoom(roomId);
    if (!room.ok) return room;
    if (typeof playerId !== "string" || playerId.length === 0) {
      return { ok: false, error: "INVALID_PLAYER_ID" };
    }

    return room.room.disconnect(playerId);
  }

  resumePlayer(roomId, playerId, socket, reconnectToken) {
    const room = this.getRoom(roomId);
    if (!room.ok) return room;
    if (typeof playerId !== "string" || playerId.length === 0) {
      return { ok: false, error: "INVALID_PLAYER_ID" };
    }
    if (!socket) {
      return { ok: false, error: "INVALID_SOCKET" };
    }
    if (typeof reconnectToken !== "string" || reconnectToken.length === 0) {
      return { ok: false, error: "INVALID_RECONNECT_TOKEN" };
    }

    return room.room.resume(playerId, socket, reconnectToken);
  }

  removeRoom(roomId, roomInstance) {
    if (this.rooms.get(roomId) !== roomInstance) return false;

    this.rooms.delete(roomId);

    if (
      roomInstance.roomCode &&
      this.roomCodes.get(roomInstance.roomCode) === roomId
    ) {
      this.roomCodes.delete(roomInstance.roomCode);
    }

    return true;
  }

  getRoom(roomId) {
    if (typeof roomId !== "string" || roomId.trim() === "") {
      return { ok: false, error: "INVALID_ROOM_ID" };
    }

    const room = this.rooms.get(roomId);
    if (!room || room.roomState === "closed") {
      return { ok: false, error: "ROOM_NOT_FOUND" };
    }

    return { ok: true, room };
  }
}