import "dotenv/config";
import mongoose from "mongoose";
import { connecterBDD } from "./connexion.js";
import {
  findOrCreateUser,
  saveCompletedMatch,
  getLeaderboard,
  getPlayerMatchHistory,
} from "./dbManager.js";

async function testerBDD() {
  try {
    // 1. Test de connexion à Atlas
    await connecterBDD();

    // 2. Test création / récupération des joueurs
    const j1 = await findOrCreateUser("AdrienTest");
    const j2 = await findOrCreateUser("JoueurTest2");
    console.log("1. Joueurs créés/récupérés :", j1.username, "et", j2.username);

    // 3. Simulation d'une fin de partie (comme le fera Room.js)
    const match = await saveCompletedMatch({
      roomId: "room-test-001",
      result: {
        winnerId: "socket-1",
        winnerColor: "bleu",
        reason: "last_player_alive",
      },
      elapsedMs: 45000, // 45 secondes
      tick: 2700,
      participants: [
        {
          socketPlayerId: "socket-1",
          username: "AdrienTest",
          color: "bleu",
          alive: true,
          survivalMs: 45000,
          kills: 1,
        },
        {
          socketPlayerId: "socket-2",
          username: "JoueurTest2",
          color: "rouge",
          alive: false,
          survivalMs: 32000,
          kills: 0,
        },
      ],
    });
    console.log("2. Match enregistré avec l'ID :", match._id);

    // 4. Vérification du classement et de l'historique
    const classement = await getLeaderboard(5);
    console.log("3. Classement actuel :", JSON.stringify(classement, null, 2));

    const historique = await getPlayerMatchHistory("AdrienTest", 5);
    console.log("4. Nombre de parties dans l'historique d'AdrienTest :", historique.length);
  } catch (err) {
    console.error("Erreur pendant le test BDD :", err);
  } finally {
    // Indispensable pour fermer la connexion et rendre la main au terminal
    await mongoose.connection.close();
    console.log("Connexion fermée.");
  }
}

testerBDD();