import { useState } from "react";
import { plato } from "../motor/carta";
import { porAsiento, repartir } from "../motor/cuenta";
import { pagado, total, type Cuenta, type Estado } from "../motor/estado";
import type { Medio } from "../motor/eventos";
import { anotar } from "../sala";
import { Icono, minutos, soles } from "../ui";

const MEDIOS: [Medio, string][] = [["yape", "Yape"], ["tarjeta", "Tarjeta"], ["efectivo", "Efectivo"]];

export function Caja({ estado, ahora, id }: { estado: Estado; ahora: number; id?: string }) {
  const c = id ? estado.cuentas.get(id) : undefined;
  if (c) return <Cobro c={c} />;
  const abiertas = [...estado.mesas.values()].map((x) => estado.cuentas.get(x)!).filter((x) => x.items.length);
  const cerradas = [...estado.cuentas.values()].filter((x) => x.cerrada !== undefined).sort((a, b) => b.cerrada! - a.cerrada!);
  return (
    <>
      <h1>Caja</h1>
      <p className="bajo">
        {abiertas.length ? `Por cobrar: ${soles(abiertas.reduce((s, x) => s + total(x) - pagado(x), 0))}` : "No hay cuentas abiertas."}
        {cerradas.length > 0 && `. Cobrado hoy: ${soles(cerradas.reduce((s, x) => s + pagado(x), 0))}`}
      </p>
      <ul className="cuentas">
        {abiertas.map((x) => (
          <li key={x.id}>
            <a href={`#caja/${x.id}`}>
              <b>Mesa {x.mesa}</b>
              <small>
                {x.personas} personas, {minutos(ahora - x.abierta)} min
              </small>
              <strong>{soles(total(x) - pagado(x))}</strong>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function Cobro({ c }: { c: Cuenta }) {
  const [modo, setModo] = useState<"todo" | "igual" | "asiento">("todo");
  const [partes, setPartes] = useState(c.personas);
  const [medio, setMedio] = useState<Medio>("yape");
  const t = total(c);
  const debe = t - pagado(c);
  const filas = new Map<string, number>();
  for (const i of c.items) filas.set(i.plato, (filas.get(i.plato) ?? 0) + 1);

  const partesDe: { de: string; monto: number }[] =
    modo === "todo" ? [{ de: "Todo", monto: debe }] : modo === "igual" ? repartir(t, partes).map((monto, i) => ({ de: `Parte ${i + 1} de ${partes}`, monto })) : porAsiento(c).map((x) => ({ de: `Persona ${x.asiento}`, monto: x.monto }));
  const hecho = (de: string) => c.pagos.some((p) => p.de === de);
  // Si se cambia de forma a mitad de cobro, ninguna parte puede pasarse de lo que falta.
  const cobrar = (de: string, monto: number) => {
    const m = Math.min(monto, debe);
    if (m > 0) anotar({ t: "pagar", cuenta: c.id, monto: m, medio, de });
  };
  const faltaCocina = c.items.filter((i) => i.estado !== "servido").length;

  return (
    <>
      <header className="titulo">
        <a href="#caja" aria-label="Volver a caja" className="redondo">
          <Icono n="volver" />
        </a>
        <h1>Mesa {c.mesa}</h1>
      </header>
      <div className="mesa">
        <section className="boleta">
          <ul>
            {[...filas].map(([p, n]) => (
              <li key={p}>
                <span>
                  {n} {plato(p).nombre}
                </span>
                <b>{soles(n * plato(p).precio)}</b>
              </li>
            ))}
          </ul>
          <p className="suma">
            Total <b>{soles(t)}</b>
          </p>
          {c.pagos.map((p, i) => (
            <p key={i} className="pago">
              {p.de}, {p.medio} <b>− {soles(p.monto)}</b>
            </p>
          ))}
          <p className="suma falta">
            Falta <b>{soles(debe)}</b>
          </p>
        </section>
        <section>
          {c.cerrada !== undefined ? (
            <p className="en-pase">
              <Icono n="check" /> Cuenta cerrada. La mesa quedó libre.
            </p>
          ) : debe <= 0 ? (
            <>
              <p>Está todo pagado{faltaCocina ? `, pero quedan ${faltaCocina} platos sin servir` : ""}.</p>
              <button type="button" className="fuerte" onClick={() => anotar({ t: "cerrar", cuenta: c.id })}>
                Cerrar y liberar la mesa
              </button>
            </>
          ) : (
            <>
              <div className="tiempos" role="group" aria-label="Cómo dividir">
                {([["todo", "Todo junto"], ["igual", "En partes iguales"], ["asiento", "Cada quien lo suyo"]] as const).map(([k, n]) => (
                  <button type="button" key={k} aria-pressed={modo === k} onClick={() => setModo(k)}>
                    {n}
                  </button>
                ))}
              </div>
              {modo === "igual" && (
                <div className="numeros">
                  {Array.from({ length: Math.max(8, c.personas) - 1 }, (_, i) => i + 2).map((n) => (
                    <button type="button" key={n} aria-pressed={partes === n} onClick={() => setPartes(n)}>
                      {n}
                    </button>
                  ))}
                </div>
              )}
              {modo === "asiento" && <p className="bajo">Lo que se compartió se reparte entre quienes pidieron algo.</p>}
              <div className="medios" role="group" aria-label="Medio de pago">
                {MEDIOS.map(([k, n]) => (
                  <button type="button" key={k} aria-pressed={medio === k} onClick={() => setMedio(k)}>
                    {n}
                  </button>
                ))}
              </div>
              <ul className="partes">
                {partesDe.map((p) => (
                  <li key={p.de}>
                    <span>{p.de}</span>
                    {hecho(p.de) ? (
                      <em>Pagado</em>
                    ) : (
                      <button type="button" className="fuerte" onClick={() => cobrar(p.de, p.monto)}>
                        Cobrar {soles(Math.min(p.monto, debe))}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </>
  );
}
