import { randomUUID } from "node:crypto";
import { Room } from "./model/Room.js";
import { Player } from "./model/Player.js";

export class GameManager {
  constructor({ broadcast = () => {} } = {}) {
    if (typeof broadcast !== "function") {
      throw new TypeError("broadcast must be a function");
    }

    this.rooms = new Map();
    this.broadcast = broadcast;
  }

  createRoom(socket) {
    if (!socket) {
      return { ok: false, error: "INVALID_SOCKET" };
    }

    const roomId = randomUUID();
    const room = new Room(
      roomId,
      this.broadcast,
      (closedRoomId, closedRoom) =>
        this.removeRoom(closedRoomId, closedRoom),
    );

    // Store it before joining so lobby broadcasts can find this room.
    this.rooms.set(roomId, room);

    const player = new Player(randomUUID(), socket, roomId);
    const joined = room.join(player);
    player.reconnectToken = randomUUID();

    if (!joined.ok) {
      room.close();
      return joined;
    }

    return {
      ok: true,
      roomId,
      playerId: player.id,
      reconnectToken: player.reconnectToken,
      lobby: room.getLobbySnapshot(),
    };
  }

  joinRoom(roomId, socket) {
    if (typeof roomId !== "string" || roomId.trim() === "") {
      return { ok: false, error: "INVALID_ROOM_ID" };
    }
    if (!socket) {
      return { ok: false, error: "INVALID_SOCKET" };
    }

    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, error: "ROOM_NOT_FOUND" };
    }

    const player = new Player(randomUUID(), socket, roomId);
    const joined = room.join(player);
    player.reconnectToken = randomUUID();

    if (!joined.ok) return joined;

    return {
      ok: true,
      roomId,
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