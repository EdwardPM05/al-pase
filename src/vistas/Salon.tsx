import { useLayoutEffect, useRef, useState } from "react";
import { MESAS, TIEMPOS } from "../motor/carta";
import { pagado, total, type Cuenta, type Estado } from "../motor/estado";
import { foto3d } from "../platos3d/Plato3D";
import { caben, minutos } from "../ui";

/** Qué necesita la mesa ahora mismo, lo más urgente primero. */
export function situacion(c: Cuenta, ahora: number): { clase: string; texto: string } {
  const de = (e: string) => c.items.filter((i) => i.estado === e);
  const listos = de("listo");
  if (listos.length) return { clase: "recoger", texto: `Recoger ${listos.length}` };
  const cocina = c.items.filter((i) => i.estado === "marchado" || i.estado === "empezado");
  if (cocina.length) return { clase: "cocina", texto: `${TIEMPOS[Math.max(...cocina.map((i) => i.tiempo))]} en cocina` };
  const anotados = de("anotado");
  if (anotados.length) return { clase: "marchar", texto: `Marchar ${TIEMPOS[Math.min(...anotados.map((i) => i.tiempo))]!.toLowerCase()}` };
  if (!c.items.length) return { clase: "marchar", texto: "Tomar pedido" };
  const ultimo = Math.max(...c.items.map((i) => i.desde.servido ?? 0));
  if (total(c) > pagado(c) && minutos(ahora - ultimo) >= 12) return { clase: "marchar", texto: "¿Postre o cuenta?" };
  return { clase: "comiendo", texto: "Comiendo" };
}

/** Lo que ya está en la mesa: los platos que caben enteros y, si sobran, cuántos más hay. */
function Servido({ platos }: { platos: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(0);
  useLayoutEffect(() => {
    const e = ref.current!;
    const medir = () => setN(caben(platos.length, e.clientWidth, parseFloat(getComputedStyle(e).getPropertyValue("--paso")), 40));
    medir();
    const o = new ResizeObserver(medir);
    o.observe(e);
    return () => o.disconnect();
  }, [platos.length]);
  return (
    <span ref={ref} className="servido" aria-hidden="true">
      {platos.slice(0, n).map((p, i) => (
        <img key={i} src={foto3d(p)} alt="" />
      ))}
      {platos.length > n && <em>+{platos.length - n}</em>}
    </span>
  );
}

export function Salon({ estado, ahora }: { estado: Estado; ahora: number }) {
  const abiertas = estado.mesas.size;
  const gente = [...estado.mesas.values()].reduce((s, id) => s + estado.cuentas.get(id)!.personas, 0);
  return (
    <>
      <header className="titulo">
        <h1>Salón</h1>
        <p>
          {abiertas} de {MESAS.length} mesas ocupadas, {gente} personas
        </p>
      </header>
      <ul className="plano">
        {MESAS.map((m) => {
          const c = estado.cuentas.get(estado.mesas.get(m.n) ?? "");
          const s = c ? situacion(c, ahora) : { clase: "libre", texto: "Libre" };
          // Encima de la mesa va lo que ya les sirvieron, lo último primero.
          const servidos = c?.items.filter((i) => i.estado === "servido").map((i) => i.plato).reverse() ?? [];
          const lado = Math.ceil(m.sitios / 2);
          return (
            <li key={m.n} className={m.sitios > 4 ? "larga" : ""}>
              <a href={`#mesa/${m.n}`} className={s.clase}>
                {[0, 1].map((fila) => (
                  <span key={fila} className="sillas" aria-hidden="true">
                    {Array.from({ length: fila ? m.sitios - lado : lado }, (_, i) => (
                      <i key={i} className={c && fila * lado + i < c.personas ? "con" : ""} />
                    ))}
                  </span>
                ))}
                <span className="tablero">
                  <b>{m.n}</b>
                  <Servido platos={servidos} />
                  <strong>{s.texto}</strong>
                  <small>{c ? `${c.personas} personas, ${minutos(ahora - c.abierta)} min` : `${m.sitios} sitios`}</small>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}
