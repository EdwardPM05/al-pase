import { useEffect, useRef, useState } from "react";
import { plato } from "../motor/carta";
import { Plato3D } from "../platos3d/Plato3D";
import { Icono, soles } from "../ui";

/** El plato de cerca, con lo que hay que preguntar antes de mandarlo a cocina. */
export function Ficha({ id, para, cerrar, agregar }: { id: string; para: string; cerrar: () => void; agregar: (nota: string, cuantos: number) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const p = plato(id);
  const [elige, setElige] = useState(p.opciones.map(() => 0));
  const [nota, setNota] = useState("");
  const [n, setN] = useState(1);
  useEffect(() => ref.current?.showModal(), []);
  // A la comanda solo va lo que cambia: lo normal no se escribe.
  const escrito = [...p.opciones.flatMap((o, i) => (elige[i] ? [o[elige[i]!]!] : [])), nota.trim()].filter(Boolean).join(", ");
  return (
    <dialog ref={ref} className="ficha" onClose={cerrar} onClick={(e) => e.target === ref.current && ref.current.close()} aria-labelledby="ficha-nombre">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          agregar(escrito, n);
        }}
      >
        <Plato3D id={id} />
        <button type="button" className="redondo cerrar" onClick={() => ref.current?.close()} aria-label="Cerrar">
          <Icono n="quitar" />
        </button>
        <div className="ficha-datos">
          <h2 id="ficha-nombre">{p.nombre}</h2>
          <p>{p.detalle}</p>
          {p.lleva.length > 0 && <p className="lleva">Lleva {p.lleva.join(", ")}.</p>}
          {p.opciones.map((o, i) => (
            <div key={o[0]} className="tiempos" role="group" aria-label={`Cómo lo quiere, opción ${i + 1}`}>
              {o.map((x, k) => (
                <button type="button" key={x} aria-pressed={elige[i] === k} onClick={() => setElige(elige.map((v, j) => (j === i ? k : v)))}>
                  {x}
                </button>
              ))}
            </div>
          ))}
          <input maxLength={80} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Algo más para cocina" aria-label="Nota para cocina" />
          <div className="ficha-pie">
            <div className="cuantos">
              <button type="button" className="redondo" onClick={() => setN(n - 1)} disabled={n <= 1} aria-label="Uno menos">
                <Icono n="menos" />
              </button>
              <output aria-live="polite">{n}</output>
              <button type="button" className="redondo" onClick={() => setN(n + 1)} disabled={n >= 12} aria-label="Uno más">
                <Icono n="mas" />
              </button>
            </div>
            <button className="fuerte">
              Agregar {soles(p.precio * n)}
              <small>{para}</small>
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
