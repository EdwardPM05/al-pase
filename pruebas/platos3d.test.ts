import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { armarPlato, RECETAS } from "../src/platos3d/recetas3d";

/** Todos los puntos de una pieza, vistos desde el grupo del plato. */
function puntos(pieza: THREE.Object3D, plato: THREE.Object3D, ver: (v: THREE.Vector3) => void) {
  plato.updateMatrixWorld(true);
  const aPlato = plato.matrixWorld.clone().invert();
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  pieza.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const p = o.geometry.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < (o instanceof THREE.InstancedMesh ? o.count : 1); k++) {
      m.identity();
      if (o instanceof THREE.InstancedMesh) o.getMatrixAt(k, m);
      m.premultiply(o.matrixWorld).premultiply(aPlato);
      for (let i = 0; i < p.count; i++) ver(v.fromBufferAttribute(p, i).applyMatrix4(m));
    }
  });
}
/** Altura de la cara de arriba de la loza a esa distancia del centro, leída de su propia malla. */
function superficie(perfil: THREE.Vector2[], r: number) {
  let y = -Infinity;
  for (let i = 1; i < perfil.length; i++) {
    const [a, b] = [perfil[i - 1]!, perfil[i]!];
    if (r < Math.min(a.x, b.x) || r > Math.max(a.x, b.x) || a.x === b.x) continue;
    y = Math.max(y, a.y + ((b.y - a.y) * (r - a.x)) / (b.x - a.x));
  }
  return y;
}
/** Cuánto se hunde y cuánto se sale la comida, en lo peor de todo el plato. */
function peor(id: string) {
  const g = armarPlato(id);
  const [base, ...resto] = g.children as THREE.Mesh[];
  const perfil = (base!.geometry as THREE.LatheGeometry).parameters?.points as THREE.Vector2[] | undefined;
  let hunde = 0;
  let sale = 0;
  for (const pieza of resto) {
    if (pieza.userData.libre) continue;
    puntos(pieza, g, ({ x, y, z }) => {
      if (perfil) {
        const r = Math.hypot(x, z);
        const borde = Math.max(...perfil.map((p) => p.x));
        sale = Math.max(sale, r - borde);
        hunde = Math.max(hunde, superficie(perfil, Math.min(r, borde - 0.001)) - y);
      } else {
        sale = Math.max(sale, Math.abs(x) - 1.45, Math.abs(z) - 0.85);
        hunde = Math.max(hunde, 0.12 - y);
      }
    });
  }
  return { hunde: +hunde.toFixed(3), sale: +sale.toFixed(3) };
}
const BEBIDAS = ["chicha", "limonada", "maracuya", "agua", "suspiro"];

describe("la comida se queda en su plato", () => {
  for (const id of Object.keys(RECETAS).filter((x) => !BEBIDAS.includes(x)))
    it(id, () => {
      const { hunde, sale } = peor(id);
      // Medidas en decímetros: 0.012 es poco más de un milímetro, lo que se aplasta algo blando al apoyarse.
      expect(hunde, `${id} atraviesa la loza`).toBeLessThan(0.012);
      expect(sale, `${id} pasa el borde`).toBeLessThanOrEqual(0);
    });
  it("en los vasos, el hielo y la espuma no atraviesan el vidrio", () => {
    for (const id of ["chicha", "limonada", "maracuya", "agua"]) {
      const plato = armarPlato(id);
      const vaso = plato.userData.fondo ? plato : plato.children.find((o) => o.userData.fondo)!;
      const vidrio = (vaso.children as THREE.Mesh[]).filter((o) => o.userData.libre && o.geometry?.type === "LatheGeometry").map((o) => (o.geometry as THREE.LatheGeometry).parameters.points)[1]!;
      const [abajo, arriba] = [vidrio[5]!, vidrio[4]!]; // cara de adentro del vidrio
      for (const pieza of vaso.children.filter((o) => !o.userData.libre))
        puntos(pieza, vaso, ({ x, y, z }) => {
          if (y < arriba.y) expect(Math.hypot(x, z), id).toBeLessThanOrEqual(abajo.x + ((arriba.x - abajo.x) * (y - abajo.y)) / (arriba.y - abajo.y));
        });
    }
  });
});
