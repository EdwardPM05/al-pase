import { useEffect, useRef, useState } from "react";
import { plato } from "../motor/carta";

export const foto3d = (id: string) => `${import.meta.env.BASE_URL}platos/${id}.webp`;

const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
/** En un equipo muy justo se queda la imagen, que sale del mismo modelo. */
const justo = (nav.hardwareConcurrency ?? 4) <= 2 || (nav.deviceMemory ?? 4) <= 2 || !!nav.connection?.saveData;
const quieto = matchMedia("(prefers-reduced-motion: reduce)");

/** El plato en 3D: gira solo y se puede girar con el dedo. Mientras carga, o si no hay WebGL, se ve su imagen. */
export function Plato3D({ id }: { id: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const estudio = useRef<Awaited<ReturnType<typeof abrir>> | null>(null);
  const actual = useRef(id);
  actual.current = id;
  const [vivo, setVivo] = useState("");

  useEffect(() => {
    if (justo) return;
    let cerrado = false;
    abrir(caja.current!, () => actual.current, (x) => !cerrado && setVivo(x))
      .then((e) => (cerrado ? e.cerrar() : (estudio.current = e)))
      .catch(() => setVivo("")); // sin WebGL: queda la imagen
    return () => {
      cerrado = true;
      estudio.current?.cerrar();
      estudio.current = null;
    };
  }, []);
  useEffect(() => estudio.current?.poner(id), [id]);
  return (
    <div ref={caja} className={`plato3d${vivo === id ? " vivo" : ""}`} role="img" aria-label={`${plato(id).nombre} en 3D. Se puede girar.`}>
      <img src={foto3d(id)} alt="" width="560" height="420" />
    </div>
  );
}

async function abrir(caja: HTMLElement, cual: () => string, listo: (id: string) => void) {
  const { montarEstudio } = await import("./estudio");
  const lienzo = document.createElement("canvas");
  const e = montarEstudio(lienzo);
  caja.append(lienzo);
  let dpr = Math.min(devicePixelRatio, 2);
  let [cuadro, antes, impulso, lentos, sucio] = [0, 0, 0, 0, true];
  let tocado = quieto.matches;
  let agarre: number | null = null;

  const pinta = (t: number) => {
    cuadro = requestAnimationFrame(pinta);
    const dt = Math.min(0.1, (t - antes) / 1000 || 0);
    antes = t;
    if (!tocado) impulso = 0.35;
    else if (agarre === null) impulso *= Math.exp(-dt * 3.2);
    if (agarre === null) e.giro.rotation.y += impulso * dt;
    if (!sucio && Math.abs(impulso) < 0.004 && agarre === null) return;
    sucio = false;
    e.pintar();
    // Si el equipo no llega a unos 28 cuadros por segundo, baja la resolución; si aun así no llega, deja de girar solo.
    lentos = dt > 0.036 ? lentos + 1 : Math.max(0, lentos - 1);
    if (lentos > 24) {
      lentos = 0;
      if (dpr > 1) medir((dpr = 1));
      else tocado = true;
    }
  };
  const medir = (d = dpr) => {
    const { clientWidth: w, clientHeight: h } = caja;
    if (!w || !h) return;
    e.medir(w, h, d);
    sucio = true;
  };
  const poner = (id: string) => {
    e.poner(id);
    e.giro.rotation.y = 0.12;
    sucio = true;
    medir();
    e.pintar();
    listo(id);
  };
  const baja = (ev: PointerEvent) => {
    agarre = ev.clientX;
    tocado = true;
    impulso = 0;
    lienzo.setPointerCapture(ev.pointerId);
  };
  const mueve = (ev: PointerEvent) => {
    if (agarre === null) return;
    const d = (ev.clientX - agarre) * 0.011;
    agarre = ev.clientX;
    e.giro.rotation.y += d;
    impulso = d * 45;
    sucio = true;
  };
  const suelta = () => (agarre = null);
  lienzo.addEventListener("pointerdown", baja);
  lienzo.addEventListener("pointermove", mueve);
  lienzo.addEventListener("pointerup", suelta);
  lienzo.addEventListener("pointercancel", suelta);
  const tamano = new ResizeObserver(() => medir());
  tamano.observe(caja);
  // Fuera de la pantalla no se dibuja nada.
  const vista = new IntersectionObserver(([x]) => {
    cancelAnimationFrame(cuadro);
    if (x!.isIntersecting) cuadro = requestAnimationFrame((t) => ((antes = t), pinta(t)));
  });
  vista.observe(caja);
  poner(cual());
  return {
    poner,
    cerrar() {
      cancelAnimationFrame(cuadro);
      tamano.disconnect();
      vista.disconnect();
      lienzo.remove();
      e.cerrar();
    },
  };
}
