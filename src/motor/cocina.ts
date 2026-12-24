import { ESTACIONES, plato, type Estacion, type Tiempo } from "./carta.ts";
import type { Estado, Item } from "./estado.ts";

const MIN = 60000;

export interface Turno {
  item: Item;
  estacion: Estacion;
  empieza: number;
  termina: number;
}
export interface Comanda {
  cuenta: string;
  mesa: number;
  tiempo: Tiempo;
  marchada: number;
  /** Cuándo sale todo junto. */
  sale: number;
  turnos: Turno[];
}

/**
 * Decide cuándo empezar cada plato para que toda la mesa coma a la vez.
 * Por orden de llegada: mira qué puesto se libera antes en cada estación, calcula lo más temprano
 * que podría salir la comanda completa y hace que los platos rápidos esperen a los lentos.
 */
export function planificar(e: Estado, ahora: number): Comanda[] {
  const libres = Object.fromEntries(Object.entries(ESTACIONES).map(([k, v]) => [k, Array.from({ length: v.puestos }, () => ahora)])) as Record<Estacion, number[]>;
  const ocupar = (est: Estacion, hasta: number) => {
    const l = libres[est];
    l[l.indexOf(Math.min(...l))] = hasta;
  };

  const grupos = new Map<string, Comanda>();
  for (const c of e.cuentas.values()) {
    if (c.cerrada !== undefined) continue;
    for (const item of c.items) {
      if (item.estado === "anotado" || item.estado === "servido") continue;
      const k = `${c.id}:${item.tiempo}`;
      const g = grupos.get(k) ?? { cuenta: c.id, mesa: c.mesa, tiempo: item.tiempo, marchada: Infinity, sale: ahora, turnos: [] };
      const p = plato(item.plato);
      g.marchada = Math.min(g.marchada, item.desde.marchado ?? ahora);
      g.turnos.push({ item, estacion: p.estacion, empieza: 0, termina: 0 });
      grupos.set(k, g);
    }
  }
  const comandas = [...grupos.values()].sort((a, b) => a.marchada - b.marchada || a.mesa - b.mesa);

  // Lo que ya está al fuego ocupa su puesto antes de planear lo demás.
  for (const g of comandas)
    for (const t of g.turnos) {
      if (t.item.estado === "listo") t.empieza = t.termina = t.item.desde.listo!;
      if (t.item.estado !== "empezado") continue;
      t.empieza = t.item.desde.empezado!;
      t.termina = Math.max(ahora, t.empieza + plato(t.item.plato).minutos * MIN);
      ocupar(t.estacion, t.termina);
    }

  for (const g of comandas) {
    const faltan = g.turnos.filter((t) => t.item.estado === "marchado").sort((a, b) => plato(b.item.plato).minutos - plato(a.item.plato).minutos);
    // Ida: reparte los platos entre los puestos, el más largo primero, y ve cuándo podría salir todo.
    const fin = structuredClone(libres);
    const filas = new Map<string, { est: Estacion; k: number; turnos: Turno[] }>();
    let sale = Math.max(ahora, ...g.turnos.filter((t) => t.item.estado === "empezado").map((t) => t.termina));
    for (const t of faltan) {
      const l = fin[t.estacion];
      const k = l.indexOf(Math.min(...l));
      l[k]! += plato(t.item.plato).minutos * MIN;
      sale = Math.max(sale, l[k]!);
      const f = filas.get(t.estacion + k) ?? { est: t.estacion, k, turnos: [] };
      f.turnos.push(t);
      filas.set(t.estacion + k, f);
    }
    // Vuelta: en cada puesto se acomoda desde la salida hacia atrás, para que nada espere frío de más.
    for (const f of filas.values()) {
      let cursor = sale;
      for (const t of f.turnos.reverse()) {
        t.termina = cursor;
        t.empieza = cursor -= plato(t.item.plato).minutos * MIN;
      }
      libres[f.est][f.k] = sale;
    }
    g.sale = sale;
  }
  return comandas;
}
