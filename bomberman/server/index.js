const path = require("node:path");
const http = require("node:http");
const express = require("express");
const { attachSocketServer } = require("./ws/socketServer");

const app = express();
const clientPath = path.resolve(__dirname, "../client");

app.use(express.static(clientPath));
app.get("/health", (_req, res) => res.json({ ok: true }));

const server = http.createServer(app);
attachSocketServer(server);

const PORT = process.env.PORT || 8000;

server.listen(PORT, () => {
  console.log(`Serveur disponible sur http://localhost:${PORT}`);
});