import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Piezas con las que se arma cualquier plato. Medidas en decímetros: un plato mide unos 2.6 de ancho. */
export type Punto = [number, number, number];

/** Azar repetible: el mismo plato sale siempre igual. */
export function azar(semilla: number) {
  let s = semilla % 2147483647 || 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

export interface Brillo {
  /** 0 mate, 1 bañado en salsa. */
  jugo?: number;
  rugoso?: number;
  deja?: number;
}
export function materia(color: string, { jugo = 0, rugoso = 0.65, deja = 0 }: Brillo = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: rugoso,
    clearcoat: jugo,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
    ...(deja && { transparent: true, opacity: 1 - deja }),
  });
}

/** Deforma una malla con ondas suaves para que nada parezca hecho con regla. */
export function rugar<G extends THREE.BufferGeometry>(g: G, fuerza: number, escala = 6, fase = 0): G {
  const p = g.attributes.position!;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * escala + fase) * Math.cos(v.z * escala * 1.13 + fase * 1.7) + 0.5 * Math.sin(v.y * escala * 1.7 + v.x * escala * 0.6 + fase * 2.3);
    const largo = v.length() || 1;
    v.multiplyScalar(1 + (n * fuerza) / largo);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export const malla = (g: THREE.BufferGeometry, m: THREE.Material, [x, y, z]: Punto = [0, 0, 0], giro: Punto = [0, 0, 0]) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.rotation.set(...giro);
  o.castShadow = o.receiveShadow = true;
  return o;
};

/** Muchas copias de una pieza en una sola llamada de dibujo, cada una con un tono algo distinto. */
export function varios(g: THREE.BufferGeometry, m: THREE.MeshPhysicalMaterial, sitios: { p: Punto; g?: Punto; e?: number }[], r: () => number, tono = 0.08) {
  const o = new THREE.InstancedMesh(g, m, sitios.length);
  const t = new THREE.Object3D();
  const base = m.color.clone();
  m.color.set("#ffffff");
  const c = new THREE.Color();
  sitios.forEach(({ p, g: giro = [r() * 6.3, r() * 6.3, r() * 6.3], e = 1 }, i) => {
    t.position.set(...p);
    t.rotation.set(...giro);
    t.scale.setScalar(e);
    t.updateMatrix();
    o.setMatrixAt(i, t.matrix);
    o.setColorAt(i, c.copy(base).offsetHSL((r() - 0.5) * tono * 0.25, 0, (r() - 0.5) * tono));
  });
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** Puntos repartidos en un montón: más alto al centro. */
export function monton(n: number, radio: number, alto: number, r: () => number, [x, y, z]: Punto = [0, 0, 0]) {
  return Array.from({ length: n }, (_, i): { p: Punto } => {
    const d = Math.sqrt((i + 0.5) / n) * radio;
    const a = i * 2.39996 + r() * 0.5;
    const h = alto * (1 - (d / radio) ** 2);
    return { p: [x + Math.cos(a) * d, y + h * (0.55 + r() * 0.5), z + Math.sin(a) * d] };
  });
}

// ---------- que nada se salga ----------
/** Dónde se apoya la comida. Cada pieza de vajilla deja el suyo en `userData.fondo`. */
interface Fondo {
  /** Altura de la superficie en ese punto. */
  alto: (x: number, z: number) => number;
  /** El punto permitido más cercano, a esa altura. */
  meter: (x: number, z: number, y: number) => [number, number];
  /** En un plato con paredes, hasta dónde llega un líquido a cada altura. */
  nivel?: (y: number) => number;
}
const entre = (l: [number, number][], x: number, de: 0 | 1) => {
  const a = de ? 0 : 1;
  for (let i = 1; i < l.length; i++) if (x <= l[i]![de]) return l[i - 1]![a] + ((l[i]![a] - l[i - 1]![a]) * Math.max(0, x - l[i - 1]![de])) / (l[i]![de] - l[i - 1]![de]);
  return l.at(-1)![a];
};
const enCirculo = (x: number, z: number, r: number): [number, number] => {
  const d = Math.hypot(x, z);
  return d > r ? [(x * r) / d, (z * r) / d] : [x, z];
};
/** Fondo redondo a partir de la cara de arriba de la loza: [distancia al centro, altura]. */
const redondo = (cara: [number, number][], borde: number, paredes = false): Fondo => ({
  alto: (x, z) => entre(cara, Math.hypot(x, z), 0),
  meter: (x, z) => enCirculo(x, z, borde),
  ...(paredes && { nivel: (y: number) => entre(cara, y, 1) }),
});

/** Cuánto hay que mover una pieza rígida para que quede dentro del borde y encima de la loza. */
function arreglo(v: Float32Array, f: Fondo): Punto {
  let dx = 0;
  let dz = 0;
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    let peor = 0.002;
    let mx = 0;
    let mz = 0;
    for (let i = 0; i < v.length; i += 3) {
      const [x, z] = [v[i]! + dx, v[i + 2]! + dz];
      const [a, b] = f.meter(x, z, v[i + 1]!);
      const d = Math.hypot(a - x, b - z);
      if (d > peor) [peor, mx, mz] = [d, a - x, b - z];
    }
    if (!mx && !mz) break;
    dx += mx;
    dz += mz;
  }
  let sube = 0;
  for (let i = 0; i < v.length; i += 3) sube = Math.max(sube, f.alto(v[i]! + dx, v[i + 2]! + dz) - v[i + 1]!);
  return [dx, sube, dz];
}
const vertices = (o: THREE.Mesh, m: THREE.Matrix4) => {
  const p = o.geometry.attributes.position!;
  const s = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(m).toArray(s, i * 3);
  return s;
};

/**
 * Apoya cada pieza en su plato. Lo rígido se empuja hacia adentro y sube hasta tocar la loza; las salsas y el arroz,
 * que son blandos, toman su forma. Lo marcado como `libre` (la vajilla, una rodaja en el borde del vaso) no se toca.
 */
export function asentar(g: THREE.Object3D) {
  g.updateMatrixWorld(true);
  const aqui = g.matrixWorld.clone().invert();
  const f = g.userData.fondo as Fondo | undefined;
  for (const pieza of g.children) {
    if (pieza.userData.libre) continue;
    if (pieza.userData.fondo) asentar(pieza);
    else if (!f) continue;
    else if (pieza.userData.blando) amoldar(pieza as THREE.Mesh, f);
    else if (pieza instanceof THREE.InstancedMesh) {
      const m = new THREE.Matrix4();
      const t = new THREE.Matrix4();
      for (let i = 0; i < pieza.count; i++) {
        pieza.getMatrixAt(i, m);
        const d = arreglo(vertices(pieza, m), f);
        if (d.some(Boolean)) pieza.setMatrixAt(i, m.premultiply(t.makeTranslation(...d)));
      }
      pieza.computeBoundingBox();
      pieza.computeBoundingSphere();
    } else {
      const partes: Float32Array[] = [];
      const m = new THREE.Matrix4();
      pieza.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const w = aqui.clone().multiply(o.matrixWorld);
        if (o instanceof THREE.InstancedMesh)
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, m);
            partes.push(vertices(o, m.premultiply(w)));
          }
        else partes.push(vertices(o, w));
      });
      const v = new Float32Array(partes.reduce((s, p) => s + p.length, 0));
      let k = 0;
      for (const p of partes) {
        v.set(p, k);
        k += p.length;
      }
      const [x, y, z] = arreglo(v, f);
      pieza.position.add(new THREE.Vector3(x, y, z));
    }
  }
}
function amoldar(o: THREE.Mesh, f: Fondo) {
  const p = o.geometry.attributes.position!;
  const { x: ox, y: oy, z: oz } = o.position;
  const salsa = o.userData.blando === "salsa";
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i) + oy;
    let [x, z] = f.meter(p.getX(i) + ox, p.getZ(i) + oz, y);
    if (salsa && f.nivel) [x, z] = enCirculo(x, z, f.nivel(y) + 0.008);
    const suelo = f.alto(x, z) + 0.003;
    y = salsa && !f.nivel ? y + Math.max(0, suelo - oy) : Math.max(y, suelo);
    p.setXYZ(i, x - ox, y - oy, z - oz);
  }
  o.geometry.computeVertexNormals();
}
/** Marca lo último que se agregó para que `asentar` lo deje donde está. */
export function adorno(g: THREE.Group, poner: () => void) {
  const n = g.children.length;
  poner();
  for (const o of g.children.slice(n)) o.userData.libre = true;
}

// ---------- vajilla ----------
const torno = (perfil: [number, number][], seg = 72) => new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const LOZA = () => new THREE.MeshPhysicalMaterial({ color: "#f6f3ea", roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15, side: THREE.DoubleSide });

/** Plato tendido con un filo de color. Devuelve la altura donde se apoya la comida. */
export function platoTendido(g: THREE.Group, filo = "#1d5a45", radio = 1.32, color = "#f3efe3") {
  const k = radio / 1.32;
  const loza = LOZA();
  loza.color.set(color);
  g.userData.fondo = redondo([[0, 0.07], [0.82 * k, 0.09], [1.28 * k, 0.21]], 1.22 * k);
  adorno(g, () => g.add(malla(torno([[0, 0], [0.72 * k, 0], [0.76 * k, 0.03], [1.3 * k, 0.17], [1.32 * k, 0.2], [1.28 * k, 0.21], [0.82 * k, 0.09], [0, 0.07]]), loza)));
  const aro = malla(new THREE.TorusGeometry(1.3 * k, 0.014, 10, 96), materia(filo, { rugoso: 0.3, jugo: 0.5 }), [0, 0.206, 0], [Math.PI / 2, 0, 0]);
  adorno(g, () => g.add(aro));
  return 0.08;
}
export function platoHondo(g: THREE.Group, color = "#f6f3ea") {
  const m = LOZA();
  m.color.set(color);
  g.userData.fondo = redondo([[0, 0.1], [0.5, 0.12], [0.9, 0.34], [1.15, 0.56]], 1.12, true);
  adorno(g, () => g.add(malla(torno([[0, 0], [0.5, 0], [0.54, 0.05], [0.98, 0.3], [1.16, 0.52], [1.2, 0.55], [1.15, 0.56], [0.9, 0.34], [0.5, 0.12], [0, 0.1]]), m)));
  return 0.34;
}
export function tabla(g: THREE.Group, color = "#4c3222") {
  const tope = (v: number, t: number) => Math.max(-t, Math.min(t, v));
  g.userData.fondo = { alto: () => 0.12, meter: (x, z) => [tope(x, 1.39), tope(z, 0.8)] } satisfies Fondo;
  adorno(g, () => g.add(malla(new RoundedBoxGeometry(2.9, 0.12, 1.7, 4, 0.05), materia(color, { rugoso: 0.6 }), [0, 0.06, 0])));
  return 0.12;
}
export function vaso(g: THREE.Group, liquido: string, { alto = 1.9, lleno = 0.86, turbio = 0.94 } = {}) {
  const vidrio = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.04, transparent: true, opacity: 0.11, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const cuerpo = malla(torno([[0, 0], [0.5, 0], [0.53, 0.04], [0.64, alto], [0.6, alto], [0.49, 0.1], [0, 0.09]]), vidrio);
  cuerpo.castShadow = false;
  cuerpo.renderOrder = 2;
  const h = alto * lleno;
  const agua = malla(torno([[0, 0.1], [0.48, 0.1], [0.48 + 0.11 * lleno, h], [0, h]]), new THREE.MeshPhysicalMaterial({ color: liquido, roughness: 0.12, transparent: turbio < 1, opacity: turbio, clearcoat: 0.8 }));
  // Por dentro el vaso se abre hacia arriba; pasado el borde ya no hay pared.
  g.userData.fondo = { alto: () => 0.1, meter: (x, z, y) => (y > alto ? [x, z] : enCirculo(x, z, 0.48 + (0.11 * Math.max(0, y - 0.1)) / (alto - 0.1))) } satisfies Fondo;
  adorno(g, () => g.add(agua, cuerpo));
  return h;
}
export function hielos(g: THREE.Group, y: number, r: () => number, n = 4) {
  const m = new THREE.MeshPhysicalMaterial({ color: "#eef7fa", roughness: 0.1, transparent: true, opacity: 0.55, clearcoat: 1 });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + r();
    g.add(malla(new RoundedBoxGeometry(0.27, 0.27, 0.27, 3, 0.05), m, [Math.cos(a) * 0.27, y - 0.02 + r() * 0.06, Math.sin(a) * 0.27], [r(), r() * 3, r()]));
  }
}

// ---------- ingredientes ----------
export function salsa(g: THREE.Group, color: string, radio: number, y: number, [x, z]: [number, number] = [0, 0], alto = 0.05, fase = 1) {
  const geo = new THREE.SphereGeometry(1, 56, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = radio * (1 + 0.07 * Math.sin(a * 3 + fase) + 0.05 * Math.sin(a * 5 + fase * 2.1));
    p.setXYZ(i, p.getX(i) * k, Math.pow(p.getY(i), 0.6) * alto, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const o = malla(geo, materia(color, { jugo: 0.9, rugoso: 0.35 }), [x, y, z]);
  o.userData.blando = "salsa";
  g.add(o);
}
/** Arroz moldeado: una cúpula cubierta de granos. */
export function arroz(g: THREE.Group, [x, y, z]: Punto, r: () => number, { radio = 0.52, alto = 0.42, color = "#fbf8ee", granos = 520 } = {}) {
  const cupula = malla(new THREE.SphereGeometry(1, 32, 16, 0, 6.2832, 0, Math.PI / 2).scale(radio * 0.95, alto * 0.95, radio * 0.95), materia(color, { rugoso: 0.8 }), [x, y, z]);
  cupula.userData.blando = "masa";
  g.add(cupula);
  const grano = new THREE.SphereGeometry(1, 6, 4).scale(0.018, 0.04, 0.018);
  g.add(
    varios(grano, materia(color, { rugoso: 0.5, jugo: 0.2 }), Array.from({ length: granos }, (_, i) => {
      const t = Math.acos(1 - (i + 0.5) / granos);
      const a = i * 2.39996;
      return { p: [x + Math.sin(t) * Math.cos(a) * radio, y + Math.cos(t) * alto, z + Math.sin(t) * Math.sin(a) * radio] };
    }), r, 0.07),
  );
}
export const picado = (g: THREE.Group, color: string, sitios: { p: Punto }[], r: () => number, t = 0.05) => g.add(varios(new THREE.BoxGeometry(t, t * 0.25, t * 0.6), materia(color), sitios, r, 0.14));

/** Aro de cebolla o de ají: un arco delgado y plano. */
export const aros = (g: THREE.Group, color: string, sitios: { p: Punto; g?: Punto; e?: number }[], r: () => number, { radio = 0.2, grueso = 0.018, arco = 4.4 } = {}) =>
  g.add(varios(new THREE.TorusGeometry(radio, grueso, 8, 30, arco).scale(1, 1, 2), materia(color, { jugo: 0.6, rugoso: 0.35 }), sitios, r, 0.12));

export function langostino(g: THREE.Group, p: Punto, giro: Punto, e = 1) {
  const l = new THREE.Group();
  const claro = materia("#f7b48c", { jugo: 0.7, rugoso: 0.35 });
  const fuerte = materia("#e2673a", { jugo: 0.7, rugoso: 0.35 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 3.7;
    const t = 0.105 - i * 0.008;
    l.add(malla(new THREE.SphereGeometry(t, 16, 12).scale(1, 1, 1.05), i % 2 ? fuerte : claro, [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0]));
  }
  for (const s of [-1, 1]) l.add(malla(new THREE.ConeGeometry(0.06, 0.17, 10).scale(1, 1, 0.35), fuerte, [Math.cos(3.9) * 0.2 + s * 0.035, Math.sin(3.9) * 0.2 - 0.02, 0], [0, 0, 2.4 + s * 0.35]));
  l.position.set(...p);
  l.rotation.set(...giro);
  l.scale.setScalar(e);
  g.add(l);
}
export function hoja(g: THREE.Group, p: Punto, giro: Punto, { largo = 0.3, ancho = 0.16, color = "#3f8f3c", onda = 0.02 } = {}) {
  const geo = new THREE.PlaneGeometry(1, 1, 10, 14);
  const q = geo.attributes.position!;
  for (let i = 0; i < q.count; i++) {
    const t = q.getY(i) + 0.5;
    const x = q.getX(i) * ancho * 2 * Math.sin(Math.PI * Math.pow(t, 0.8)) ** 0.8;
    q.setXYZ(i, x, (t - 0.5) * largo, Math.abs(x) * 0.35 + Math.sin(t * 16 + x * 30) * onda - (t - 0.5) ** 2 * largo * 0.5);
  }
  geo.computeVertexNormals();
  g.add(malla(geo, materia(color, { jugo: 0.25, rugoso: 0.55 }), p, giro));
}
/** Rodaja con cáscara: limón, pepino, camote, papa. */
export function rodaja(g: THREE.Group, p: Punto, giro: Punto, { radio = 0.24, alto = 0.06, dentro = "#f08a2c", fuera = "#b9561b" } = {}) {
  const o = new THREE.Group();
  o.add(malla(rugar(new THREE.CylinderGeometry(radio, radio, alto, 36, 2), 0.008, 9), materia(fuera)));
  for (const s of [-1, 1]) o.add(malla(new THREE.CircleGeometry(radio * 0.93, 36), materia(dentro, { jugo: 0.35 }), [0, s * (alto / 2 + 0.004), 0], [s * -Math.PI / 2, 0, 0]));
  o.position.set(...p);
  o.rotation.set(...giro);
  g.add(o);
}
export function papas(g: THREE.Group, centro: Punto, r: () => number, n = 26, radio = 0.5) {
  const [x, y, z] = centro;
  g.add(varios(new RoundedBoxGeometry(0.085, 0.085, 0.62, 2, 0.015), materia("#eab54a", { rugoso: 0.6, jugo: 0.15 }), Array.from({ length: n }, (_, i) => ({ p: [x + (r() - 0.5) * radio, y + 0.05 + Math.floor(i / 6) * 0.085, z + (r() - 0.5) * radio] as Punto, g: [(r() - 0.5) * 0.35, r() * 6.3, (r() - 0.5) * 0.2] as Punto, e: 0.8 + r() * 0.3 })), r, 0.12));
}
export { RoundedBoxGeometry };
