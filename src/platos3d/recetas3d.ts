import * as THREE from "three";
import { adorno, aros, arroz, asentar, azar, hielos, hoja, langostino, malla, materia, monton, papas, picado, platoHondo, platoTendido, rodaja, RoundedBoxGeometry, rugar, salsa, tabla, varios, vaso, type Punto } from "./cocina3d";

type Receta = (g: THREE.Group, r: () => number) => void;
const P2 = Math.PI / 2;

/** Mazorca con los granos en filas. */
function mazorca(g: THREE.Group, p: Punto, giro: Punto, largo: number, radio: number, r: () => number) {
  const o = new THREE.Group();
  o.add(malla(new THREE.CylinderGeometry(radio * 0.9, radio * 0.9, largo, 24), materia("#efe2ae")));
  const sitios: { p: Punto; g: Punto }[] = [];
  const filas = Math.floor(largo / 0.1);
  for (let f = 0; f < filas; f++) for (let k = 0; k < 14; k++) {
    const a = (k / 14) * 6.2832 + (f % 2) * 0.22;
    sitios.push({ p: [Math.cos(a) * radio, (f - (filas - 1) / 2) * 0.1, Math.sin(a) * radio], g: [0, -a, 0] });
  }
  o.add(varios(new THREE.SphereGeometry(0.062, 9, 6).scale(1, 0.85, 0.95), materia("#f6e7a8", { jugo: 0.5, rugoso: 0.35 }), sitios, r, 0.06));
  o.position.set(...p);
  o.rotation.set(...giro);
  g.add(o);
}
const medioHuevo = (g: THREE.Group, [x, y, z]: Punto, giro = 0) => {
  const o = new THREE.Group();
  o.add(malla(new THREE.SphereGeometry(0.2, 28, 14, 0, 6.2832, P2, P2).scale(1, 0.8, 1.28), materia("#fffdf6", { jugo: 0.4 }), [0, 0.16, 0]));
  o.add(malla(new THREE.CircleGeometry(0.2, 32).scale(1, 1.28, 1), materia("#fffdf6", { jugo: 0.4 }), [0, 0.16, 0], [-P2, 0, 0]));
  o.add(malla(new THREE.SphereGeometry(0.115, 24, 12).scale(1, 0.28, 1), materia("#f3a81f", { rugoso: 0.8 }), [0, 0.165, 0.02]));
  o.position.set(x, y, z);
  o.rotation.y = giro;
  g.add(o);
};
const aceituna = (g: THREE.Group, p: Punto) => g.add(malla(new THREE.SphereGeometry(0.1, 20, 14).scale(1, 0.85, 1.25), materia("#2a1522", { jugo: 0.9, rugoso: 0.25 }), p));
const trozo = (w: number, h: number, d: number, fuerza = 0.02, fase = 0) => rugar(new RoundedBoxGeometry(w, h, d, 5, Math.min(w, h, d) * 0.32), fuerza, 9, fase);
const culantro = (g: THREE.Group, r: () => number, radio: number, y: number, n = 26) => picado(g, "#3d8b37", monton(n, radio, 0.12, r, [0, y, 0]), r, 0.055);
const lechuga = (g: THREE.Group, p: Punto, a: number, e = 1) => {
  for (let i = 0; i < 4; i++) hoja(g, [p[0] + Math.cos(a + i) * 0.1, p[1] + i * 0.035, p[2] + Math.sin(a + i) * 0.1], [-1.15 + i * 0.12, a + i * 1.3, 0], { largo: 0.85 * e, ancho: 0.34 * e, color: ["#7fb540", "#5f9f35", "#93c455", "#6fab3b"][i], onda: 0.035 });
};
const sorbete = (g: THREE.Group, color: string, alto: number) => g.add(malla(new THREE.CylinderGeometry(0.045, 0.045, alto, 16), materia(color, { jugo: 0.4 }), [0.24, alto / 2 + 0.25, -0.12], [0.1, 0, -0.17]));
const menta = (g: THREE.Group, y: number, r: () => number) => {
  for (let i = 0; i < 6; i++) hoja(g, [-0.1 + Math.cos(i) * 0.09, y + 0.12 + i * 0.03, 0.08 + Math.sin(i) * 0.09], [-0.7 - r() * 0.5, i * 1.05, 0], { largo: 0.34, ancho: 0.13, color: "#4fa046" });
};

export const RECETAS: Record<string, Receta> = {
  // ---------- bebidas ----------
  chicha(g, r) {
    const y = vaso(g, "#2b0419", { turbio: 1 });
    hielos(g, y, r);
    g.add(varios(new RoundedBoxGeometry(0.1, 0.1, 0.1, 2, 0.02), materia("#f3dc7a", { jugo: 0.6 }), monton(9, 0.36, 0.05, r, [0, y + 0.06, 0]), r));
    adorno(g, () => rodaja(g, [0.56, 1.86, 0.2], [P2, 0, 0.4], { radio: 0.26, alto: 0.05, dentro: "#dff08a", fuera: "#5f9e2b" }));
    adorno(g, () => sorbete(g, "#f2ede0", 2.2));
  },
  limonada(g, r) {
    const y = vaso(g, "#cfe38a", { turbio: 0.8 });
    hielos(g, y, r, 5);
    adorno(g, () => menta(g, y, r));
    adorno(g, () => rodaja(g, [0.56, 1.86, 0.15], [P2, 0, 0.3], { radio: 0.28, alto: 0.05, dentro: "#e4f296", fuera: "#4f9428" }));
    adorno(g, () => sorbete(g, "#1d5a45", 2.2));
  },
  maracuya(g, r) {
    const y = vaso(g, "#f5a81c", { turbio: 1, lleno: 0.9 });
    const espuma = malla(rugar(new THREE.SphereGeometry(0.56, 40, 20, 0, 6.2832, 0, P2).scale(1, 0.5, 1), 0.03, 12), materia("#f8bb45", { rugoso: 0.8 }), [0, y, 0]);
    espuma.userData.blando = "masa";
    g.add(espuma);
    g.add(varios(new THREE.SphereGeometry(0.036, 10, 8).scale(1, 0.6, 1.4), materia("#1c1510", { jugo: 1, rugoso: 0.2 }), monton(24, 0.46, 0, r).map(({ p: [x, , z] }) => ({ p: [x, y + 0.29 * Math.sqrt(1 - (x * x + z * z) / 0.32), z] as Punto })), r));
    adorno(g, () => sorbete(g, "#c9301c", 2.3));
  },
  agua(g, r) {
    const v = new THREE.Group();
    hielos(v, vaso(v, "#cfe9ef", { alto: 1.3, turbio: 0.4 }), r, 3);
    adorno(v, () => rodaja(v, [0.52, 1.25, 0.12], [P2, 0, 0.3], { radio: 0.22, alto: 0.04, dentro: "#e4f296", fuera: "#4f9428" }));
    v.position.set(0.62, 0, 0.25);
    const vidrio = new THREE.MeshPhysicalMaterial({ color: "#8fcdd6", roughness: 0.06, transparent: true, opacity: 0.55, clearcoat: 1 });
    const perfil = [[0, 0], [0.4, 0], [0.42, 0.05], [0.42, 1.4], [0.36, 1.68], [0.17, 1.95], [0.16, 2.25], [0, 2.25]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(v, malla(new THREE.LatheGeometry(perfil, 56), vidrio, [-0.55, 0, -0.1]));
    g.add(malla(new THREE.CylinderGeometry(0.19, 0.19, 0.17, 32), materia("#1d5a45", { jugo: 0.4 }), [-0.55, 2.3, -0.1]));
    g.add(malla(new THREE.CylinderGeometry(0.427, 0.427, 0.6, 56, 1, true), materia("#f6f3ea"), [-0.55, 0.85, -0.1]));
  },
  // ---------- entradas ----------
  ceviche(g, r) {
    const y = platoHondo(g);
    salsa(g, "#f1e6c9", 0.93, y - 0.04, [0, 0], 0.05);
    lechuga(g, [-0.62, y + 0.04, -0.42], 0.6, 0.95);
    g.add(varios(trozo(0.25, 0.2, 0.23, 0.02, 2), materia("#fbeee3", { jugo: 0.75, rugoso: 0.35 }), monton(30, 0.56, 0.36, r, [0.02, y + 0.02, 0.02]), r, 0.07));
    aros(g, "#a9356d", monton(11, 0.46, 0.3, r, [0.02, y + 0.2, 0.02]).map(({ p }) => ({ p, g: [P2 + (r() - 0.5) * 0.9, (r() - 0.5) * 0.8, r() * 6.3] as Punto })), r, { radio: 0.25, grueso: 0.016 });
    aros(g, "#d3281b", monton(7, 0.42, 0.34, r, [0, y + 0.27, 0]), r, { radio: 0.06, grueso: 0.02, arco: 6.28 });
    rodaja(g, [0.68, y + 0.16, 0.36], [0.5, 0, -0.45], { radio: 0.27, alto: 0.12 });
    rodaja(g, [0.52, y + 0.16, 0.64], [0.7, 0.3, -0.25], { radio: 0.25, alto: 0.12 });
    g.add(varios(new THREE.SphereGeometry(0.075, 12, 10).scale(1, 0.8, 0.9), materia("#f7ebb4", { jugo: 0.5 }), monton(20, 0.27, 0.16, r, [-0.55, y + 0.05, 0.56]), r, 0.05));
    culantro(g, r, 0.5, y + 0.4);
  },
  causa(g, r) {
    const y = platoTendido(g);
    const capa = (h: number, y0: number, color: string, rad = 0.62) => g.add(malla(rugar(new THREE.CylinderGeometry(rad, rad, h, 64, 6), 0.012, 14, y0 * 9), materia(color, { rugoso: 0.75, jugo: 0.1 }), [0, y0 + h / 2, 0]));
    capa(0.26, y, "#f2c230");
    capa(0.1, y + 0.26, "#fbf3dd", 0.63);
    capa(0.12, y + 0.36, "#9cba4c", 0.62);
    capa(0.26, y + 0.48, "#f2c230");
    salsa(g, "#fdf4dc", 0.42, y + 0.73, [0, 0], 0.09);
    for (let i = 0; i < 4; i++) langostino(g, [Math.cos(i * 1.57) * 0.2, y + 0.98, Math.sin(i * 1.57) * 0.2], [0.3, -i * 1.57, 0.4], 0.95);
    aceituna(g, [0, y + 0.92, 0]);
    for (let i = 0; i < 9; i++) salsa(g, i % 2 ? "#e2902a" : "#6f9a35", 0.06 + r() * 0.03, y + 0.005, [Math.cos(i * 0.7) * 0.86, Math.sin(i * 0.7) * 0.86], 0.04, i);
    picado(g, "#3d8b37", monton(14, 0.4, 0.08, r, [0, y + 0.82, 0]), r);
  },
  anticuchos(g, r) {
    const y = tabla(g);
    for (let k = 0; k < 3; k++) {
      const z = -0.5 + k * 0.36;
      g.add(malla(new THREE.CylinderGeometry(0.018, 0.018, 2.3, 10), materia("#d9b27a"), [0.05, y + 0.15, z], [0, 0.05 * (k - 1), P2]));
      for (let i = 0; i < 5; i++) g.add(malla(trozo(0.3, 0.24, 0.29, 0.035, i + k * 5), materia(["#5b2716", "#6d3019", "#4c1f12"][(i + k) % 3]!, { jugo: 0.8, rugoso: 0.45 }), [-0.62 + i * 0.315, y + 0.15, z], [r() * 0.5, r() * 0.4, r() * 0.3]));
    }
    for (let i = 0; i < 4; i++) rodaja(g, [-0.95 + i * 0.3, y + 0.07 + (i % 2) * 0.04, 0.6], [0.15, i, 0.12], { radio: 0.2, alto: 0.1, dentro: "#f0cf6a", fuera: "#c58a35" });
    mazorca(g, [0.62, y + 0.22, 0.58], [0, 0.3, P2], 0.42, 0.18, r);
    g.add(malla(new THREE.CylinderGeometry(0.2, 0.15, 0.2, 32, 1, true), materia("#f6f3ea", { rugoso: 0.3, jugo: 0.5 }), [1.13, y + 0.1, 0.5]));
    salsa(g, "#e8a51e", 0.155, y + 0.14, [1.13, 0.5], 0.03);
    picado(g, "#3d8b37", monton(22, 0.9, 0.05, r, [0, y + 0.28, -0.14]).map((s) => ({ p: [s.p[0], s.p[1], -0.14 + (s.p[2] + 0.14) * 0.5] as Punto })), r, 0.04);
  },
  choclo(g, r) {
    const y = tabla(g);
    mazorca(g, [-0.18, y + 0.26, -0.28], [0, 0.35, P2], 1.5, 0.25, r);
    for (let i = 0; i < 3; i++) g.add(malla(trozo(0.62, 0.17, 0.42, 0.01, i), materia("#fdf9ea", { rugoso: 0.6, jugo: 0.2 }), [-0.42 + i * 0.4, y + 0.1 + i * 0.03, 0.48], [0.05, 0.25 - i * 0.2, 0.09]));
    hoja(g, [0.82, y + 0.14, -0.4], [-1.3, 1.1, 0], { largo: 1.05, ancho: 0.24, color: "#a8bd62", onda: 0.012 });
    salsa(g, "#e0951c", 0.17, y, [1.06, 0.44], 0.06);
  },
  conchitas(g, r) {
    const y = platoTendido(g, "#d9971b", 1.32, "#24443a");
    g.add(varios(new THREE.DodecahedronGeometry(0.05), materia("#eef0ef", { rugoso: 0.9 }), monton(150, 1.0, 0.06, r, [0, y, 0]), r, 0.05));
    for (let i = 0; i < 5; i++) {
      const o = new THREE.Group();
      const abanico = new THREE.RingGeometry(0.03, 0.54, 90, 10, 0.42, Math.PI - 0.84);
      const p = abanico.attributes.position!;
      for (let k = 0; k < p.count; k++) {
        const a = Math.atan2(p.getY(k), p.getX(k));
        const d = Math.hypot(p.getX(k), p.getY(k));
        const e = 1 + 0.035 * Math.cos(a * 26) * (d / 0.54);
        p.setXYZ(k, p.getX(k) * e, p.getY(k) * e, d * d * 0.42 + Math.cos(a * 26) * 0.03 * d);
      }
      abanico.computeVertexNormals();
      o.add(malla(abanico, materia("#e39a80", { rugoso: 0.45, jugo: 0.3 }), [0, 0, 0.26], [-P2, 0, 0]));
      o.add(malla(rugar(new THREE.SphereGeometry(0.19, 28, 16).scale(1, 0.4, 0.8), 0.02, 16, i), materia("#eeb23c", { jugo: 0.5, rugoso: 0.5 }), [0, 0.08, -0.04]));
      o.add(varios(new THREE.SphereGeometry(0.03, 8, 6).scale(1, 0.4, 1), materia("#b5651d"), monton(9, 0.13, 0.05, r, [0, 0.12, -0.04]), r));
      const a = i * 1.2566;
      o.position.set(Math.cos(a) * 0.72, y + 0.08, Math.sin(a) * 0.72);
      o.rotation.y = -a - P2;
      g.add(o);
    }
    rodaja(g, [0, y + 0.14, 0], [0.2, 0, 0.1], { radio: 0.2, alto: 0.1, dentro: "#dff08a", fuera: "#5f9e2b" });
  },
  // ---------- fondos ----------
  lomo(g, r) {
    const y = platoTendido(g);
    salsa(g, "#4b2411", 0.72, y - 0.01, [0.12, 0.12], 0.04);
    arroz(g, [-0.62, y, -0.42], r, { radio: 0.42, alto: 0.38 });
    papas(g, [0.45, y, -0.45], r, 26, 0.5);
    g.add(varios(trozo(0.42, 0.15, 0.19, 0.03, 3), materia("#5a2b18", { jugo: 0.85, rugoso: 0.4 }), monton(20, 0.56, 0.34, r, [0.1, y + 0.03, 0.32]), r, 0.09));
    const gajo = new THREE.SphereGeometry(0.21, 20, 14, 0, 1.25);
    g.add(varios(gajo, materia("#d8341f", { jugo: 0.8, rugoso: 0.3 }), monton(9, 0.55, 0.3, r, [0.12, y + 0.16, 0.34]), r));
    aros(g, "#b8537f", monton(14, 0.56, 0.32, r, [0.1, y + 0.18, 0.32]), r, { radio: 0.2, grueso: 0.028, arco: 2.6 });
    g.add(varios(new THREE.TorusGeometry(0.24, 0.022, 8, 20, 1.9), materia("#f0a51c", { jugo: 0.6 }), monton(7, 0.5, 0.3, r, [0.1, y + 0.24, 0.3]), r));
    culantro(g, r, 0.5, y + 0.4, 22);
  },
  chaufa(g, r) {
    const y = platoHondo(g, "#f3eee0");
    arroz(g, [0, y - 0.1, 0], r, { radio: 0.9, alto: 0.6, color: "#dfa95a", granos: 1300 });
    g.add(varios(rugar(new THREE.SphereGeometry(0.1, 12, 8).scale(1.3, 0.5, 1), 0.02, 20), materia("#f7d257", { rugoso: 0.6 }), monton(24, 0.75, 0.5, r, [0, y + 0.02, 0]), r));
    g.add(varios(new THREE.TorusGeometry(0.05, 0.018, 8, 16), materia("#5fa53c", { jugo: 0.4 }), monton(46, 0.8, 0.52, r, [0, y + 0.06, 0]), r));
    for (let i = 0; i < 6; i++) langostino(g, [Math.cos(i * 1.05) * 0.46, y + 0.45, Math.sin(i * 1.05) * 0.46], [P2 + 0.5, 0, i * 1.05], 1.05);
    g.add(varios(new THREE.TorusGeometry(0.1, 0.035, 10, 20), materia("#f6e9e2", { jugo: 0.5 }), monton(9, 0.7, 0.48, r, [0, y + 0.1, 0]), r));
  },
  pescado(g, r) {
    const y = platoTendido(g);
    salsa(g, "#d8582a", 0.98, y - 0.01, [0.1, 0.05], 0.06);
    const filete = rugar(new THREE.SphereGeometry(1, 48, 24).scale(0.82, 0.15, 0.37), 0.012, 12);
    g.add(malla(filete, materia("#e2a54b", { rugoso: 0.6, jugo: 0.25 }), [0.05, y + 0.17, 0.12], [0, 0.35, 0.03]));
    salsa(g, "#e0672f", 0.42, y + 0.26, [0.05, 0.12], 0.08, 3);
    for (let i = 0; i < 4; i++) langostino(g, [-0.35 + i * 0.28, y + 0.42, 0.2 - i * 0.1], [P2 + 0.6, 0, i * 1.4], 0.95);
    for (let i = 0; i < 4; i++) {
      const concha = new THREE.SphereGeometry(0.2, 24, 12, 0, 6.2832, 0, P2).scale(0.65, 0.5, 1.25);
      const [x, z, a] = [Math.cos(i * 0.8 + 0.3) * 0.8, Math.sin(i * 0.8 + 0.3) * 0.78, i];
      g.add(malla(concha, materia("#1d1f2b", { jugo: 1, rugoso: 0.2 }), [x, y + 0.14, z], [Math.PI, a, 0.15]));
      g.add(malla(new THREE.SphereGeometry(0.12, 16, 10).scale(0.75, 0.4, 1.25), materia("#ec9a3f", { jugo: 0.8 }), [x, y + 0.12, z], [0, -a, 0]));
    }
    arroz(g, [-0.6, y, -0.55], r, { radio: 0.36, alto: 0.34, granos: 420 });
    culantro(g, r, 0.6, y + 0.36);
  },
  aji(g, r) {
    const y = platoTendido(g);
    for (let i = 0; i < 3; i++) rodaja(g, [0.72 - i * 0.18, y + 0.05, -0.42 + i * 0.44], [0.08, 0, 0.1], { radio: 0.3, alto: 0.13, dentro: "#f3da7c", fuera: "#d9b04a" });
    salsa(g, "#efb32b", 0.78, y + 0.03, [0.18, 0.16], 0.3);
    g.add(varios(rugar(new THREE.CapsuleGeometry(0.045, 0.3, 4, 8), 0.012, 20), materia("#f2bf45", { jugo: 0.8, rugoso: 0.4 }), monton(34, 0.6, 0.12, r, [0.18, y + 0.26, 0.16]).map(({ p }) => ({ p, g: [P2 + (r() - 0.5) * 0.4, 0, r() * 6.3] as Punto })), r));
    arroz(g, [-0.66, y, -0.36], r, { radio: 0.42, alto: 0.38 });
    medioHuevo(g, [0.28, y + 0.36, 0.26], 0.6);
    aceituna(g, [-0.02, y + 0.42, 0.02]);
    aceituna(g, [0.5, y + 0.38, -0.04]);
    g.add(varios(new THREE.TetrahedronGeometry(0.045), materia("#8d5a2b"), monton(12, 0.45, 0.06, r, [0.18, y + 0.4, 0.16]), r));
    culantro(g, r, 0.5, y + 0.36, 12);
  },
  asado(g, r) {
    const y = platoTendido(g);
    const pure = [[0, 0.44], [0.07, 0.4], [0.16, 0.33], [0.24, 0.31], [0.33, 0.23], [0.42, 0.2], [0.5, 0.1], [0.53, 0]].map(([x, h]) => new THREE.Vector2(x, h));
    g.add(malla(rugar(new THREE.LatheGeometry(pure, 48), 0.014, 10), materia("#f8e08c", { rugoso: 0.7, jugo: 0.2 }), [-0.56, y, -0.28]));
    salsa(g, "#5a2a13", 0.78, y, [0.28, 0.24], 0.05);
    for (let i = 0; i < 4; i++) g.add(malla(rugar(new THREE.CylinderGeometry(0.42, 0.42, 0.13, 40, 3).scale(1, 1, 0.72), 0.022, 8, i), materia(i % 2 ? "#7a4229" : "#6b3721", { jugo: 0.55, rugoso: 0.55 }), [-0.02 + i * 0.2, y + 0.17 + i * 0.045, 0.24], [0.12, 0.1 * i, -0.38]));
    salsa(g, "#4a200e", 0.33, y + 0.36, [0.28, 0.26], 0.08, 4);
    g.add(varios(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20), materia("#ef8427", { jugo: 0.5 }), monton(8, 0.24, 0.1, r, [0.62, y + 0.05, -0.52]), r));
    g.add(varios(new THREE.SphereGeometry(0.055, 14, 10), materia("#6bab3c", { jugo: 0.5 }), monton(28, 0.34, 0.12, r, [0.5, y + 0.05, -0.5]), r));
  },
  pollo(g, r) {
    const y = platoTendido(g);
    papas(g, [-0.42, y, -0.42], r, 34, 0.75);
    const piel = () => materia("#8f3f14", { jugo: 0.9, rugoso: 0.4 });
    g.add(malla(rugar(new THREE.SphereGeometry(0.46, 40, 26).scale(1.05, 0.62, 0.82), 0.024, 7, 1), piel(), [0.2, y + 0.3, 0.2], [0, 0.5, 0.08]));
    const pierna = [[0, -0.4], [0.2, -0.36], [0.27, -0.2], [0.24, 0.02], [0.13, 0.26], [0.085, 0.42], [0, 0.44]].map(([x, h]) => new THREE.Vector2(x, h));
    g.add(malla(rugar(new THREE.LatheGeometry(pierna, 32), 0.016, 9, 2), piel(), [-0.2, y + 0.27, 0.62], [P2, 0, 1.25]));
    g.add(malla(new THREE.CapsuleGeometry(0.055, 0.2, 6, 14), materia("#f3e6cf", { rugoso: 0.5 }), [-0.66, y + 0.27, 0.77], [P2, 0, 1.25]));
    g.add(varios(new THREE.SphereGeometry(0.02, 6, 5), materia("#2f150a"), monton(36, 0.36, 0.22, r, [0.2, y + 0.42, 0.2]), r));
    lechuga(g, [0.72, y + 0.1, -0.46], 0.4, 0.85);
    for (let i = 0; i < 3; i++) rodaja(g, [0.58 + i * 0.17, y + 0.24, -0.34 - i * 0.08], [0.5, i, 0.2], { radio: 0.16, alto: 0.04, dentro: "#e2472f", fuera: "#b32614" });
    for (let i = 0; i < 3; i++) rodaja(g, [0.88 - i * 0.1, y + 0.2, -0.16 + i * 0.05], [0.4, i, -0.2], { radio: 0.14, alto: 0.03, dentro: "#dcebb4", fuera: "#3f7d2c" });
  },
  // ---------- postres ----------
  suspiro(g, r) {
    const vidrio = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.04, transparent: true, opacity: 0.22, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
    const copa = [[0, 0], [0.42, 0], [0.42, 0.04], [0.07, 0.1], [0.06, 0.45], [0.3, 0.55], [0.56, 0.85], [0.64, 1.25]].map(([x, h]) => new THREE.Vector2(x, h));
    const o = malla(new THREE.LatheGeometry(copa, 60), vidrio);
    o.renderOrder = 2;
    o.castShadow = false;
    const crema = [[0, 0.5], [0.28, 0.57], [0.53, 0.86], [0.59, 1.12], [0, 1.12]].map(([x, h]) => new THREE.Vector2(x, h));
    g.add(o, malla(new THREE.LatheGeometry(crema, 60), materia("#c98338", { jugo: 0.5, rugoso: 0.4 })));
    for (let i = 0; i < 6; i++) g.add(malla(rugar(new THREE.TorusGeometry(0.44 - i * 0.085, 0.13 - i * 0.008, 16, 48), 0.012, 9, i), materia("#fffaf0", { rugoso: 0.6, jugo: 0.2 }), [Math.cos(i) * 0.02, 1.2 + i * 0.115, Math.sin(i) * 0.02], [P2, 0, i]));
    g.add(malla(new THREE.ConeGeometry(0.09, 0.2, 20), materia("#fffaf0", { rugoso: 0.6 }), [0, 1.93, 0], [0.1, 0, 0.12]));
    g.add(varios(new THREE.BoxGeometry(0.018, 0.018, 0.018), materia("#7a3f17"), Array.from({ length: 70 }, () => { const a = r() * 6.3; const d = r() * 0.42; return { p: [Math.cos(a) * d, 1.9 - d * 1.25 + 0.06, Math.sin(a) * d] as Punto }; }), r));
  },
  picarones(g, r) {
    const y = platoTendido(g, "#d9971b");
    salsa(g, "#5b260a", 0.88, y - 0.01, [0, 0], 0.045, 2);
    ([[-0.36, 0, -0.26], [0.38, 0, -0.2], [0.02, 0, 0.42], [0.02, 0.22, 0]] as Punto[]).forEach(([x, h, z], i) => g.add(malla(rugar(new THREE.TorusGeometry(0.31, 0.14, 20, 56), 0.028, 8, i * 2), materia(["#c9772a", "#bd6a22", "#d08434", "#c57227"][i]!, { jugo: 0.95, rugoso: 0.4 }), [x, y + 0.15 + h, z], [P2 + (r() - 0.5) * 0.25, (r() - 0.5) * 0.2, i])));
    for (const [x, z] of [[-0.2, 0.1], [0.3, 0.12], [0.02, -0.28]] as const) salsa(g, "#6d2f0c", 0.11, y + 0.47, [x, z], 0.05, x * 9);
    g.add(malla(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 12), materia("#6b3a1b"), [0.82, y + 0.08, 0.42], [P2, 0, 0.6]));
  },
  lucuma(g, r) {
    const y = platoHondo(g, "#1d5a45");
    ([[-0.3, 0.06, 0.16], [0.32, 0.06, 0.14], [0, 0.08, -0.3], [0, 0.46, 0.02]] as Punto[]).forEach((p, i) => g.add(malla(rugar(new THREE.SphereGeometry(0.37, 44, 30), 0.022, 13, i * 3), materia(["#dd8d35", "#e29a42", "#d8862f", "#e6a04a"][i]!, { rugoso: 0.75, jugo: 0.15 }), [p[0], y + p[1], p[2]])));
    for (const s of [0, 0.16]) g.add(malla(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 18), materia("#d59b52", { rugoso: 0.7 }), [0.34 + s, y + 0.62, -0.26 + s * 0.6], [-0.35, 0, -0.42]));
    g.add(varios(new THREE.TetrahedronGeometry(0.05), materia("#4a2412", { jugo: 0.5 }), monton(20, 0.3, 0.12, r, [0, y + 0.76, 0.02]), r));
    hoja(g, [-0.12, y + 0.9, 0.12], [-0.6, 0.4, 0.3], { largo: 0.36, ancho: 0.13, color: "#4fa046" });
  },
};

export function armarPlato(id: string): THREE.Group {
  const g = new THREE.Group();
  const semilla = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  RECETAS[id]?.(g, azar(semilla));
  asentar(g);
  return g;
}
