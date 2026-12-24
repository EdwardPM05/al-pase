import { useState } from "react";
import { ALERGENOS, CARTA, MESAS, plato, TIEMPOS, type Tiempo } from "../motor/carta";
import { choques, total, type Estado, type Item } from "../motor/estado";
import { anotar, nuevoId } from "../sala";
import { foto3d } from "../platos3d/Plato3D";
import { Icono, minutos, soles } from "../ui";
import { Ficha } from "./Ficha";

const DICE: Record<Item["estado"], string> = { anotado: "Anotado", marchado: "En cola", empezado: "Al fuego", listo: "Listo", servido: "Servido" };

export function Mesa({ estado, ahora, n }: { estado: Estado; ahora: number; n: number }) {
  const mesa = MESAS.find((m) => m.n === n);
  const c = estado.cuentas.get(estado.mesas.get(n) ?? "");
  const [personas, setPersonas] = useState(Math.min(2, mesa?.sitios ?? 2));
  const [asiento, setAsiento] = useState(0);
  const [tiempo, setTiempo] = useState<Tiempo>(0);
  const [viendo, setViendo] = useState<string | null>(null);
  const [mudando, setMudando] = useState(false);

  const cabeza = (
    <header className="titulo">
      <a href="#salon" aria-label="Volver al salón" className="redondo">
        <Icono n="volver" />
      </a>
      <h1>Mesa {n}</h1>
      {c && (
        <>
          <p>
            {c.personas} personas, {minutos(ahora - c.abierta)} min
          </p>
          <button type="button" aria-expanded={mudando} onClick={() => setMudando(!mudando)}>
            <Icono n="mover" /> Cambiar de mesa
          </button>
        </>
      )}
    </header>
  );
  if (!mesa) return <>{cabeza}<p className="bajo">Esa mesa no existe.</p></>;
  if (!c)
    return (
      <>
        {cabeza}
        <h2 className="pregunta">¿Cuántas personas son?</h2>
        <div className="comensales">
          {Array.from({ length: mesa.sitios }, (_, i) => (
            <button type="button" key={i} aria-pressed={personas === i + 1} onClick={() => setPersonas(i + 1)}>
              {i + 1}
            </button>
          ))}
        </div>
        <button type="button" className="abrir" onClick={() => anotar({ t: "abrir", cuenta: nuevoId(), mesa: n, personas })}>
          Abrir mesa para {personas}
        </button>
      </>
    );

  const suyas = c.alergias[asiento] ?? [];
  const pedir = (id: string, nota = "", cuantos = 1) => {
    anotar(...Array.from({ length: cuantos }, () => ({ t: "pedir" as const, cuenta: c.id, item: nuevoId(), plato: id, asiento, ...(nota && { nota: nota.slice(0, 140) }) })));
    setViendo(null);
  };
  const porMarchar = c.items.filter((x) => x.estado === "anotado").length;
  return (
    <>
      {cabeza}
      {mudando && (
        <div className="mudanza">
          <p>¿A qué mesa se cambian?</p>
          <div className="numeros">
            {MESAS.filter((m) => !estado.mesas.has(m.n)).map((m) => (
              <button
                type="button"
                key={m.n}
                onClick={() => {
                  anotar({ t: "mover", cuenta: c.id, mesa: m.n });
                  location.hash = `mesa/${m.n}`;
                }}
              >
                {m.n} <small>{m.sitios} sitios</small>
              </button>
            ))}
          </div>
        </div>
      )}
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
          <ul className={`carta${CARTA.filter((p) => p.tiempo === tiempo).length === 4 ? " cuatro" : ""}`}>
            {CARTA.filter((p) => p.tiempo === tiempo).map((p) => {
              const no = choques(c, p.id, asiento);
              const agotado = estado.agotados.has(p.id);
              const cuantos = c.items.filter((x) => x.plato === p.id).length;
              return (
                <li key={p.id} className={agotado || no.length ? "cerrado" : ""}>
                  <button type="button" className="plato" disabled={agotado || no.length > 0} onClick={() => setViendo(p.id)}>
                    <img src={foto3d(p.id)} alt="" width="560" height="420" />
                    <span>{p.nombre}</span>
                    <small className={no.length ? "mal" : ""}>{no.length ? `Lleva ${no.join(" y ")}` : agotado ? "Agotado" : `${p.minutos} min`}</small>
                    <b>{soles(p.precio)}</b>
                  </button>
                  {!agotado && !no.length && (
                    <button type="button" className="rapido" onClick={() => pedir(p.id)} aria-label={`Agregar ${p.nombre} como sale normalmente`}>
                      <Icono n="mas" />
                    </button>
                  )}
                  {cuantos > 0 && <span className="van">Van {cuantos}</span>}
                </li>
              );
            })}
          </ul>
        </section>
        <section className="pedido" id="pedido">
          {!c.items.length && <p className="bajo">Sin platos todavía</p>}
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
                      <img src={foto3d(x.plato)} alt="" />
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
      {porMarchar > 0 && (
        <button type="button" className="fuerte ver-pedido" onClick={() => document.getElementById("pedido")?.scrollIntoView({ behavior: "smooth" })}>
          Ver pedido: {porMarchar} por marchar
        </button>
      )}
      {viendo && <Ficha id={viendo} para={asiento ? `Persona ${asiento}` : "Para compartir"} cerrar={() => setViendo(null)} agregar={(nota, n) => pedir(viendo, nota, n)} />}
    </>
  );
}
