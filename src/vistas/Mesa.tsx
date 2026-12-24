import { useState } from "react";
import { ALERGENOS, CARTA, MESAS, plato, TIEMPOS, type Tiempo } from "../motor/carta";
import { choques, total, type Estado, type Item } from "../motor/estado";
import { anotar, nuevoId } from "../sala";
import { Icono, minutos, soles } from "../ui";

const DICE: Record<Item["estado"], string> = { anotado: "Anotado", marchado: "En cola", empezado: "Al fuego", listo: "Listo", servido: "Servido" };

export function Mesa({ estado, ahora, n }: { estado: Estado; ahora: number; n: number }) {
  const mesa = MESAS.find((m) => m.n === n);
  const c = estado.cuentas.get(estado.mesas.get(n) ?? "");
  const [personas, setPersonas] = useState(Math.min(2, mesa?.sitios ?? 2));
  const [asiento, setAsiento] = useState(0);
  const [tiempo, setTiempo] = useState<Tiempo>(0);
  const [notando, setNotando] = useState<string | null>(null);
  const [nota, setNota] = useState("");

  const cabeza = (
    <header className="titulo">
      <a href="#salon" aria-label="Volver al salón" className="redondo">
        <Icono n="volver" />
      </a>
      <h1>Mesa {n}</h1>
      {c && <span>{minutos(ahora - c.abierta)} min</span>}
    </header>
  );
  if (!mesa) return <>{cabeza}<p>Esa mesa no existe.</p></>;
  if (!c)
    return (
      <>
        {cabeza}
        <p className="bajo">¿Cuántas personas son?</p>
        <div className="numeros">
          {Array.from({ length: mesa.sitios }, (_, i) => (
            <button type="button" key={i} aria-pressed={personas === i + 1} onClick={() => setPersonas(i + 1)}>
              {i + 1}
            </button>
          ))}
        </div>
        <button type="button" className="fuerte" onClick={() => anotar({ t: "abrir", cuenta: nuevoId(), mesa: n, personas })}>
          Abrir mesa
        </button>
      </>
    );

  const suyas = c.alergias[asiento] ?? [];
  const pedir = (id: string, conNota?: string) => {
    anotar({ t: "pedir", cuenta: c.id, item: nuevoId(), plato: id, asiento, ...(conNota && { nota: conNota.slice(0, 80) }) });
    setNotando(null);
    setNota("");
  };
  return (
    <>
      {cabeza}
      <div className="mesa">
        <section>
          <div className="asientos" role="group" aria-label="Para quién es">
            {Array.from({ length: c.personas + 1 }, (_, i) => (
              <button type="button" key={i} aria-pressed={asiento === i} onClick={() => setAsiento(i)} className={c.alergias[i]?.length ? "con-alergia" : ""}>
                {i ? i : "Compartir"}
              </button>
            ))}
          </div>
          {asiento > 0 && (
            <details className="alergias" open={suyas.length > 0}>
              <summary>{suyas.length ? `Persona ${asiento}, alergia: ${suyas.join(", ")}` : `Persona ${asiento}: ¿alguna alergia?`}</summary>
              <div>
                {ALERGENOS.map((a) => (
                  <label key={a}>
                    <input type="checkbox" checked={suyas.includes(a)} onChange={(e) => anotar({ t: "alergia", cuenta: c.id, asiento, alergeno: a, si: e.target.checked })} />
                    {a}
                  </label>
                ))}
              </div>
            </details>
          )}
          <div className="tiempos" role="group" aria-label="Carta">
            {TIEMPOS.map((t, i) => (
              <button type="button" key={t} aria-pressed={tiempo === i} onClick={() => setTiempo(i as Tiempo)}>
                {t}
              </button>
            ))}
          </div>
          <ul className="carta">
            {CARTA.filter((p) => p.tiempo === tiempo).map((p) => {
              const no = choques(c, p.id, asiento);
              const agotado = estado.agotados.has(p.id);
              return (
                <li key={p.id}>
                  <button type="button" className="plato" disabled={agotado || no.length > 0} onClick={() => pedir(p.id)}>
                    <span>{p.nombre}</span>
                    <b>{soles(p.precio)}</b>
                    <small className={no.length ? "mal" : ""}>{no.length ? `Lleva ${no.join(" y ")}` : agotado ? "Agotado" : `${p.minutos} min`}</small>
                  </button>
                  {!agotado && !no.length && (
                    <button type="button" className="nota" onClick={() => setNotando(notando === p.id ? null : p.id)} aria-expanded={notando === p.id}>
                      Con nota
                    </button>
                  )}
                  {notando === p.id && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        pedir(p.id, nota.trim());
                      }}
                    >
                      <input autoFocus maxLength={80} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Sin cebolla" aria-label={`Nota para ${p.nombre}`} />
                      <button className="fuerte">Agregar</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        <section className="pedido">
          {!c.items.length && <p className="bajo">Elige platos de la carta. Nada sale a cocina hasta que lo marches.</p>}
          {TIEMPOS.map((t, i) => {
            const items = c.items.filter((x) => x.tiempo === i);
            if (!items.length) return null;
            const faltan = items.filter((x) => x.estado === "anotado").length;
            const listos = items.filter((x) => x.estado === "listo");
            return (
              <div key={t} className="tanda">
                <h2>{t}</h2>
                <ul>
                  {items.map((x) => (
                    <li key={x.id} className={x.estado}>
                      <span>
                        {plato(x.plato).nombre}
                        <small>
                          {x.asiento ? `Persona ${x.asiento}` : "Para compartir"}
                          {x.nota && `, ${x.nota}`}
                        </small>
                      </span>
                      <em>{DICE[x.estado]}</em>
                      {(x.estado === "anotado" || x.estado === "marchado") && (
                        <button type="button" className="redondo" onClick={() => anotar({ t: "quitar", item: x.id })} aria-label={`Quitar ${plato(x.plato).nombre}`}>
                          <Icono n="quitar" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {listos.length > 0 && (
                  <button type="button" className="servir" onClick={() => anotar(...listos.map((x) => ({ t: "servir" as const, item: x.id })))}>
                    Ya los llevé a la mesa
                  </button>
                )}
                {faltan > 0 && (
                  <button type="button" className="fuerte" onClick={() => anotar({ t: "marchar", cuenta: c.id, tiempo: i as Tiempo })}>
                    Marchar {t.toLowerCase()} ({faltan})
                  </button>
                )}
              </div>
            );
          })}
          {c.items.length > 0 && (
            <a className="a-caja" href={`#caja/${c.id}`}>
              Pedir la cuenta, {soles(total(c))}
            </a>
          )}
        </section>
      </div>
    </>
  );
}
