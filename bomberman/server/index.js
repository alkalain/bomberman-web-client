import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import express from "express";
import { attachSocketServer } from "./ws/socketServer.js";

const app = express();
const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
const clientPath = path.resolve(serverDirectory, "../client");


app.use(express.static(clientPath));
app.get("/health", (_req, res) => res.json({ ok: true }));

const server = createServer(app);
attachSocketServer(server);

const PORT = process.env.PORT || 8000;
server.listen(PORT, () => {
  console.log(`Serveur disponible sur http://localhost:${PORT}`);
});