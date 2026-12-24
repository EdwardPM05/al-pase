import { Bitacora, esEvento, type Evento, type Vector } from "./eventos.ts";

/** Conversación entre aparatos: "esto es lo que tengo" y "toma lo que te falta". */
export type Mensaje = { m: "tengo"; v: Vector; responde?: boolean } | { m: "toma"; e: Evento[] };

/** Qué contestar a un mensaje. Sirve igual entre pestañas y contra el servidor de sala. */
export function atender(b: Bitacora, msg: unknown): { nuevos: Evento[]; responder: Mensaje[] } {
  const x = msg as Partial<{ m: string; v: Vector; e: unknown[]; responde: boolean }> | null;
  if (x?.m === "tengo" && typeof x.v === "object" && x.v) {
    const faltan = b.desde(x.v);
    const responder: Mensaje[] = faltan.length ? [{ m: "toma", e: faltan }] : [];
    if (x.responde) responder.push({ m: "tengo", v: b.vector() });
    return { nuevos: [], responder };
  }
  if (x?.m === "toma" && Array.isArray(x.e)) return { nuevos: b.unir(x.e.filter(esEvento)), responder: [] };
  return { nuevos: [], responder: [] };
}
