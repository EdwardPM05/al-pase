import { useState } from "react";
import { plato } from "../motor/carta";
import { cierre, exceso, pagadoPor, porAsiento, repartir } from "../motor/cuenta";
import { pagado, total, type Cuenta, type Estado } from "../motor/estado";
import type { Medio } from "../motor/eventos";
import { anotar } from "../sala";
import { foto3d } from "../platos3d/Plato3D";
import { Icono, minutos, soles } from "../ui";

const MEDIOS: [Medio, string][] = [["yape", "Yape"], ["tarjeta", "Tarjeta"], ["efectivo", "Efectivo"]];

export function Caja({ estado, ahora, id }: { estado: Estado; ahora: number; id?: string }) {
  const c = id ? estado.cuentas.get(id) : undefined;
  if (c) return <Cobro c={c} />;
  const abiertas = [...estado.mesas.values()].map((x) => estado.cuentas.get(x)!).filter((x) => x.items.length);
  const r = cierre(estado);
  const tope = Math.max(1, ...r.platos.map((x) => x.monto));
  return (
    <>
      <header className="titulo">
        <h1>Caja</h1>
        <p>{abiertas.length ? `Por cobrar: ${soles(abiertas.reduce((s, x) => s + Math.max(0, total(x) - pagado(x)), 0))}` : "No hay cuentas abiertas."}</p>
      </header>
      <div className="mesa">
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
      <section className="turno">
        <h2>El turno hasta ahora</h2>
        <dl>
          <div>
            <dt>Cobrado</dt>
            <dd>{soles(r.cobrado)}</dd>
          </div>
          <div>
            <dt>Consumo por persona</dt>
            <dd>{soles(r.promedio)}</dd>
          </div>
          {MEDIOS.map(([k, n]) => (
            <div key={k}>
              <dt>{n}</dt>
              <dd>{soles(r.medios[k])}</dd>
            </div>
          ))}
        </dl>
        <h3>Lo que más vendió</h3>
        <ol>
          {r.platos.slice(0, 6).map((x) => (
            <li key={x.id}>
              <img src={foto3d(x.id)} alt="" />
              <span>
                {plato(x.id).nombre}
                <i style={{ width: `${(x.monto / tope) * 100}%` }} />
              </span>
              <b>{x.n}</b>
            </li>
          ))}
        </ol>
      </section>
      </div>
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
  // Quien ya pagó y después pidió algo más solo debe la diferencia.
  const resta = (p: { de: string; monto: number }) => (modo === "todo" ? debe : Math.max(0, Math.min(p.monto - pagadoPor(c, p.de), debe)));
  const demas = exceso(c);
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
            Falta <b>{soles(Math.max(0, debe))}</b>
          </p>
          {demas > 0 && (
            <p className="devolver">
              Se cobró de más. Devolver <b>{soles(demas)}</b>
            </p>
          )}
        </section>
        <section className="cobro">
          {c.cerrada !== undefined ? (
            <p className="en-pase">
              <Icono n="check" /> Cuenta cerrada. La mesa quedó libre.
            </p>
          ) : debe <= 0 ? (
            <>
              <p>Está todo pagado{faltaCocina ? `, pero ${faltaCocina === 1 ? "queda un plato" : `quedan ${faltaCocina} platos`} sin servir` : ""}.</p>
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
                    {resta(p) <= 0 ? (
                      <em>Pagado</em>
                    ) : (
                      <button type="button" className="fuerte" onClick={() => anotar({ t: "pagar", cuenta: c.id, monto: resta(p), medio, de: p.de })}>
                        Cobrar {soles(resta(p))}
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
