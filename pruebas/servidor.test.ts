import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import WebSocket from "ws";
import { reconstruir } from "../src/motor/estado";
import { Bitacora } from "../src/motor/eventos";
import { atender } from "../src/motor/red";

const PUERTO = 18123;
const ARCHIVO = join(mkdtempSync(join(tmpdir(), "al-pase-")), "sala.jsonl");
let proceso: ChildProcess;

const levantar = () =>
  new Promise<void>((ok, mal) => {
    proceso = spawn(process.execPath, ["servidor/sala.ts"], { env: { ...process.env, PUERTO: String(PUERTO), CLAVE: "prueba", ARCHIVO } });
    proceso.stdout!.once("data", () => ok());
    proceso.once("exit", (c) => mal(new Error(`salió con ${c}`)));
  });
const bajar = () => new Promise((ok) => (proceso.removeAllListeners("exit"), proceso.once("exit", ok), proceso.kill()));

/** Un celular: su bitácora y su conexión. */
async function celular(ap: string, b = new Bitacora(ap)) {
  const ws = new WebSocket(`ws://localhost:${PUERTO}/?clave=prueba`);
  ws.on("message", (d) => atender(b, JSON.parse(String(d))).responder.forEach((m) => ws.send(JSON.stringify(m))));
  await new Promise((ok, mal) => (ws.once("open", ok), ws.once("error", mal)));
  ws.send(JSON.stringify({ m: "tengo", v: b.vector(), responde: true }));
  return { b, ws, anotar: (h: Parameters<Bitacora["agregar"]>[0]) => ws.send(JSON.stringify({ m: "toma", e: [b.agregar(h, 1)] })) };
}
const hasta = async (f: () => boolean) => {
  for (let i = 0; i < 100 && !f(); i++) await new Promise((r) => setTimeout(r, 20));
  expect(f()).toBe(true);
};

beforeAll(levantar);
afterAll(bajar);

it("rechaza a quien no tiene la clave", async () => {
  const ws = new WebSocket(`ws://localhost:${PUERTO}/?clave=otra`);
  await expect(new Promise((ok, mal) => (ws.once("open", ok), ws.once("error", mal)))).rejects.toThrow("401");
});

it("sigue en pie después de pedidos raros y no entrega archivos de afuera", async () => {
  const pedir = async (r: string) => (await fetch(`http://localhost:${PUERTO}${r}`)).status;
  expect(await pedir("/no-existe.js")).toBe(404);
  expect(await pedir("/%zz")).toBe(404);
  expect([403, 404]).toContain(await pedir("/..%2fpackage.json"));
  expect([403, 404]).toContain(await pedir("/..%5cpackage.json"));
  expect(proceso.exitCode).toBeNull();
});

it("sincroniza celulares, aguanta una caída y recupera lo anotado sin conexión", async () => {
  const mozo = await celular("mozo");
  const cocina = await celular("cocina");
  mozo.anotar({ t: "abrir", cuenta: "c", mesa: 4, personas: 2 });
  await hasta(() => reconstruir(cocina.b.todos()).mesas.has(4));

  await bajar();
  mozo.b.agregar({ t: "pedir", cuenta: "c", item: "i", plato: "lomo", asiento: 1 }, 2); // sin conexión
  await levantar();
  expect(readFileSync(ARCHIVO, "utf8").trim().split("\n")).toHaveLength(1);

  const otraVez = await celular("cocina", cocina.b);
  await celular("mozo", mozo.b);
  await hasta(() => otraVez.b.todos().length === 2);
  expect(otraVez.b.todos()).toEqual(mozo.b.todos());
});

it("protege la página y frena a quien prueba claves", async () => {
  const r = await fetch(`http://localhost:${PUERTO}/`);
  if (r.ok) expect(r.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  expect((await fetch(`http://localhost:${PUERTO}/`, { method: "POST" })).status).toBe(405);
  const probar = (clave: string, origin?: string) =>
    new Promise<string>((ok) => {
      const ws = new WebSocket(`ws://localhost:${PUERTO}/?clave=${clave}`, { ...(origin && { origin }) });
      ws.once("open", () => (ws.close(), ok("entra")));
      ws.once("error", (e) => ok(/\d{3}/.exec(e.message)?.[0] ?? e.message));
    });
  expect(await probar("prueba", "http://otra-web.example")).toBe("403");
  expect(await probar("prueba", `http://localhost:${PUERTO}`)).toBe("entra");
  for (let i = 0; i < 8; i++) expect(await probar(`mala${i}`)).toBe("401");
  expect(await probar("prueba")).toBe("429");
});
