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
const CLAVE = process.env.CLAVE ?? randomBytes(9).toString("base64url");
const ARCHIVO = process.env.ARCHIVO ?? "sala.jsonl";
const DIST = join(import.meta.dirname, "..", "dist");
const TIPOS: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".webp": "image/webp", ".jpg": "image/jpeg", ".json": "application/json" };
const CABECERAS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer", // la clave de la sala va en la dirección: que no salga de aquí
  "x-frame-options": "DENY",
  "content-security-policy": "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

const leer = (linea: string): unknown => {
  try {
    return JSON.parse(linea);
  } catch {
    return null; // una línea a medio escribir por un corte de luz no impide arrancar
  }
};
const bitacora = new Bitacora("servidor", existsSync(ARCHIVO) ? readFileSync(ARCHIVO, "utf8").split("\n").map(leer).filter(esEvento) : []);

const http = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") return void res.writeHead(405, { allow: "GET, HEAD" }).end();
  try {
    const ruta = decodeURIComponent(new URL(req.url ?? "/", "http://sala").pathname);
    const archivo = normalize(join(DIST, ruta === "/" ? "index.html" : ruta));
    if (!archivo.startsWith(DIST + sep)) return void res.writeHead(403).end();
    // Primero se lee y después se responde: así un archivo que no existe termina en 404 y no en una caída.
    const datos = await readFile(archivo);
    res.writeHead(200, { "content-type": TIPOS[extname(archivo)] ?? "application/octet-stream", ...CABECERAS }).end(req.method === "HEAD" ? undefined : datos);
  } catch {
    res.writeHead(404).end("No existe");
  }
});

const claveOk = (c: string | null) => {
  const a = Buffer.from(c ?? "");
  const b = Buffer.from(CLAVE);
  return a.length === b.length && timingSafeEqual(a, b);
};
// Quien falla la clave varias veces espera un minuto: adivinarla a la fuerza deja de tener sentido.
const FALLOS = 8;
const fallos = new Map<string, { n: number; hasta: number }>();
const bloqueado = (ip: string) => {
  const f = fallos.get(ip);
  if (f && f.hasta < Date.now()) fallos.delete(ip);
  return (fallos.get(ip)?.n ?? 0) >= FALLOS;
};
const mismoOrigen = (origen: string | undefined, host: string | undefined) => {
  if (!origen) return true; // no es un navegador
  try {
    return new URL(origen).host === host;
  } catch {
    return false;
  }
};
const MAX_APARATOS = 80;
const wss = new WebSocketServer({ noServer: true, maxPayload: 4 << 20 });
http.on("upgrade", (req, socket, cabeza) => {
  socket.on("error", () => socket.destroy());
  const clave = /[?&]clave=([\w-]+)/.exec(req.url ?? "")?.[1] ?? null;
  const ip = req.socket.remoteAddress ?? "";
  if (bloqueado(ip)) return void socket.end("HTTP/1.1 429 Too Many Requests\r\nRetry-After: 60\r\n\r\n");
  if (!claveOk(clave)) {
    fallos.set(ip, { n: (fallos.get(ip)?.n ?? 0) + 1, hasta: Date.now() + 60_000 });
    return void socket.end("HTTP/1.1 401 Unauthorized\r\n\r\n");
  }
  if (!mismoOrigen(req.headers.origin, req.headers.host)) return void socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
  if (wss.clients.size >= MAX_APARATOS) return void socket.end("HTTP/1.1 503 Service Unavailable\r\n\r\n");
  wss.handleUpgrade(req, socket, cabeza, (ws) => wss.emit("connection", ws));
});

const enviar = (ws: WebSocket, m: Mensaje) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));
wss.on("connection", (ws: WebSocket) => {
  enviar(ws, { m: "tengo", v: bitacora.vector(), responde: true });
  ws.on("error", () => ws.terminate());
  let vivo = true;
  let mensajes = 0;
  ws.on("pong", () => (vivo = true));
  const pulso = setInterval(() => {
    if (!vivo) return ws.terminate(); // el celular se fue sin avisar
    vivo = false;
    mensajes = 0;
    ws.ping();
  }, 20_000);
  ws.on("close", () => clearInterval(pulso));
  ws.on("message", (datos) => {
    if (++mensajes > 600) return ws.close(1008, "Demasiados mensajes");
    const { nuevos, responder } = atender(bitacora, leer(String(datos)));
    for (const m of responder) enviar(ws, m);
    if (!nuevos.length) return;
    try {
      appendFileSync(ARCHIVO, nuevos.map((e) => `${JSON.stringify(e)}\n`).join(""));
    } catch (err) {
      console.error("No se pudo guardar en disco; los celulares conservan todo.", err);
    }
    for (const otro of wss.clients) if (otro !== ws) enviar(otro, { m: "toma", e: nuevos });
  });
});

http.listen(PUERTO, () => {
  const ips = Object.values(networkInterfaces()).flatMap((l) => l ?? []).filter((i) => i.family === "IPv4" && !i.internal).map((i) => i.address);
  console.log("Abre una de estas direcciones en cada celular del local:");
  for (const ip of ["localhost", ...ips]) console.log(`  http://${ip}:${PUERTO}/?sala=${CLAVE}`);
});
