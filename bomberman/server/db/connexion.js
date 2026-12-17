import dns from "node:dns";
import dotenv from "dotenv";
import mongoose from "mongoose";

// Évite l'erreur querySrv ECONNREFUSED avec certains serveurs DNS sous Windows
dns.setServers(["8.8.8.8", "1.1.1.1"]);

// Charge toujours bomberman/.env quel que soit le dossier du terminal
dotenv.config({ path: new URL("../../.env", import.meta.url) });

export async function connecterBDD() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("La variable d'environnement MONGODB_URI est manquante.");
  }

  await mongoose.connect(uri, {
    dbName: "bomberman",
  });

  console.log("Connecté à MongoDB Atlas (base : bomberman)");
}