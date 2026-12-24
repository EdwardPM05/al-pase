import { plato } from "./carta.ts";
import { pagado, total, type Cuenta, type Estado } from "./estado.ts";
import type { Medio } from "./eventos.ts";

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

/** Lo que ya pagó una parte ("Persona 2"). Si después pidió algo más, solo se le cobra la diferencia. */
export const pagadoPor = (c: Cuenta, de: string) => c.pagos.reduce((s, p) => (p.de === de ? s + p.monto : s), 0);

/** Lo que se cobró de más, por ejemplo si dos cajas sin conexión cobraron la misma cuenta. */
export const exceso = (c: Cuenta) => Math.max(0, pagado(c) - total(c));

export interface Cierre {
  cobrado: number;
  medios: Record<Medio, number>;
  cuentas: number;
  personas: number;
  promedio: number;
  platos: { id: string; n: number; monto: number }[];
}
/** Resumen del turno: lo cobrado por medio de pago y lo que más salió. */
export function cierre(e: Estado): Cierre {
  const medios: Record<Medio, number> = { yape: 0, tarjeta: 0, efectivo: 0 };
  const platos = new Map<string, number>();
  let [cuentas, personas] = [0, 0];
  for (const c of e.cuentas.values()) {
    for (const p of c.pagos) medios[p.medio] += p.monto;
    for (const i of c.items) platos.set(i.plato, (platos.get(i.plato) ?? 0) + 1);
    if (c.items.length) [cuentas, personas] = [cuentas + 1, personas + c.personas];
  }
  const vendido = [...platos].map(([id, n]) => ({ id, n, monto: n * plato(id).precio })).sort((a, b) => b.monto - a.monto || (a.id < b.id ? -1 : 1));
  const venta = vendido.reduce((s, x) => s + x.monto, 0);
  return { cobrado: medios.yape + medios.tarjeta + medios.efectivo, medios, cuentas, personas, promedio: personas ? Math.round(venta / personas) : 0, platos: vendido };
}
