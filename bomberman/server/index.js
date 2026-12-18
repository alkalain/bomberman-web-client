import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import express from "express";
import { attachSocketServer } from "./ws/socketServer.js";
import { connecterBDD } from "./db/connexion.js";
import { getLeaderboard } from "./db/dbManager.js";

const app = express();
const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
const clientPath = path.resolve(serverDirectory, "../client");
const port = Number(process.env.PORT || 8000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new RangeError(`Invalid PORT: ${process.env.PORT}`);
}

app.use(express.static(clientPath));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/leaderboard", async (_req, res) => {
  try {
    const leaderboard = await getLeaderboard(10);
    res.json(leaderboard);
  } catch (err) {
    console.error("Erreur GET /api/leaderboard :", err);
    res.status(500).json({ error: "Impossible de récupérer le classement" });
  }
});

const server = createServer(app);
attachSocketServer(server);

server.on("error", (error) => {
  console.error("HTTP server error:", error);
  process.exitCode = 1;
});

connecterBDD()
  .then(() => {
    server.listen(port, () => {
      console.log(`Serveur disponible sur http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error("Arrêt du serveur suite à l'erreur BDD :", err);
    process.exit(1);
  });