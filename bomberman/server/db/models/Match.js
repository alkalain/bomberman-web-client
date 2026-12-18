import mongoose from "mongoose";

const participantSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    socketPlayerId: {
      type: String,
      required: true, // Correspond à player.id dans Room.js / Game.js
    },
    username: {
      type: String,
      required: true,
    },
    color: {
      type: String,
      enum: ["bleu", "rose", "rouge", "jaune"],
      required: true,
    },
    alive: {
      type: Boolean,
      required: true, // État final vivant/mort issu de Game.js
    },
    deathOrder: {
      type: Number,
      default: null, // 1 = mort en premier, 2 = en deuxième, etc.
    },
    survivalMs: {
      type: Number,
      default: 0, // Temps survécu sur la base de Game.elapsedMs
    },
    kills: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      index: true,
    },
    winnerSocketId: {
      type: String,
      default: null, // Correspond à result.winnerId dans Game.getWinner()
    },
    winnerColor: {
      type: String,
      enum: ["bleu", "rose", "rouge", "jaune", null],
      default: null, // Correspond à result.winnerColor
    },
    reason: {
      type: String,
      enum: ["last_player_alive", "no_players_alive", "time_up"],
      required: true, // Correspond à result.reason dans Game.getWinner()
    },
    durationMs: {
      type: Number,
      required: true, // Valeur finale de Game.elapsedMs
    },
    totalTicks: {
      type: Number,
      required: true, // Valeur finale de Game.tick
    },
    participants: {
      type: [participantSchema],
      validate: [(arr) => arr.length >= 2, "Une partie doit avoir au moins 2 joueurs."],
    },
  },
  {
    timestamps: true,
  }
);

export const Match = mongoose.model("Match", matchSchema);