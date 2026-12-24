// Servidor de sala: sirve la app en la red del local y une las bitácoras de todos los aparatos.
// Si se cae, cada celular sigue trabajando y se pone al día al volver.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, sep } from "node:path";
import { WebSocketServer, type WebSocket } from "ws";
import { Bitacora, esEvento } from "../src/motor/eventos.ts";
import { atender, type Mensaje } from "../src/motor/red.ts";

const PUERTO = Number(process.env.PUERTO ?? 8123);
const CLAVE = process.env.CLAVE ?? randomBytes(4).toString("hex");
const ARCHIVO = process.env.ARCHIVO ?? "sala.jsonl";
const DIST = join(import.meta.dirname, "..", "dist");
const TIPOS: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };

const leer = (linea: string): unknown => {
  try {
    return JSON.parse(linea);
  } catch {
    return null; // una línea a medio escribir por un corte de luz no impide arrancar
  }
};
const bitacora = new Bitacora("servidor", existsSync(ARCHIVO) ? readFileSync(ARCHIVO, "utf8").split("\n").map(leer).filter(esEvento) : []);

const http = createServer(async (req, res) => {
  try {
    const ruta = decodeURIComponent(new URL(req.url ?? "/", "http://sala").pathname);
    const archivo = normalize(join(DIST, ruta === "/" ? "index.html" : ruta));
    if (!archivo.startsWith(DIST + sep)) return void res.writeHead(403).end();
    // Primero se lee y después se responde: así un archivo que no existe termina en 404 y no en una caída.
    const datos = await readFile(archivo);
    res.writeHead(200, { "content-type": TIPOS[extname(archivo)] ?? "application/octet-stream", "x-content-type-options": "nosniff" }).end(datos);
  } catch {
    res.writeHead(404).end("No existe");
  }
});

const claveOk = (c: string | null) => {
  const a = Buffer.from(c ?? "");
  const b = Buffer.from(CLAVE);
  return a.length === b.length && timingSafeEqual(a, b);
};
const wss = new WebSocketServer({ noServer: true, maxPayload: 4 << 20 });
http.on("upgrade", (req, socket, cabeza) => {
  socket.on("error", () => socket.destroy());
  const clave = /[?&]clave=([\w-]+)/.exec(req.url ?? "")?.[1] ?? null;
  if (!claveOk(clave)) return void socket.end("HTTP/1.1 401 Unauthorized\r\n\r\n");
  wss.handleUpgrade(req, socket, cabeza, (ws) => wss.emit("connection", ws));
});

const enviar = (ws: WebSocket, m: Mensaje) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));
wss.on("connection", (ws: WebSocket) => {
  enviar(ws, { m: "tengo", v: bitacora.vector(), responde: true });
  ws.on("error", () => ws.terminate());
  ws.on("message", (datos) => {
    const { nuevos, responder } = atender(bitacora, leer(String(datos)));
    for (const m of responder) enviar(ws, m);
    if (!nuevos.length) return;
    appendFileSync(ARCHIVO, nuevos.map((e) => `${JSON.stringify(e)}\n`).join(""));
    for (const otro of wss.clients) if (otro !== ws) enviar(otro, { m: "toma", e: nuevos });
  });
});

http.listen(PUERTO, () => {
  const ips = Object.values(networkInterfaces()).flatMap((l) => l ?? []).filter((i) => i.family === "IPv4" && !i.internal).map((i) => i.address);
  console.log("Abre una de estas direcciones en cada celular del local:");
  for (const ip of ["localhost", ...ips]) console.log(`  http://${ip}:${PUERTO}/?sala=${CLAVE}`);
});
