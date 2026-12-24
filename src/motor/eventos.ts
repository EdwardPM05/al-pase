import type { Alergeno, Tiempo } from "./carta.ts";

export type Medio = "efectivo" | "tarjeta" | "yape";

/** Lo que puede pasar en el salón. Nada se edita ni se borra: solo se agregan hechos. */
export type Hecho =
  | { t: "abrir"; cuenta: string; mesa: number; personas: number }
  | { t: "pedir"; cuenta: string; item: string; plato: string; asiento: number; nota?: string }
  | { t: "quitar"; item: string }
  | { t: "marchar"; cuenta: string; tiempo: Tiempo }
  | { t: "empezar"; item: string }
  | { t: "listo"; item: string }
  | { t: "servir"; item: string }
  | { t: "alergia"; cuenta: string; asiento: number; alergeno: Alergeno; si: boolean }
  | { t: "agotar"; plato: string; si: boolean }
  | { t: "pagar"; cuenta: string; monto: number; medio: Medio; de: string }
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
    for (const e of eventos) if (e.n > (this.porAparato.get(e.ap)?.length ?? 0)) this.espera.set(`${e.ap}:${e.n}`, e);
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

const HECHOS = new Set(["abrir", "pedir", "quitar", "marchar", "empezar", "listo", "servir", "alergia", "agotar", "pagar", "cerrar"]);

/** Lo que llega por la red no es de confianza: se revisa la forma antes de unirlo. */
export function esEvento(x: unknown): x is Evento {
  if (typeof x !== "object" || !x) return false;
  const e = x as Partial<Evento>;
  return (
    typeof e.ap === "string" && /^[\w-]{1,24}$/.test(e.ap) && Number.isSafeInteger(e.n) && e.n! > 0 && Number.isSafeInteger(e.l) && e.l! > 0 && Number.isFinite(e.hora) &&
    typeof e.h === "object" && !!e.h && HECHOS.has(e.h.t) && JSON.stringify(e.h).length < 600
  );
}
