import { useSyncExternalStore } from "react";
import { reconstruir, type Estado } from "./motor/estado";
import { Bitacora, esEvento, type Evento, type Hecho } from "./motor/eventos";
import { servicioDeMuestra } from "./motor/muestra";
import { atender, type Mensaje } from "./motor/red";

const clave = new URLSearchParams(location.search).get("sala");
const GUARDA = clave ? "al-pase:sala" : "al-pase:muestra";
const DURA = 6 * 3600e3; // la muestra se renueva sola después de seis horas

export type Conexion = "pestañas" | "conectado" | "sin conexión";
interface Foto {
  estado: Estado;
  ahora: number;
  conexion: Conexion;
}

/** Cada pestaña es un aparato distinto: por eso el nombre va en sessionStorage y no se comparte. */
function aparato() {
  const nuevo = () => `a${crypto.getRandomValues(new Uint32Array(2)).join("").slice(0, 12)}`;
  try {
    // Una pestaña duplicada copia sessionStorage; la navegación "navigate" distingue la recarga de la copia.
    const recarga = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload";
    const id = (recarga && sessionStorage.getItem("al-pase:ap")) || nuevo();
    sessionStorage.setItem("al-pase:ap", id);
    return id;
  } catch {
    return nuevo();
  }
}

function guardados(): { eventos: Evento[]; desfase: number } {
  try {
    const g = JSON.parse(localStorage.getItem(GUARDA) ?? "null");
    if (g && (clave || Date.now() - g.creado < DURA)) return { eventos: g.eventos.filter(esEvento), desfase: g.desfase ?? 0 };
  } catch {
    /* sin almacenamiento o ilegible: se empieza de cero */
  }
  return { eventos: clave ? [] : servicioDeMuestra(Date.now()), desfase: 0 };
}

const inicio = guardados();
let creado = Date.now();
try {
  creado = JSON.parse(localStorage.getItem(GUARDA) ?? "null")?.creado ?? creado;
} catch {
  /* ver arriba */
}
let bitacora = new Bitacora(aparato(), inicio.eventos);
let desfase = inicio.desfase;
let conexion: Conexion = clave ? "sin conexión" : "pestañas";
let estado = reconstruir(bitacora.todos());
const reloj = () => Date.now() + desfase;
let foto: Foto = { estado, ahora: reloj(), conexion };
const oyentes = new Set<() => void>();

function avisar() {
  foto = { estado, ahora: reloj(), conexion };
  oyentes.forEach((o) => o());
}
function guardar() {
  try {
    localStorage.setItem(GUARDA, JSON.stringify({ creado, desfase, eventos: bitacora.todos() }));
  } catch {
    /* sin espacio: la sesión sigue en memoria y en los demás aparatos */
  }
}
function cambio() {
  estado = reconstruir(bitacora.todos());
  guardar();
  avisar();
}

// ---------- transporte: pestañas del mismo equipo, o servidor de sala ----------
let mandar: (m: Mensaje) => void = () => {};
function recibir(msg: unknown) {
  const { nuevos, responder } = atender(bitacora, msg);
  responder.forEach(mandar);
  if (nuevos.length) cambio();
}

if (clave) {
  let intento = 0;
  const conectar = () => {
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/?clave=${encodeURIComponent(clave)}`);
    ws.onopen = () => {
      intento = 0;
      conexion = "conectado";
      mandar = (m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));
      mandar({ m: "tengo", v: bitacora.vector(), responde: true });
      avisar();
    };
    ws.onmessage = (e) => recibir(JSON.parse(e.data));
    ws.onclose = () => {
      mandar = () => {};
      conexion = "sin conexión";
      avisar();
      setTimeout(conectar, Math.min(15000, 800 * 2 ** intento++));
    };
  };
  conectar();
} else entrePestanas();

function entrePestanas() {
  let canal: BroadcastChannel;
  try {
    canal = new BroadcastChannel("al-pase");
  } catch {
    return; // incrustada en otra web el navegador puede prohibirlo: queda como un solo aparato
  }
  mandar = (m) => canal.postMessage(m);
  canal.onmessage = (e) => {
    if (e.data?.m === "reinicio") {
      ({ creado, desfase } = e.data);
      bitacora = new Bitacora(bitacora.ap, e.data.eventos);
      estado = reconstruir(bitacora.todos());
      return avisar();
    }
    if (e.data?.m === "hora") {
      desfase = e.data.desfase;
      return avisar();
    }
    recibir(e.data);
  };
  mandar({ m: "tengo", v: bitacora.vector(), responde: true });
}

// ---------- lo que usan las pantallas ----------
export function anotar(...hechos: Hecho[]) {
  const e = hechos.map((h) => bitacora.agregar(h, reloj()));
  mandar({ m: "toma", e });
  cambio();
}
export const nuevoId = () => crypto.getRandomValues(new Uint32Array(2)).join("");

/** Solo en la muestra: adelanta la hora para ver cómo reacciona la cocina. */
export function adelantar(min: number) {
  desfase += min * 60000;
  mandar({ m: "hora", desfase } as unknown as Mensaje);
  guardar();
  avisar();
}
export function reiniciar() {
  desfase = 0;
  creado = Date.now();
  const eventos = servicioDeMuestra(creado);
  // El aparato vuelve a numerar desde uno, así que necesita otro nombre.
  bitacora = new Bitacora(`a${nuevoId().slice(0, 12)}`, eventos);
  mandar({ m: "reinicio", creado, desfase, eventos } as unknown as Mensaje);
  cambio();
}
export const esMuestra = !clave;

setInterval(avisar, 5000);
export const useSala = () => useSyncExternalStore((o) => (oyentes.add(o), () => oyentes.delete(o)), () => foto);
