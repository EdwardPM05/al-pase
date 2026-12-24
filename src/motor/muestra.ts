import type { Hecho } from "./eventos.ts";
import { Bitacora, type Evento } from "./eventos.ts";

/** Un viernes por la noche a medio servicio, inventado. Las horas son relativas a `ahora`. */
export function servicioDeMuestra(ahora: number): Evento[] {
  const b = new Bitacora("muestra");
  const hace = (min: number, h: Hecho) => b.agregar(h, ahora - min * 60000);
  let k = 0;
  const mesa = (min: number, n: number, personas: number, pedidos: [string, number, string?][]) => {
    const cuenta = `m${n}`;
    hace(min, { t: "abrir", cuenta, mesa: n, personas });
    const ids: Record<string, string[]> = {};
    for (const [plato, asiento, nota] of pedidos) {
      const item = `i${++k}`;
      (ids[plato] ??= []).push(item);
      hace(min - 3, { t: "pedir", cuenta, item, plato, asiento, ...(nota && { nota }) });
    }
    return { cuenta, ids };
  };
  const servir = (min: number, items: string[]) => {
    for (const item of items) {
      hace(min + 1, { t: "listo", item });
      hace(min, { t: "servir", item });
    }
  };

  const m5 = mesa(52, 5, 5, [["chicha", 0], ["ceviche", 0], ["anticuchos", 0], ["lomo", 1], ["lomo", 2, "sin cebolla"], ["asado", 3], ["pollo", 4], ["chaufa", 5]]);
  hace(48, { t: "marchar", cuenta: m5.cuenta, tiempo: 0 });
  hace(48, { t: "marchar", cuenta: m5.cuenta, tiempo: 1 });
  servir(36, [...m5.ids.chicha!, ...m5.ids.ceviche!, ...m5.ids.anticuchos!]);
  hace(6, { t: "marchar", cuenta: m5.cuenta, tiempo: 2 });
  hace(5, { t: "empezar", item: m5.ids.asado![0]! });

  const m3 = mesa(31, 3, 3, [["limonada", 1], ["limonada", 2], ["agua", 3], ["causa", 0], ["pescado", 1], ["aji", 2], ["pollo", 3]]);
  hace(27, { t: "marchar", cuenta: m3.cuenta, tiempo: 0 });
  hace(27, { t: "marchar", cuenta: m3.cuenta, tiempo: 1 });
  servir(17, [...m3.ids.limonada!, ...m3.ids.agua!, ...m3.ids.causa!]);
  hace(2, { t: "marchar", cuenta: m3.cuenta, tiempo: 2 });

  const m7 = mesa(68, 7, 2, [["maracuya", 1], ["chicha", 2], ["conchitas", 0], ["lomo", 1], ["aji", 2], ["suspiro", 0]]);
  for (const tiempo of [0, 1, 2, 3] as const) hace(60 - tiempo * 14, { t: "marchar", cuenta: m7.cuenta, tiempo });
  servir(8, Object.values(m7.ids).flat());

  const m1 = mesa(9, 1, 2, [["agua", 1], ["chicha", 2], ["ceviche", 1], ["choclo", 2]]);
  hace(9, { t: "alergia", cuenta: m1.cuenta, asiento: 2, alergeno: "mariscos", si: true });
  hace(5, { t: "marchar", cuenta: m1.cuenta, tiempo: 0 });
  hace(5, { t: "marchar", cuenta: m1.cuenta, tiempo: 1 });
  hace(2, { t: "listo", item: m1.ids.agua![0]! });
  hace(2, { t: "listo", item: m1.ids.chicha![0]! });

  hace(4, { t: "abrir", cuenta: "m9", mesa: 9, personas: 4 });
  hace(20, { t: "agotar", plato: "conchitas", si: true });
  return b.todos();
}
