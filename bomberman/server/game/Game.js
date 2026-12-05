import { GameMap } from "./model/map.js";

export class Game {
  constructor() {
    this.map = new GameMap();
    this.players = new Map();
    this.tick = 0;
    this.elapsedMs = 0;
    this.started = false;
    this.result = null;
  }

  getSpawnColors() {
    return [...new Set(this.map.spawnByTile.values())];
  }

  getSpawnTile(color) {
    for (const [key, spawnColor] of this.map.spawnByTile) {
      if (spawnColor === color) {
        const [x, y] = key.split(",").map(Number);
        return { x, y };
      }
    }

    return null;
  }

  setPlayers(roomPlayers) {
    if (this.started) {
      throw new Error("Cannot replace players after the game has started");
    }

    const players = new Map();

    for (const player of roomPlayers) {
      if (players.has(player.id)) {
        throw new Error(`Duplicate player id: ${player.id}`);
      }

      const spawn = player.spawn ?? this.getSpawnTile(player.color);
      if (!spawn) {
        throw new Error(`No spawn available for player ${player.id}`);
      }

      players.set(player.id, {
        id: player.id,
        color: player.color,
        x: spawn.x * this.map.tileSize,
        y: spawn.y * this.map.tileSize,
        alive: true,
        connected: player.connectionStatus === "connected",
      });
    }

    if (players.size < 2) {
      throw new Error("A game requires at least two players");
    }

    this.players = players;
    this.started = true;
  }

  update(deltaMs) {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new RangeError("deltaMs must be a non-negative finite number");
    }
    if (!this.started) {
      throw new Error("Cannot update a game before players are set");
    }
    if (this.result) return this.result;

    this.tick += 1;
    this.elapsedMs += deltaMs;

    return this.getWinner();
  }

  setConnected(playerId, connected) {
    const player = this.players.get(playerId);
    if (!player) return false;

    player.connected = Boolean(connected);
    return true;
  }

  eliminatePlayer(playerId) {
    const player = this.players.get(playerId);
    if (!player || !player.alive) return false;

    player.alive = false;
    return true;
  }

  getWinner() {
    if (!this.started || this.result) return this.result;

    const alivePlayers = [...this.players.values()].filter(
      (player) => player.alive,
    );

    if (alivePlayers.length > 1) return null;

    this.result =
      alivePlayers.length === 1
        ? {
            winnerId: alivePlayers[0].id,
            winnerColor: alivePlayers[0].color,
            tick: this.tick,
            reason: "last_player_alive",
          }
        : {
            winnerId: null,
            winnerColor: null,
            tick: this.tick,
            reason: "no_players_alive",
          };

    return this.result;
  }

  getSnapshot() {
    return {
      tick: this.tick,
      elapsedMs: this.elapsedMs,
      map: this.map.getSnapshot(),
      players: [...this.players.values()].map(
        ({ id, color, x, y, alive, connected }) => ({
          id,
          color,
          x,
          y,
          alive,
          connected,
        }),
      ),
    };
  }
}