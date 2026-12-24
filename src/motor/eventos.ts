import { ALERGENOS, type Alergeno, type Tiempo } from "./carta.ts";

export type Medio = "efectivo" | "tarjeta" | "yape";

/** Lo que puede pasar en el salón. Nada se edita ni se borra: solo se agregan hechos. */
export type Hecho =
  | { t: "abrir"; cuenta: string; mesa: number; personas: number }
  | { t: "pedir"; cuenta: string; item: string; plato: string; asiento: number; nota?: string }
  | { t: "quitar"; item: string }
  | { t: "marchar"; cuenta: string; tiempo: Tiempo }
  | { t: "empezar"; item: string }
  | { t: "listo"; item: string }
  | { t: "devolver"; item: string }
  | { t: "servir"; item: string }
  | { t: "alergia"; cuenta: string; asiento: number; alergeno: Alergeno; si: boolean }
  | { t: "agotar"; plato: string; si: boolean }
  | { t: "pagar"; cuenta: string; monto: number; medio: Medio; de: string }
  | { t: "mover"; cuenta: string; mesa: number }
  | { t: "cerrar"; cuenta: string };

export interface Evento {
  /** Aparato que lo registró y su número de orden ahí: juntos identifican el evento. */
  ap: string;
  n: number;
  /** Reloj de Lamport: ordena los eventos sin confiar en la hora de cada celular. */
  l: number;
  /** Hora en milisegundos; solo para mostrar minutos, nunca para ordenar. */
  hora: number;
  h: Hecho;
}

/** Hasta qué evento de cada aparato conoce alguien. */
export type Vector = Record<string, number>;

export const ordenar = (a: Evento, b: Evento) => a.l - b.l || (a.ap < b.ap ? -1 : a.ap > b.ap ? 1 : a.n - b.n);

/**
 * Bitácora que se puede unir con la de otro aparato en cualquier orden y cuantas veces sea:
 * si dos aparatos tienen los mismos eventos, ven exactamente lo mismo.
 */
export class Bitacora {
  private porAparato = new Map<string, Evento[]>();
  private espera = new Map<string, Evento>();
  private lamport = 0;
  readonly ap: string;

  constructor(ap: string, previos: Evento[] = []) {
    this.ap = ap;
    this.unir(previos);
  }

  agregar(h: Hecho, hora: number): Evento {
    const mios = this.porAparato.get(this.ap) ?? [];
    const e: Evento = { ap: this.ap, n: mios.length + 1, l: this.lamport + 1, hora, h };
    this.meter(e);
    return e;
  }

  /** Une eventos ajenos y devuelve los que eran nuevos. Los que llegan salteados esperan a su anterior. */
  unir(eventos: Evento[]): Evento[] {
    for (const e of eventos) if (e.n > (this.porAparato.get(e.ap)?.length ?? 0)) if (this.espera.size < 20000) this.espera.set(`${e.ap}:${e.n}`, e);
    const nuevos: Evento[] = [];
    let avanza = true;
    while (avanza) {
      avanza = false;
      for (const [k, e] of this.espera) {
        const tengo = this.porAparato.get(e.ap)?.length ?? 0;
        if (e.n > tengo + 1) continue;
        this.espera.delete(k);
        if (e.n <= tengo) continue;
        this.meter(e);
        nuevos.push(e);
        avanza = true;
      }
    }
    return nuevos;
  }

  vector(): Vector {
    return Object.fromEntries([...this.porAparato].map(([ap, l]) => [ap, l.length]));
  }

  /** Lo que le falta a quien tiene ese vector. */
  desde(v: Vector): Evento[] {
    return [...this.porAparato].flatMap(([ap, l]) => l.slice(Object.hasOwn(v, ap) ? v[ap] : 0));
  }

  todos(): Evento[] {
    return [...this.porAparato.values()].flat().sort(ordenar);
  }

  private meter(e: Evento) {
    const l = this.porAparato.get(e.ap);
    if (l) l.push(e);
    else this.porAparato.set(e.ap, [e]);
    this.lamport = Math.max(this.lamport, e.l);
  }
}

type Prueba = (x: unknown) => boolean;
const id: Prueba = (x) => typeof x === "string" && /^[\w-]{1,40}$/.test(x);
const entre = (a: number, b: number): Prueba => (x) => Number.isSafeInteger(x) && (x as number) >= a && (x as number) <= b;
const texto = (n: number): Prueba => (x) => typeof x === "string" && x.length <= n;
const siNo: Prueba = (x) => typeof x === "boolean";
const uno = (l: readonly unknown[]): Prueba => (x) => l.includes(x);
const quizas = (p: Prueba): Prueba => (x) => x === undefined || p(x);

/** Qué campos acepta cada hecho. Cualquier otro campo, o uno con otra forma, lo invalida. */
const CAMPOS: { [T in Hecho["t"]]: Record<Exclude<keyof Extract<Hecho, { t: T }>, "t">, Prueba> } = {
  abrir: { cuenta: id, mesa: entre(1, 99), personas: entre(1, 20) },
  pedir: { cuenta: id, item: id, plato: id, asiento: entre(0, 20), nota: quizas(texto(140)) },
  quitar: { item: id },
  marchar: { cuenta: id, tiempo: entre(0, 3) },
  empezar: { item: id },
  listo: { item: id },
  devolver: { item: id },
  servir: { item: id },
  alergia: { cuenta: id, asiento: entre(0, 20), alergeno: uno(ALERGENOS), si: siNo },
  agotar: { plato: id, si: siNo },
  pagar: { cuenta: id, monto: entre(1, 10_000_000), medio: uno(["efectivo", "tarjeta", "yape"]), de: texto(40) },
  mover: { cuenta: id, mesa: entre(1, 99) },
  cerrar: { cuenta: id },
};
function esHecho(x: unknown): x is Hecho {
  if (typeof x !== "object" || !x || Array.isArray(x)) return false;
  const h = x as Record<string, unknown>;
  if (typeof h.t !== "string" || !Object.hasOwn(CAMPOS, h.t)) return false;
  const campos = CAMPOS[h.t as Hecho["t"]] as Record<string, Prueba>;
  return Object.keys(h).every((k) => k === "t" || Object.hasOwn(campos, k)) && Object.entries(campos).every(([k, p]) => p(h[k]));
}

/** Tope del reloj de orden: sin él, un solo evento con un número enorme dejaría a los demás sin poder anotar. */
const TOPE = 1e9;

/** Lo que llega por la red no es de confianza: se revisa campo por campo antes de unirlo. */
export function esEvento(x: unknown): x is Evento {
  if (typeof x !== "object" || !x) return false;
  const e = x as Partial<Evento>;
  return typeof e.ap === "string" && /^[\w-]{1,24}$/.test(e.ap) && entre(1, TOPE)(e.n) && entre(1, TOPE)(e.l) && Number.isFinite(e.hora) && Math.abs(e.hora!) < 1e14 && esHecho(e.h);
}
