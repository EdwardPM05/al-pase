import { useEffect, useState } from "react";
import { planificar } from "./motor/cocina";
import { esMuestra, reiniciar, useSala } from "./sala";
import { Icono } from "./ui";
import { Caja } from "./vistas/Caja";
import { Carta } from "./vistas/Carta";
import { Cocina } from "./vistas/Cocina";
import { Mesa } from "./vistas/Mesa";
import { Salon } from "./vistas/Salon";

/** Con ?carta la app muestra solo la carta: es la dirección para el código QR de las mesas. */
const soloCarta = new URLSearchParams(location.search).has("carta");

const leer = () => {
  const [vista = "salon", id] = location.hash.slice(1).split("/");
  return { vista: ["salon", "cocina", "caja", "mesa", "carta"].includes(vista) ? vista : "salon", id };
};

export function App() {
  const [{ vista, id }, setRuta] = useState(leer);
  const { estado, ahora, conexion } = useSala();
  useEffect(() => {
    const f = () => {
      setRuta(leer());
      scrollTo(0, 0);
    };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  if (soloCarta)
    return (
      <div className="app v-carta">
        <main>
          <Carta agotados={estado.agotados} />
        </main>
      </div>
    );
  const comandas = planificar(estado, ahora);
  const porEmpezar = comandas.flatMap((c) => c.turnos).filter((t) => t.item.estado === "marchado" && t.empieza <= ahora).length;
  const porServir = comandas.flatMap((c) => c.turnos).filter((t) => t.item.estado === "listo").length;
  const pestana = (k: string, n: string, aviso: number, que: string) => (
    <a href={`#${k}`} aria-current={vista === k || (vista === "mesa" && k === "salon") ? "page" : undefined}>
      <Icono n={k} />
      {n}
      {aviso > 0 && (
        <span className="globo" aria-label={`${aviso} ${que}`}>
          {aviso}
        </span>
      )}
    </a>
  );
  return (
    <div className={`app v-${vista}`}>
      <header className="alto">
        <strong>Al pase</strong>
        {esMuestra ? (
          <button type="button" onClick={reiniciar}>
            Reiniciar muestra
          </button>
        ) : (
          <span className={conexion === "conectado" ? "" : "fuera"}>{conexion === "conectado" ? "Conectado" : "Sin conexión, sigue anotando"}</span>
        )}
      </header>
      <main key={`${vista}${id}`}>
        {vista === "salon" && <Salon estado={estado} ahora={ahora} />}
        {vista === "mesa" && <Mesa estado={estado} ahora={ahora} n={Number(id)} />}
        {vista === "cocina" && <Cocina estado={estado} ahora={ahora} comandas={comandas} />}
        {vista === "carta" && <Carta agotados={estado.agotados} />}
        {vista === "caja" && <Caja estado={estado} ahora={ahora} id={id} />}
      </main>
      <nav aria-label="Áreas">
        {pestana("salon", "Salón", porServir, "platos por recoger")}
        {pestana("cocina", "Cocina", porEmpezar, "platos por empezar")}
        {pestana("caja", "Caja", 0, "")}
        {pestana("carta", "Carta", 0, "")}
      </nav>
    </div>
  );
}
