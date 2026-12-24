import { MESAS, TIEMPOS } from "../motor/carta";
import { pagado, total, type Cuenta, type Estado } from "../motor/estado";
import { minutos } from "../ui";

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

export function Salon({ estado, ahora }: { estado: Estado; ahora: number }) {
  const abiertas = estado.mesas.size;
  const gente = [...estado.mesas.values()].reduce((s, id) => s + estado.cuentas.get(id)!.personas, 0);
  return (
    <>
      <h1>Salón</h1>
      <p className="bajo">
        {abiertas} de {MESAS.length} mesas ocupadas, {gente} personas.
      </p>
      <ul className="mesas">
        {MESAS.map((m) => {
          const c = estado.cuentas.get(estado.mesas.get(m.n) ?? "");
          const s = c ? situacion(c, ahora) : { clase: "libre", texto: "Libre" };
          return (
            <li key={m.n} className={m.sitios > 4 ? "larga" : ""}>
              <a href={`#mesa/${m.n}`} className={s.clase}>
                <b>{m.n}</b>
                <span>{s.texto}</span>
                <small>{c ? `${c.personas} personas, ${minutos(ahora - c.abierta)} min` : `${m.sitios} sitios`}</small>
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}
