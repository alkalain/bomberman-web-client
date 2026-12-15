import { User } from "./models/User.js";
import { Match } from "./models/Match.js";

/**
 * Récupère un joueur par son pseudo ou le crée s'il n'existe pas encore.
 */
export async function findOrCreateUser(username) {
  let user = await User.findOne({ username });
  if (!user) {
    user = await User.create({ username });
  }
  return user;
}

/**
 * Enregistre une partie terminée et met à jour les statistiques de tous les participants.
 */
export async function saveCompletedMatch({
  roomId,
  result,
  elapsedMs,
  tick,
  participants,
}) {
  const match = await Match.create({
    roomId,
    winnerSocketId: result.winnerId ?? null,
    winnerColor: result.winnerColor ?? null,
    reason: result.reason,
    durationMs: elapsedMs,
    totalTicks: tick,
    participants,
  });

  // Mise à jour atomique des statistiques de chaque joueur
  const bulkOps = participants.map((p) => {
    const isDraw = result.winnerId === null;
    const isWinner = !isDraw && p.socketPlayerId === result.winnerId;

    return {
      updateOne: {
        filter: { username: p.username },
        update: {
          $inc: {
            "stats.gamesPlayed": 1,
            "stats.wins": isWinner ? 1 : 0,
            "stats.losses": !isWinner && !isDraw ? 1 : 0,
            "stats.draws": isDraw ? 1 : 0,
            "stats.totalKills": p.kills ?? 0,
            "stats.totalDeaths": p.alive ? 0 : 1,
            "stats.totalSurvivalMs": p.survivalMs ?? elapsedMs,
          },
        },
        upsert: true,
      },
    };
  });

  if (bulkOps.length > 0) {
    await User.bulkWrite(bulkOps);
  }

  return match;
}

/**
 * Retourne le classement des meilleurs joueurs (Top N).
 */
export async function getLeaderboard(limit = 10) {
  return User.find()
    .sort({ "stats.wins": -1, "stats.totalKills": -1 })
    .limit(limit)
    .select("username stats -_id")
    .lean();
}

/**
 * Retourne les dernières parties d'un joueur donné.
 */
export async function getPlayerMatchHistory(username, limit = 10) {
  return Match.find({ "participants.username": username })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}