import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import express from "express";
import { attachSocketServer } from "./ws/socketServer.js";

const app = express();
const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
const clientDirectory = path.resolve(serverDirectory, "../client");
const clientPath = path.resolve(serverDirectory, "../client");
const port = Number(process.env.PORT ?? 8000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new RangeError(`Invalid PORT: ${process.env.PORT}`);
}

app.use(express.static(clientDirectory));

app.get("/health", (_request, response) => {
  response.json({ ok: true });
});

const server = createServer(app);
attachSocketServer(server);

server.on("error", (error) => {
  console.error("HTTP server error:", error);
  process.exitCode = 1;
});

server.listen(port, () => {
  console.log(`Server available at http://localhost:${port}`);
});