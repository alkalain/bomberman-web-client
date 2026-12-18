import { Game } from "../Game.js";
import { randomUUID } from "node:crypto";
import { Player } from "./Player.js"
import { saveCompletedMatch } from "../../db/dbManager.js";
const RECONNECT_TIMEOUT_MS = 60_000;
const RESULT_DISPLAY_MS = 5_000;

// !!! Prévoir le remplacement des couleurs et spawn par des import
//const ROOM_COLORS = ["bleu", "rose", "rouge", "jaune"];
/*const SPAWNS = [
  { x: 1, y: 1 },
  { x: 13, y: 1 },
  { x: 1, y: 11 },
  { x: 13, y: 11 },
];*/

export class Room {
    constructor(id, broadcast = () => {}, onClose = () => {},roomCode = null,){
        // room related data
        this.id = id;
        this.roomCode = roomCode;
        this.roomState = "lobby";
        this.time;

        // Player related data
        this.players = new Map();
        this.hostId = null;
        this.nbPlayers = 0;

        // Game related
        this.currentGame = new Game();
        this.simulationTimer = null;
        this.snapshotTimer = null;
        this.cleanupTimer = null;
        this.reconnectTimers = new Map();

        // Communication vers les joueurs
        this.broadcast = broadcast;
        this.onClose = onClose;
        this.closeNotified = false;

    }

    join(player) {
        /*
        allow joins only in lobby and below four players.
        Assign a random unused color, derive its spawn,
        add the player, and broadcast lobbyUpdate.
        */

        if (this.roomState !== "lobby") {
            return { ok: false, error: "MATCH_ALREADY_STARTED" };
        }

        if (this.players.size >= 4) {
            return { ok: false, error: "ROOM_FULL" };
        }

        if (this.players.has(player.id)) {
            return { ok: false, error: "INVALID_MESSAGE" };
        }

        const usedColors = new Set(
            Array.from(this.players.values(), (existingPlayer) => existingPlayer.color),
        );

        const availableColors = this.currentGame
            .getSpawnColors()
            .filter((color) => !usedColors.has(color));

        if (availableColors.length === 0) {
            return { ok: false, error: "ROOM_FULL" };
        }

        const color =
            availableColors[Math.floor(Math.random() * availableColors.length)];
        const spawn = this.currentGame.getSpawnTile(color);

        // Validate before changing the player or room state.
        if (!spawn) {
            return { ok: false, error: "NO_SPAWN_AVAILABLE" };
        }

        player.color = color;
        player.spawn = spawn;
        player.connectionStatus = "connected";

        if (this.hostId === null) {
            this.hostId = player.id;
        }

        this.players.set(player.id, player);
        this.nbPlayers = this.players.size;

        this.broadcast(this.id, {
            type: "lobbyUpdate",
            players: this.getLobbySnapshot(),
        });

        return { ok: true, player };
    }

    getLobbySnapshot() {
        return {
            roomId: this.id,
            roomCode: this.roomCode,
            hostId: this.hostId,
            players: Array.from(this.players.values()).map((player) => ({
                id: player.id,
                color: player.color,
                spawn: player.spawn,
                connectionStatus: player.connectionStatus,
            })),
        };
    }

    setPlayerInput(playerId, input) {
        if (this.roomState !== "playing") {
            return { ok: false, error: "MATCH_NOT_RUNNING" };
        }

        return this.currentGame.setInput(playerId, input);
    }

    placePlayerBomb(playerId) {
        if (this.roomState !== "playing") {
            return { ok: false, error: "MATCH_NOT_RUNNING" };
        }

        return this.currentGame.placeBomb(playerId);
    }


    start(hostId){
        /*
        accept startMatch only from the host, only in lobby,
        and only with at least two connected players.
        Create the authoritative Game and broadcast gameStarted.
        */

        if (this.roomState !== "lobby") {
            return { ok: false, error: "MATCH_ALREADY_STARTED" };
        }

        if (hostId !== this.hostId) {
            return { ok: false, error: "NOT_HOST" };
        }

        const connectedCount = Array.from(this.players.values()).filter(
            (player) => player.connectionStatus === "connected",
        ).length;

        if (connectedCount < 2) {
            return { ok: false, error: "NOT_ENOUGH_PLAYERS" };
        }

        this.currentGame.setPlayers([...this.players.values()]);
        this.roomState = "playing";

        this.broadcast(this.id, {
            type: "gameStarted",
            roomId: this.id,
            ...this.currentGame.getSnapshot(),
        });

        this.runningMatch();
        return { ok: true };

    }

    runningMatch(){
        /*
        start the fixed-rate room loop.
        On each tick, ask Game to update;
        broadcast snapshots at the chosen snapshot rate.
        */

        if (this.simulationTimer !== null) return;

        let lastTick = Date.now();
        let lastSnapshot = 0;

        this.simulationTimer = setInterval(() => {
            if (this.roomState !== "playing") return;

            const now = Date.now();
            const deltaMs = now - lastTick;
            lastTick = now;

            const result = this.currentGame.update(deltaMs);

            if (result?.winnerId !== undefined) {
            this.finishCleanUp(result);
            return;
            }

            if (now - lastSnapshot >= 100) {
            lastSnapshot = now;

            this.broadcast(this.id, {
                type: "snapshot",
                tick: this.currentGame.tick,
                ...this.currentGame.getSnapshot(),
            });
            }
        }, 1000 / 60);
    }

    removeLobbyPlayer(playerId) {
        if (this.roomState !== "lobby") return false;

        const removed = this.players.delete(playerId);
        if (!removed) return false;

        this.nbPlayers = this.players.size;

        if (this.hostId === playerId) {
            this.hostId = this.players.keys().next().value ?? null;
        }

        if (this.players.size === 0) {
            this.close();
            return true;
        }

        this.broadcast(this.id, {
            type: "lobbyUpdate",
            players: this.getLobbySnapshot(),
        });

        return true;
    }

    /**
     * Disconnect a player from the room, allowing them to reconnect within a timeout.
     * @param {*} playerId 
     * @returns 
     */
    disconnect(playerId) {
        const player = this.players.get(playerId);
        if (!player) {
            return { ok: false, error: "INVALID_PLAYER" };
        }

        // A second close/disconnect event must not create another token.
        if (this.reconnectTimers.has(playerId)) {
            return {
                ok: true,
                reconnectToken: player.reconnectToken,
            };
        }

        player.connectionStatus = "disconnected";

        const reconnectToken = player.reconnectToken;
        if (typeof reconnectToken !== "string" || reconnectToken.length === 0) {
            return { ok: false, error: "INVALID_RECONNECT_TOKEN" };
        }

        this.currentGame?.setConnected(playerId, false);

        let timer;
        timer = setTimeout(() => {
            if (this.reconnectTimers.get(playerId) !== timer) return;
            this.reconnectTimers.delete(playerId);

            if (
                player.connectionStatus !== "disconnected" ||
                player.reconnectToken !== reconnectToken
            ) {
                return;
            }

            if (this.roomState === "playing") {
                this.currentGame.eliminatePlayer(playerId);
                const result = this.currentGame.getWinner();
                if (result) this.finishCleanUp(result);
                return;
            }

            if (this.roomState === "lobby") {
                this.removeLobbyPlayer(playerId);
            }
        }, RECONNECT_TIMEOUT_MS);

        this.reconnectTimers.set(playerId, timer);

        return {
            ok: true,
            player,
            reconnectToken,
        };
    }

    /**
     * Resume a disconnected player if they provide the correct reconnect token.
     * @param {*} playerId 
     * @param {*} socket 
     * @param {*} reconnectToken 
     * @returns 
     */
    resume(playerId, socket, reconnectToken) {
        const player = this.players.get(playerId);
        const timer = this.reconnectTimers.get(playerId);

        if (
            !player ||
            !timer ||
            player.connectionStatus !== "disconnected" ||
            player.reconnectToken !== reconnectToken
        ) {
            return { ok: false, error: "INVALID_RECONNECT_TOKEN" };
        }

        clearTimeout(timer);
        this.reconnectTimers.delete(playerId);

        const newReconnectToken = randomUUID();

        player.socket = socket;
        player.connectionStatus = "connected";
        player.reconnectToken = newReconnectToken;

        if (this.roomState === "playing") {
            this.currentGame.setConnected(playerId, true);
        } else if (this.roomState === "lobby") {
            this.broadcast(this.id, {
                type: "lobbyUpdate",
                players: this.getLobbySnapshot(),
            });
        }

        return {
            ok: true,
            player,
            reconnectToken: newReconnectToken,
        };
    }

    async finishCleanUp(result) {
        if (this.roomState === "finished" || this.roomState === "closed") {
            return false;
        }
        if (!result || !Object.hasOwn(result, "winnerId")) {
            throw new TypeError("A valid match result is required");
        }

        this.roomState = "finished";
        this.clearTimers();

        // 1. On prévient immédiatement les joueurs que la partie est finie
        this.broadcast(this.id, {
            type: "matchFinished",
            result,
        });

        // 2. On programme la fermeture de la room
        this.cleanupTimer = setTimeout(() => this.close(), RESULT_DISPLAY_MS);

        // 3. On sauvegarde la partie dans MongoDB Atlas en arrière-plan
        try {
            await saveCompletedMatch({
                roomId: this.id,
                result,
                elapsedMs: this.currentGame.elapsedMs,
                tick: this.currentGame.tick,
                participants: [...this.currentGame.players.values()].map((p) => ({
                    socketPlayerId: p.id,
                    username: p.username ?? p.id,
                    color: p.color,
                    alive: p.alive,
                    survivalMs: this.currentGame.elapsedMs,
                    kills: p.kills ?? 0,
                })),
            });
        } catch (err) {
            console.error(`Erreur sauvegarde BDD pour la room ${this.id} :`, err);
        }

        return true;
    }

    close() {
        if (this.closeNotified) return false;

        this.roomState = "closed";
        this.clearTimers();
        this.closeNotified = true;

        this.broadcast(this.id, {
            type: "roomClosed",
            roomId: this.id,
            reason: "ROOM_CLOSED",
        });

        this.onClose(this.id, this);
        return true;
    }

    clearTimers() {
        if (this.simulationTimer !== null) {
            clearInterval(this.simulationTimer);
            this.simulationTimer = null;
        }

        if (this.snapshotTimer !== null) {
            clearInterval(this.snapshotTimer);
            this.snapshotTimer = null;
        }

        if (this.cleanupTimer !== null) {
            clearTimeout(this.cleanupTimer);
            this.cleanupTimer = null;
        }

        for (const timer of this.reconnectTimers.values()) {
            clearTimeout(timer);
        }
        this.reconnectTimers.clear();
    }
}