import { describe, expect, it } from "vitest";
import { ESTACIONES, plato } from "../src/motor/carta";
import { planificar } from "../src/motor/cocina";
import { cierre, exceso, pagadoPor, porAsiento, repartir } from "../src/motor/cuenta";
import { choques, pagado, reconstruir, total } from "../src/motor/estado";
import { Bitacora, esEvento, ordenar, type Evento, type Hecho } from "../src/motor/eventos";
import { servicioDeMuestra } from "../src/motor/muestra";
import { atender } from "../src/motor/red";
import { caben } from "../src/ui";

const T0 = 1_800_000_000_000;
const MIN = 60000;
const armar = (hechos: Hecho[], ap = "a") => {
  const b = new Bitacora(ap);
  hechos.forEach((h, i) => b.agregar(h, T0 + i));
  return b;
};
const abrir = (cuenta: string, mesa: number, personas = 2): Hecho => ({ t: "abrir", cuenta, mesa, personas });
const pedir = (cuenta: string, item: string, p: string, asiento = 1): Hecho => ({ t: "pedir", cuenta, item, plato: p, asiento });
let s = 1;
const azar = () => ((s = (s * 48271) % 2147483647) / 2147483647);
const barajar = <X,>(l: X[]) => l.map((x) => [azar(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

describe("bitácora", () => {
  it("da igual el orden y las repeticiones con que llegan los eventos", () => {
    const eventos = servicioDeMuestra(T0);
    const esperado = JSON.stringify([...reconstruir(eventos).cuentas]);
    for (let i = 0; i < 40; i++) {
      const b = new Bitacora("x", barajar([...eventos, ...eventos.slice(0, 9)]));
      expect(JSON.stringify([...reconstruir(b.todos()).cuentas])).toBe(esperado);
    }
  });
  it("dos aparatos que trabajaron sin conexión terminan viendo lo mismo", () => {
    const comun = armar([abrir("c", 4, 3)]).todos();
    const mozo = new Bitacora("mozo", comun);
    const cocina = new Bitacora("cocina", comun);
    mozo.agregar(pedir("c", "i1", "lomo"), T0);
    mozo.agregar({ t: "marchar", cuenta: "c", tiempo: 2 }, T0);
    cocina.agregar({ t: "agotar", plato: "ceviche", si: true }, T0);
    // se saludan y cada uno manda lo que al otro le falta
    const a = atender(cocina, { m: "tengo", v: mozo.vector(), responde: true });
    for (const m of a.responder) for (const r of atender(mozo, m).responder) atender(cocina, r);
    expect(mozo.todos()).toEqual(cocina.todos());
    expect(reconstruir(mozo.todos()).agotados.has("ceviche")).toBe(true);
  });
  it("un evento que se adelanta espera al que falta", () => {
    const e = armar([abrir("c", 1), pedir("c", "i", "lomo")]).todos();
    const b = new Bitacora("b");
    expect(b.unir([e[1]!])).toEqual([]);
    expect(b.vector()).toEqual({});
    expect(b.unir([e[0]!])).toHaveLength(2);
  });
  it("no acepta basura de la red", () => {
    const bueno = armar([abrir("c", 1)]).todos()[0]!;
    expect(esEvento(bueno)).toBe(true);
    const malos: unknown[] = [null, "x", {}, { ...bueno, ap: "<script>" }, { ...bueno, n: 1.5 }, { ...bueno, h: { t: "borrar-todo" } }, { ...bueno, h: { ...bueno.h, x: "a".repeat(900) } }];
    expect(malos.filter(esEvento)).toEqual([]);
    const pide = { t: "pedir", cuenta: "c", item: "i", plato: "lomo", asiento: 1 };
    const cobra = { t: "pagar", cuenta: "c", monto: 100, medio: "yape", de: "Todo" };
    const alergia = { t: "alergia", cuenta: "c", asiento: 1, alergeno: "maní", si: true };
    expect([pide, { ...pide, nota: "sin cebolla" }, cobra, alergia].every((h) => esEvento({ ...bueno, h }))).toBe(true);
    const torcidos = [{ ...pide, asiento: "1" }, { ...pide, nota: 5 }, { ...pide, nota: "a".repeat(200) }, { ...pide, item: "<b>" }, { ...cobra, monto: -5 }, { ...cobra, monto: 0.5 }, { ...cobra, medio: "bitcoin" }, { ...alergia, alergeno: "aire" }, { ...alergia, si: "no" }, { t: "constructor" }, []];
    expect(torcidos.filter((h) => esEvento({ ...bueno, h }))).toEqual([]);
    expect(esEvento({ ...bueno, l: Number.MAX_SAFE_INTEGER })).toBe(false); // dejaría sin orden a los demás
    expect(atender(new Bitacora("b"), { m: "tengo", v: { __proto__: 1 } }).nuevos).toEqual([]);
  });
});

describe("salón", () => {
  const juntar = (...b: Bitacora[]) => reconstruir(b.flatMap((x) => x.todos()).sort(ordenar));
  it("si dos mozos abren la misma mesa sin conexión, los pedidos se juntan", () => {
    const e = juntar(armar([abrir("x", 4, 2), pedir("x", "i1", "lomo")], "ana"), armar([abrir("y", 4, 4), pedir("y", "i2", "aji")], "beto"));
    expect(e.cuentas.size).toBe(1);
    expect(e.cuentas.get("x")).toMatchObject({ personas: 4, items: [{ id: "i1" }, { id: "i2" }] });
  });
  it("no se puede quitar un plato que cocina ya empezó", () => {
    const e = reconstruir(armar([abrir("c", 1), pedir("c", "i", "lomo"), { t: "marchar", cuenta: "c", tiempo: 2 }, { t: "empezar", item: "i" }, { t: "quitar", item: "i" }]).todos());
    expect(e.cuentas.get("c")!.items).toHaveLength(1);
  });
  it("marchar un tiempo no toca los otros", () => {
    const e = reconstruir(armar([abrir("c", 1), pedir("c", "a", "ceviche"), pedir("c", "b", "lomo"), { t: "marchar", cuenta: "c", tiempo: 1 }]).todos());
    expect(e.cuentas.get("c")!.items.map((i) => i.estado)).toEqual(["marchado", "anotado"]);
  });
  it("la cuenta solo se cierra pagada, y libera la mesa", () => {
    const base: Hecho[] = [abrir("c", 1), pedir("c", "a", "agua"), { t: "cerrar", cuenta: "c" }];
    expect(reconstruir(armar(base).todos()).mesas.size).toBe(1);
    const e = reconstruir(armar([...base, { t: "pagar", cuenta: "c", monto: 600, medio: "yape", de: "todo" }, { t: "cerrar", cuenta: "c" }]).todos());
    expect(e.mesas.size).toBe(0);
    expect(pagado(e.cuentas.get("c")!)).toBe(total(e.cuentas.get("c")!));
  });
  it("cruza alergias con el plato, y con toda la mesa si es para compartir", () => {
    const c = reconstruir(armar([abrir("c", 1), { t: "alergia", cuenta: "c", asiento: 2, alergeno: "maní", si: true }]).todos()).cuentas.get("c")!;
    expect([choques(c, "aji", 2), choques(c, "aji", 1), choques(c, "anticuchos", 0)]).toEqual([["maní"], [], ["maní"]]);
  });
});

describe("cambios a mitad de servicio", () => {
  it("la cuenta se muda a una mesa libre, y no a una ocupada", () => {
    const base: Hecho[] = [abrir("c", 1), abrir("d", 2), pedir("c", "i", "lomo"), { t: "marchar", cuenta: "c", tiempo: 2 }];
    const libre = reconstruir(armar([...base, { t: "mover", cuenta: "c", mesa: 4 }]).todos());
    expect([libre.mesas.get(4), libre.mesas.has(1), planificar(libre, T0)[0]!.mesa]).toEqual(["c", false, 4]);
    const ocupada = reconstruir(armar([...base, { t: "mover", cuenta: "c", mesa: 2 }]).todos());
    expect([ocupada.mesas.get(1), ocupada.mesas.get(2)]).toEqual(["c", "d"]);
  });
  it("un plato marcado listo por error vuelve al fuego, pero uno servido no", () => {
    const base: Hecho[] = [abrir("c", 1), pedir("c", "i", "lomo"), { t: "marchar", cuenta: "c", tiempo: 2 }, { t: "empezar", item: "i" }, { t: "listo", item: "i" }];
    const de = (h: Hecho[]) => reconstruir(armar(h).todos()).cuentas.get("c")!.items[0]!;
    expect(de([...base, { t: "devolver", item: "i" }])).toMatchObject({ estado: "empezado", desde: { empezado: T0 + 3 } });
    expect(de([...base, { t: "servir", item: "i" }, { t: "devolver", item: "i" }]).estado).toBe("servido");
  });
  it("a quien pagó y pidió algo más solo se le cobra la diferencia, y se nota si se cobró de más", () => {
    const pago: Hecho = { t: "pagar", cuenta: "c", monto: 600, medio: "yape", de: "Persona 1" };
    const c = reconstruir(armar([abrir("c", 1), pedir("c", "a", "agua"), pago, pedir("c", "b", "chicha")]).todos()).cuentas.get("c")!;
    expect(porAsiento(c)[0]!.monto - pagadoPor(c, "Persona 1")).toBe(900);
    expect(exceso(c)).toBe(0);
    expect(exceso(reconstruir(armar([abrir("c", 1), pedir("c", "a", "agua"), pago, pago]).todos()).cuentas.get("c")!)).toBe(600);
  });
  it("el cierre cuadra con lo cobrado", () => {
    const e = reconstruir(armar([abrir("c", 1), pedir("c", "a", "agua"), pedir("c", "b", "agua"), { t: "pagar", cuenta: "c", monto: 700, medio: "yape", de: "x" }, { t: "pagar", cuenta: "c", monto: 500, medio: "efectivo", de: "y" }]).todos());
    expect(cierre(e)).toMatchObject({ cobrado: 1200, medios: { yape: 700, efectivo: 500, tarjeta: 0 }, promedio: 600, platos: [{ id: "agua", n: 2, monto: 1200 }] });
  });
});

describe("cocina", () => {
  const comandas = (hechos: Hecho[]) => planificar(reconstruir(armar(hechos).todos()), T0);
  it("los platos rápidos esperan a los lentos para salir juntos", () => {
    const [c] = comandas([abrir("c", 1), pedir("c", "a", "lomo"), pedir("c", "b", "asado"), { t: "marchar", cuenta: "c", tiempo: 2 }]);
    expect(c!.sale).toBe(T0 + 15 * MIN);
    expect(Object.fromEntries(c!.turnos.map((t) => [t.item.plato, (t.empieza - T0) / MIN]))).toEqual({ lomo: 5, asado: 0 });
  });
  it("respeta los puestos de cada estación y no pierde platos", () => {
    for (let vuelta = 0; vuelta < 60; vuelta++) {
      const hechos: Hecho[] = [];
      const fondos = ["lomo", "chaufa", "pescado", "aji", "asado", "pollo", "ceviche", "picarones"];
      let n = 0;
      for (let m = 1; m <= 6; m++) {
        hechos.push(abrir(`c${m}`, m, 6));
        for (let k = 0; k < 1 + azar() * 7; k++) hechos.push(pedir(`c${m}`, `i${n++}`, fondos[Math.floor(azar() * fondos.length)]!));
        for (const tiempo of [1, 2, 3] as const) hechos.push({ t: "marchar", cuenta: `c${m}`, tiempo });
      }
      const turnos = comandas(hechos).flatMap((c) => c.turnos);
      expect(turnos).toHaveLength(n);
      for (const t of turnos) {
        expect(t.empieza).toBeGreaterThanOrEqual(T0);
        expect(t.termina - t.empieza).toBe(plato(t.item.plato).minutos * MIN);
        const aLaVez = turnos.filter((o) => o.estacion === t.estacion && o.empieza <= t.empieza && o.termina > t.empieza).length;
        expect(aLaVez).toBeLessThanOrEqual(ESTACIONES[t.estacion].puestos);
      }
    }
  });
  it("con pocos puestos encuentra el mejor reparto", () => {
    // wok de dos puestos: chaufa (12) en uno y dos lomos (10 + 10) en el otro
    const [c] = comandas([abrir("c", 1), pedir("c", "a", "lomo"), pedir("c", "b", "chaufa"), pedir("c", "d", "lomo"), { t: "marchar", cuenta: "c", tiempo: 2 }]);
    expect((c!.sale - T0) / MIN).toBe(20);
    expect(c!.turnos.map((t) => (t.empieza - T0) / MIN).sort((a, b) => a - b)).toEqual([0, 8, 10]);
  });
  it("lo que ya está al fuego conserva su hora y ocupa su puesto", () => {
    const b = armar([abrir("c", 1), pedir("c", "a", "lomo"), pedir("c", "b", "chaufa"), pedir("c", "x", "lomo"), { t: "marchar", cuenta: "c", tiempo: 2 }]);
    b.agregar({ t: "empezar", item: "a" }, T0);
    b.agregar({ t: "empezar", item: "b" }, T0);
    const [c] = planificar(reconstruir(b.todos()), T0 + 4 * MIN);
    const x = c!.turnos.find((t) => t.item.id === "x")!;
    expect((x.empieza - T0) / MIN).toBe(10); // el wok tiene dos puestos: espera a que salga el primero
  });
});

describe("cuenta", () => {
  it("repartir nunca pierde un céntimo", () => {
    for (const [t, n] of [[1000, 3], [1, 4], [9999, 7]] as const) expect(repartir(t, n).reduce((a, b) => a + b)).toBe(t);
  });
  it("cada quien paga lo suyo y su parte de lo compartido", () => {
    const c = reconstruir(armar([abrir("c", 3, 3), pedir("c", "a", "lomo", 1), pedir("c", "b", "agua", 2), pedir("c", "d", "ceviche", 0)]).todos()).cuentas.get("c")!;
    expect(porAsiento(c)).toEqual([{ asiento: 1, monto: 5200 + 2100 }, { asiento: 2, monto: 600 + 2100 }]);
    expect(porAsiento(c).reduce((x, y) => x + y.monto, 0)).toBe(total(c));
  });
  it("el servicio de muestra es coherente", () => {
    const e = reconstruir(servicioDeMuestra(T0) as Evento[]);
    expect([...e.mesas.keys()].sort((a, b) => a - b)).toEqual([1, 3, 5, 7, 9]);
    expect(planificar(e, T0).length).toBeGreaterThan(2);
  });
});

describe("lo que cabe en la mesa", () => {
  it("muestra todo si entra y, si no, deja sitio para el aviso", () => {
    expect(caben(2, 105, 50, 40)).toBe(2);
    expect(caben(5, 105, 50, 40)).toBe(1);
    expect(caben(5, 300, 74, 40)).toBe(3);
    expect(caben(3, 30, 50, 40)).toBe(0);
  });
});
