import { CARTA, MESAS, type Alergeno, type Tiempo } from "./carta.ts";
import type { Evento, Medio } from "./eventos.ts";

export type EstadoItem = "anotado" | "marchado" | "empezado" | "listo" | "servido";
export interface Item {
  id: string;
  cuenta: string;
  plato: string;
  /** 0 es para compartir entre toda la mesa. */
  asiento: number;
  tiempo: Tiempo;
  nota?: string;
  estado: EstadoItem;
  desde: Partial<Record<EstadoItem, number>>;
}
export interface Cuenta {
  id: string;
  mesa: number;
  personas: number;
  abierta: number;
  cerrada?: number;
  items: Item[];
  alergias: Record<number, Alergeno[]>;
  pagos: { monto: number; medio: Medio; de: string }[];
}
export interface Estado {
  cuentas: Map<string, Cuenta>;
  /** Cuenta abierta en cada mesa. */
  mesas: Map<number, string>;
  agotados: Set<string>;
}

const precio = new Map(CARTA.map((p) => [p.id, p]));
export const total = (c: Cuenta) => c.items.reduce((s, i) => s + precio.get(i.plato)!.precio, 0);
export const pagado = (c: Cuenta) => c.pagos.reduce((s, p) => s + p.monto, 0);

/**
 * Reconstruye el salón a partir de los eventos ya ordenados.
 * Dos aparatos sin conexión pueden haber registrado cosas que no combinan (dos mozos abren la mesa 4,
 * o alguien quita un plato que cocina ya empezó). Aquí se decide, siempre igual: lo que no aplica se ignora.
 */
export function reconstruir(eventos: Evento[]): Estado {
  const e: Estado = { cuentas: new Map(), mesas: new Map(), agotados: new Set() };
  const alias = new Map<string, string>(); // cuenta duplicada → la que quedó
  const items = new Map<string, Item>();
  const cuenta = (id: string) => {
    const c = e.cuentas.get(alias.get(id) ?? id);
    return c && c.cerrada === undefined ? c : undefined;
  };
  const pasar = (id: string, de: EstadoItem[], a: EstadoItem, hora: number) => {
    const i = items.get(id);
    if (!i || !de.includes(i.estado)) return;
    i.estado = a;
    i.desde[a] = hora;
  };

  for (const { h, hora } of eventos) {
    switch (h.t) {
      case "abrir": {
        if (e.cuentas.has(h.cuenta) || !MESAS.some((m) => m.n === h.mesa)) break;
        const ya = e.mesas.get(h.mesa);
        if (ya) {
          // La mesa ya tenía cuenta: lo que se pida con este otro número va a la misma.
          alias.set(h.cuenta, ya);
          const c = e.cuentas.get(ya)!;
          c.personas = Math.max(c.personas, h.personas);
          break;
        }
        e.cuentas.set(h.cuenta, { id: h.cuenta, mesa: h.mesa, personas: Math.min(20, Math.max(1, h.personas)), abierta: hora, items: [], alergias: {}, pagos: [] });
        e.mesas.set(h.mesa, h.cuenta);
        break;
      }
      case "pedir": {
        const c = cuenta(h.cuenta);
        const p = precio.get(h.plato);
        if (!c || !p || items.has(h.item)) break;
        const i: Item = { id: h.item, cuenta: c.id, plato: h.plato, asiento: h.asiento, tiempo: p.tiempo, nota: h.nota, estado: "anotado", desde: { anotado: hora } };
        items.set(h.item, i);
        c.items.push(i);
        break;
      }
      case "quitar": {
        const i = items.get(h.item);
        if (!i || (i.estado !== "anotado" && i.estado !== "marchado")) break;
        items.delete(h.item);
        const c = e.cuentas.get(i.cuenta)!;
        c.items = c.items.filter((x) => x !== i);
        break;
      }
      case "marchar":
        for (const i of cuenta(h.cuenta)?.items ?? []) if (i.tiempo === h.tiempo) pasar(i.id, ["anotado"], "marchado", hora);
        break;
      case "empezar":
        pasar(h.item, ["marchado"], "empezado", hora);
        break;
      case "listo":
        pasar(h.item, ["marchado", "empezado"], "listo", hora);
        break;
      case "devolver": // cocina marcó listo por error: vuelve al fuego con su hora original
        if (items.get(h.item)?.estado === "listo") items.get(h.item)!.estado = "empezado";
        if (items.get(h.item)?.estado === "empezado") items.get(h.item)!.desde.empezado ??= hora;
        break;
      case "servir":
        pasar(h.item, ["listo"], "servido", hora);
        break;
      case "alergia": {
        const c = cuenta(h.cuenta);
        if (!c) break;
        const l = (c.alergias[h.asiento] ?? []).filter((a) => a !== h.alergeno);
        c.alergias[h.asiento] = h.si ? [...l, h.alergeno] : l;
        break;
      }
      case "agotar":
        if (h.si) e.agotados.add(h.plato);
        else e.agotados.delete(h.plato);
        break;
      case "pagar": {
        const c = cuenta(h.cuenta);
        if (c && Number.isSafeInteger(h.monto) && h.monto > 0) c.pagos.push({ monto: h.monto, medio: h.medio, de: h.de });
        break;
      }
      case "mover": {
        const c = cuenta(h.cuenta);
        if (!c || e.mesas.has(h.mesa) || !MESAS.some((m) => m.n === h.mesa)) break;
        e.mesas.delete(c.mesa);
        e.mesas.set(h.mesa, c.id);
        c.mesa = h.mesa;
        break;
      }
      case "cerrar": {
        const c = cuenta(h.cuenta);
        if (!c || pagado(c) < total(c)) break;
        c.cerrada = hora;
        e.mesas.delete(c.mesa);
        break;
      }
    }
  }
  return e;
}

/** Alergias que chocan con un plato: las de quien lo pide, o las de toda la mesa si es para compartir. */
export function choques(c: Cuenta, platoId: string, asiento: number): Alergeno[] {
  const lleva = precio.get(platoId)!.lleva;
  const suyas = asiento ? (c.alergias[asiento] ?? []) : Object.values(c.alergias).flat();
  return [...new Set(suyas)].filter((a) => lleva.includes(a));
}
