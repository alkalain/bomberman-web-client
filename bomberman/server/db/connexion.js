import dotenv from "dotenv";
import mongoose from "mongoose";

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