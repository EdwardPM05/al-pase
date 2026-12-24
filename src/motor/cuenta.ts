import { plato } from "./carta.ts";
import type { Cuenta } from "./estado.ts";

/** Reparte céntimos en `n` partes que siempre suman el total: a las primeras les toca el céntimo que sobra. */
export function repartir(total: number, n: number): number[] {
  const base = Math.floor(total / n);
  const sobra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < sobra ? 1 : 0));
}

/** Lo que debe cada asiento: lo suyo más su parte de lo compartido. */
export function porAsiento(c: Cuenta): { asiento: number; monto: number }[] {
  const suma = Array.from({ length: c.personas }, () => 0);
  let comun = 0;
  for (const i of c.items) {
    const p = plato(i.plato).precio;
    if (i.asiento >= 1 && i.asiento <= c.personas) suma[i.asiento - 1]! += p;
    else comun += p;
  }
  // Lo compartido se reparte entre quienes pidieron algo; si nadie pidió aparte, entre todos.
  const quienes = suma.some((s) => s > 0) ? suma.flatMap((s, i) => (s > 0 ? [i] : [])) : suma.map((_, i) => i);
  repartir(comun, quienes.length).forEach((x, k) => (suma[quienes[k]!]! += x));
  return suma.map((monto, i) => ({ asiento: i + 1, monto })).filter((x) => x.monto > 0);
}
