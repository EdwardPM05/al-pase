import { useState } from "react";
import { CARTA, ESTACIONES, plato, TIEMPOS, type Estacion } from "../motor/carta";
import type { Comanda, Turno } from "../motor/cocina";
import type { Estado } from "../motor/estado";
import { adelantar, anotar, esMuestra } from "../sala";
import { foto3d } from "../platos3d/Plato3D";
import { Icono, minutos } from "../ui";

export function Cocina({ estado, ahora, comandas }: { estado: Estado; ahora: number; comandas: Comanda[] }) {
  const [est, setEst] = useState<Estacion | null>(null);
  const [agotados, setAgotados] = useState(false);
  const activas = comandas
    .map((c) => ({ ...c, ver: c.turnos.filter((t) => !est || t.estacion === est) }))
    .filter((c) => c.ver.length && c.turnos.some((t) => t.item.estado !== "listo"));
  const enPase = comandas.filter((c) => c.turnos.every((t) => t.item.estado === "listo"));
  const cola = (e: Estacion) => comandas.flatMap((c) => c.turnos).filter((t) => t.estacion === e && t.item.estado !== "listo").length;

  return (
    <>
      <header className="titulo">
        <h1>Cocina</h1>
        {esMuestra && (
          <button type="button" onClick={() => adelantar(3)}>
            Adelantar 3 min
          </button>
        )}
        <button type="button" aria-expanded={agotados} onClick={() => setAgotados(!agotados)}>
          Agotados{estado.agotados.size > 0 && ` (${estado.agotados.size})`}
        </button>
      </header>
      {agotados && (
        <div className="agotados">
          {CARTA.map((p) => (
            <label key={p.id}>
              <input type="checkbox" checked={estado.agotados.has(p.id)} onChange={(e) => anotar({ t: "agotar", plato: p.id, si: e.target.checked })} />
              {p.nombre}
            </label>
          ))}
        </div>
      )}
      <div className="tiempos" role="group" aria-label="Estación">
        <button type="button" aria-pressed={!est} onClick={() => setEst(null)}>
          Todas
        </button>
        {(Object.keys(ESTACIONES) as Estacion[]).map((k) => (
          <button type="button" key={k} aria-pressed={est === k} onClick={() => setEst(k)}>
            {ESTACIONES[k].nombre} {cola(k) > 0 && <b>{cola(k)}</b>}
          </button>
        ))}
      </div>
      {enPase.length > 0 && (
        <p className="en-pase">
          <Icono n="check" /> Esperan al mozo: {enPase.map((c) => `mesa ${c.mesa} (${TIEMPOS[c.tiempo].toLowerCase()})`).join(", ")}
        </p>
      )}
      {!activas.length && <p className="bajo">No hay nada pendiente aquí.</p>}
      <div className="riel">
        {activas.map((c) => {
          const lleva = minutos(ahora - c.marchada);
          const alergias = Object.entries(estado.cuentas.get(c.cuenta)?.alergias ?? {}).filter(([, l]) => l.length);
          return (
            <article key={c.cuenta + c.tiempo} className={lleva >= 25 ? "tarde" : ""}>
              <header>
                <h2>Mesa {c.mesa}</h2>
                <span>{TIEMPOS[c.tiempo]}</span>
              </header>
              <p>
                {c.sale - ahora < 30000 ? "Sale ya" : <>Sale en <b>{minutos(c.sale - ahora)} min</b></>}, lleva {lleva}
              </p>
              {alergias.map(([quien, l]) => (
                <p key={quien} className="alergia">
                  <Icono n="alerta" /> Persona {quien}: alergia a {l.join(", ")}
                </p>
              ))}
              <ul>
                {[...c.ver].sort((a, b) => a.empieza - b.empieza).map((t) => (
                  <Linea key={t.item.id} t={t} ahora={ahora} />
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </>
  );
}

function Linea({ t, ahora }: { t: Turno; ahora: number }) {
  const { item } = t;
  const p = plato(item.plato);
  const nota = (
    <>
      {item.asiento > 0 && <small>Persona {item.asiento}</small>}
      {item.nota && <strong className="ojo">{item.nota}</strong>}
    </>
  );
  if (item.estado === "listo")
    return (
      <li className="hecho">
        <span>{p.nombre}</span>
        <em>Listo</em>
        <button type="button" className="redondo" onClick={() => anotar({ t: "devolver", item: item.id })} aria-label={`${p.nombre} todavía no está: volver al fuego`}>
          <Icono n="deshacer" />
        </button>
      </li>
    );
  if (item.estado === "empezado") {
    const f = Math.min(1, (ahora - t.empieza) / (p.minutos * 60000));
    return (
      <li>
        <button type="button" className="fuego" onClick={() => anotar({ t: "listo", item: item.id })}>
          <i style={{ scale: `${f} 1` }} />
          <img src={foto3d(p.id)} alt="" />
          <span>
            {p.nombre} {nota}
          </span>
          <em>{f >= 1 ? "¿Ya está?" : `${minutos(t.termina - ahora)} min`}</em>
          <Icono n="check" />
        </button>
      </li>
    );
  }
  const falta = t.empieza - ahora;
  return (
    <li>
      <button type="button" className={falta < 30000 ? "ya" : "aun"} onClick={() => anotar({ t: "empezar", item: item.id })}>
        <img src={foto3d(p.id)} alt="" />
        <span>
          {p.nombre} {nota}
        </span>
        <em>{falta < 30000 ? "Empieza ahora" : `Espera ${Math.max(1, minutos(falta))} min`}</em>
        <Icono n="fuego" />
      </button>
    </li>
  );
}
