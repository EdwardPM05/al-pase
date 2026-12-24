import { useState } from "react";
import { ALERGENOS, CARTA, plato, TIEMPOS, type Alergeno } from "../motor/carta";
import { FOTOS } from "../datos/fotos";
import { foto3d, Plato3D } from "../platos3d/Plato3D";
import { Icono, soles } from "../ui";

/** La carta para quien viene a comer: cada plato en 3D, su foto real y un filtro de alergias. */
export function Carta({ agotados }: { agotados: Set<string> }) {
  const [id, setId] = useState("ceviche");
  const [no, setNo] = useState<Alergeno[]>([]);
  const p = plato(id);
  const evita = (x: { lleva: Alergeno[] }) => x.lleva.filter((a) => no.includes(a));
  const f = FOTOS[id];
  const ir = (d: number) => setId(CARTA[(CARTA.indexOf(p) + d + CARTA.length) % CARTA.length]!.id);
  const mal = evita(p);
  return (
    <div className="muestrario">
      <section className="escenario" aria-live="polite">
        <Plato3D id={id} />
        <div className="cartel">
          <h1>{p.nombre}</h1>
          <p>{p.detalle}</p>
          <p className="precio">{agotados.has(id) ? "Hoy se agotó" : soles(p.precio)}</p>
          <p className={mal.length ? "aviso-alergia" : "lleva"}>
            {mal.length ? (
              <>
                <Icono n="alerta" /> Lleva {mal.join(" y ")}
              </>
            ) : p.lleva.length ? (
              `Lleva ${p.lleva.join(", ")}`
            ) : (
              "Sin alérgenos declarados"
            )}
          </p>
        </div>
        {f && (
          <figure key={id} className="real">
            <img src={`${import.meta.env.BASE_URL}fotos/${id}.webp`} alt={`Foto de ${p.nombre.toLowerCase()}`} width={f.w} height={f.h} />
            <figcaption>
              Foto: <a href={f.pagina} target="_blank" rel="noreferrer">{f.autor}</a>, {f.lic_url ? <a href={f.lic_url} target="_blank" rel="noreferrer">{f.licencia}</a> : f.licencia}
            </figcaption>
          </figure>
        )}
        <div className="pasar">
          <button type="button" className="redondo" onClick={() => ir(-1)} aria-label="Plato anterior">
            <Icono n="volver" />
          </button>
          <button type="button" className="redondo sig" onClick={() => ir(1)} aria-label="Plato siguiente">
            <Icono n="volver" />
          </button>
        </div>
      </section>
      <section className="lista">
        <fieldset className="sin">
          <legend>¿Qué no puedes comer?</legend>
          {ALERGENOS.map((a) => (
            <label key={a}>
              <input type="checkbox" checked={no.includes(a)} onChange={(e) => setNo(e.target.checked ? [...no, a] : no.filter((x) => x !== a))} />
              {a}
            </label>
          ))}
        </fieldset>
        {TIEMPOS.map((t, i) => (
          <div key={t}>
            <h2>{t}</h2>
            <ul>
              {CARTA.filter((x) => x.tiempo === i).map((x) => {
                const lleva = evita(x);
                return (
                  <li key={x.id}>
                    <button type="button" aria-pressed={x.id === id} className={lleva.length || agotados.has(x.id) ? "evitar" : ""} onClick={() => setId(x.id)}>
                      <img src={foto3d(x.id)} alt="" loading="lazy" width="560" height="420" />
                      <span>
                        {x.nombre}
                        {lleva.length > 0 && <small>Lleva {lleva.join(" y ")}</small>}
                        {agotados.has(x.id) && <small>Agotado</small>}
                      </span>
                      <b>{(x.precio / 100).toFixed(0)}</b>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <p className="nota-pie">Avisa de tus alergias a quien te atiende.</p>
      </section>
    </div>
  );
}
