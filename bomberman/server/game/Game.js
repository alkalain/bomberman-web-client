import { GameMap } from "./model/map.js";
import { Bomb } from "./model/entities/Bomb.js";

const PLAYER_SPEED = 180;
const MAX_MOVEMENT_DELTA_MS = 50;
const HITBOX_OFFSET = 8;
const HITBOX_SIZE = 24;
const INPUT_DIRECTIONS = ["up", "down", "left", "right"];

const BOMB_COOLDOWN_MS = 2000;
const MAX_BOMBS_PER_PLAYER = 10;
const PLAYER_CENTER_OFFSET = HITBOX_OFFSET + HITBOX_SIZE / 2;

const ANIMATION_FRAME_MS = (1000 / 60) * 10;

function emptyInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
  };
}

export class Game {
  constructor() {
    this.map = new GameMap();
    this.players = new Map();
    this.inputs = new Map();
    this.tick = 0;
    this.elapsedMs = 0;
    this.deathCounter = 0;
    this.started = false;
    this.result = null;
    this.bombs = [];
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
    const inputs = new Map();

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
        username: player.username ?? null,
        color: player.color,
        x: spawn.x * this.map.tileSize,
        y: spawn.y * this.map.tileSize,
        direction: "bas",
        frame: 0,
        animationElapsedMs: 0,
        alive: true,
        deathOrder: null,
        survivalMs: null,
        kills: 0,
        connected: player.connectionStatus === "connected",
        bombsRemaining: MAX_BOMBS_PER_PLAYER,
        lastBombAt: -Infinity,
      });

      inputs.set(player.id, emptyInput());
    }

    if (players.size < 2) {
      throw new Error("A game requires at least two players");
    }

    this.players = players;
    this.inputs = inputs;
    this.started = true;
  }

  setInput(playerId, input) {
    if (!this.started) {
      return { ok: false, error: "MATCH_NOT_RUNNING" };
    }

    const player = this.players.get(playerId);
    if (!player || !player.alive || !player.connected) {
      return { ok: false, error: "PLAYER_NOT_AVAILABLE" };
    }

    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return { ok: false, error: "INVALID_INPUT" };
    }

    for (const direction of INPUT_DIRECTIONS) {
      if (
        Object.hasOwn(input, direction) &&
        typeof input[direction] !== "boolean"
      ) {
        return { ok: false, error: "INVALID_INPUT" };
      }
    }

    this.inputs.set(playerId, {
      up: input.up === true,
      down: input.down === true,
      left: input.left === true,
      right: input.right === true,
    });

    return { ok: true };
  }

  update(deltaMs) {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new RangeError("deltaMs must be a non-negative finite number");
    }
    if (!this.started) {
      throw new Error("Cannot update a game before players are set");
    }
    if (this.result) return this.result;

    this.movePlayers(Math.min(deltaMs, MAX_MOVEMENT_DELTA_MS));
    this.updateBombs(Date.now());

    this.tick += 1;
    this.elapsedMs += deltaMs;

    return this.getWinner();
  }

  movePlayers(deltaMs) {
    const distance = PLAYER_SPEED * (deltaMs / 1000);

    for (const player of this.players.values()) {
      if (!player.alive || !player.connected) continue;

      const input = this.inputs.get(player.id) ?? emptyInput();
      let direction = null;
      let nextX = player.x;
      let nextY = player.y;

      if (input.right) {
        direction = "droite";
        nextX += distance;
      } else if (input.left) {
        direction = "gauche";
        nextX -= distance;
      } else if (input.up) {
        direction = "haut";
        nextY -= distance;
      } else if (input.down) {
        direction = "bas";
        nextY += distance;
      }

      if (!direction) {
        player.frame = 0;
        player.animationElapsedMs = 0;
        continue;
      }

      if (player.direction !== direction) {
        player.direction = direction;
        player.frame = 0;
        player.animationElapsedMs = 0;
      }

      const oldX = player.x;
      const oldY = player.y;

      if (this.canOccupy(nextX, nextY)) {
        player.x = nextX;
        player.y = nextY;
      }

      const moved = player.x !== oldX || player.y !== oldY;

      if (moved) {
        player.animationElapsedMs += deltaMs;

        while (player.animationElapsedMs >= ANIMATION_FRAME_MS) {
          player.animationElapsedMs -= ANIMATION_FRAME_MS;
          player.frame = (player.frame + 1) % 2;
        }
      } else {
        player.frame = 0;
        player.animationElapsedMs = 0;
      }
    }
  }

  canOccupy(x, y) {
    const left = x + HITBOX_OFFSET;
    const right = left + HITBOX_SIZE - 1;
    const top = y + HITBOX_OFFSET;
    const bottom = top + HITBOX_SIZE - 1;

    const corners = [
      [left, top],
      [right, top],
      [left, bottom],
      [right, bottom],
    ];

    return corners.every(([pixelX, pixelY]) => {
      const col = Math.floor(pixelX / this.map.tileSize);
      const row = Math.floor(pixelY / this.map.tileSize);

      if (this.map.getTileAt(col, row) !== 0) return false;

      return !this.bombs.some(
        (bomb) =>
          bomb.solide &&
          bomb.etat !== "explosion" &&
          bomb.col === col &&
          bomb.row === row,
      );
    });
  }

  placeBomb(playerId) {
    if (!this.started) {
      return { ok: false, error: "MATCH_NOT_RUNNING" };
    }

    const player = this.players.get(playerId);
    if (!player || !player.alive || !player.connected) {
      return { ok: false, error: "PLAYER_NOT_AVAILABLE" };
    }

    if (player.bombsRemaining <= 0) {
      return { ok: false, error: "NO_BOMBS_REMAINING" };
    }

    const now = Date.now();
    if (now - player.lastBombAt < BOMB_COOLDOWN_MS) {
      return { ok: false, error: "BOMB_COOLDOWN" };
    }

    const col = Math.floor(
      (player.x + PLAYER_CENTER_OFFSET) / this.map.tileSize,
    );
    const row = Math.floor(
      (player.y + PLAYER_CENTER_OFFSET) / this.map.tileSize,
    );

    if (this.map.getTileAt(col, row) !== 0) {
      return { ok: false, error: "INVALID_BOMB_POSITION" };
    }

    if (this.bombs.some((bomb) => bomb.col === col && bomb.row === row)) {
      return { ok: false, error: "BOMB_ALREADY_THERE" };
    }

    this.bombs.push(new Bomb(col, row, now, this.map, playerId));
    player.bombsRemaining -= 1;
    player.lastBombAt = now;

    return { ok: true };
  }

  updateBombs(now) {
    for (const bomb of this.bombs) {
      const owner = this.players.get(bomb.owner);

      if (
        !bomb.solide &&
        bomb.etat !== "explosion" &&
        (!owner ||
          !owner.alive ||
          !owner.connected ||
          !this.playerOverlapsTile(owner, bomb.col, bomb.row))
      ) {
        bomb.solide = true;
      }

      if (bomb.update(now)) {
        this.applyExplosionDamage(bomb.cases, bomb.owner);
      }
    }

    this.bombs = this.bombs.filter((bomb) => !bomb.estTerminee(now));
  }

  playerOverlapsTile(player, col, row) {
    const tileLeft = col * this.map.tileSize;
    const tileTop = row * this.map.tileSize;
    const tileRight = tileLeft + this.map.tileSize;
    const tileBottom = tileTop + this.map.tileSize;

    const left = player.x + HITBOX_OFFSET;
    const top = player.y + HITBOX_OFFSET;
    const right = left + HITBOX_SIZE;
    const bottom = top + HITBOX_SIZE;

    return (
      left < tileRight &&
      right > tileLeft &&
      top < tileBottom &&
      bottom > tileTop
    );
  }

  markPlayerEliminated(player, killerId = null) {
    if (!player || !player.alive) return false;

    player.alive = false;
    this.deathCounter += 1;
    player.deathOrder = this.deathCounter;
    player.survivalMs = this.elapsedMs;
    this.inputs.set(player.id, emptyInput());

    if (killerId && killerId !== player.id) {
      const killer = this.players.get(killerId);
      if (killer) killer.kills += 1;
    }

    return true;
  }

  applyExplosionDamage(cases, ownerId = null) {
    const hitTiles = new Set(cases.map(({ col, row }) => `${col},${row}`));

    for (const player of this.players.values()) {
      if (!player.alive) continue;

      const col = Math.floor(
        (player.x + PLAYER_CENTER_OFFSET) / this.map.tileSize,
      );
      const row = Math.floor(
        (player.y + PLAYER_CENTER_OFFSET) / this.map.tileSize,
      );

      if (hitTiles.has(`${col},${row}`)) {
        this.markPlayerEliminated(player, ownerId);
      }
    }
  }

  setConnected(playerId, connected) {
    const player = this.players.get(playerId);
    if (!player) return false;

    player.connected = Boolean(connected);

    if (!player.connected) {
      this.inputs.set(playerId, emptyInput());
    }

    return true;
  }

  eliminatePlayer(playerId) {
    return this.markPlayerEliminated(this.players.get(playerId));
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

  getMatchSummary() {
    const result = this.result ?? this.getWinner();

    return {
      winnerId: result?.winnerId ?? null,
      winnerColor: result?.winnerColor ?? null,
      reason: result?.reason ?? "no_players_alive",
      durationMs: this.elapsedMs,
      totalTicks: this.tick,
      players: [...this.players.values()].map((player) => ({
        id: player.id,
        username: player.username ?? `invite-${String(player.id).slice(0, 8)}`,
        color: player.color,
        alive: player.alive,
        deathOrder: player.deathOrder,
        survivalMs: player.alive
          ? this.elapsedMs
          : (player.survivalMs ?? this.elapsedMs),
        kills: player.kills,
      })),
    };
  }

  getSnapshot() {
    return {
      tick: this.tick,
      elapsedMs: this.elapsedMs,
      map: this.map.getSnapshot(),
      players: [...this.players.values()].map(
        ({ id, color, x, y, direction, frame, alive, connected, bombsRemaining }) => ({
          id,
          color,
          x,
          y,
          direction,
          frame,
          alive,
          connected,
          bombsRemaining,
        }),
      ),
      bombs: this.bombs.map(({ col, row, etat, cases }) => ({
        col,
        row,
        etat,
        cases: cases.map(({ col: caseCol, row: caseRow }) => ({
          col: caseCol,
          row: caseRow,
        })),
      })),
    };
  }
}