import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { armarPlato } from "./recetas3d";

/** Un plató de foto: luz cálida de lado, relleno frío y una sombra suave sobre la mesa. */
export function montarEstudio(lienzo: HTMLCanvasElement, fino = true) {
  const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, preserveDrawingBuffer: !fino, powerPreference: "low-power" });
  render.toneMapping = THREE.NeutralToneMapping; // respeta el color de cada ingrediente
  render.toneMappingExposure = 0.98;
  render.shadowMap.enabled = true;
  render.shadowMap.type = THREE.PCFShadowMap;
  const escena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(render);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environmentIntensity = 0.36;
  pmrem.dispose();

  const sol = new THREE.DirectionalLight("#ffe2b8", 2.7);
  sol.position.set(-2.6, 4.2, 2.2);
  sol.castShadow = true;
  sol.shadow.mapSize.setScalar(1024);
  sol.shadow.radius = 5;
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -2, near: 1, far: 10 });
  const contra = new THREE.DirectionalLight("#cfe4ff", 0.9);
  contra.position.set(3, 2.5, -3);
  escena.add(sol, contra);
  const mesa = new THREE.Mesh(new THREE.CircleGeometry(5, 48), new THREE.ShadowMaterial({ opacity: 0.34 }));
  mesa.rotation.x = -Math.PI / 2;
  mesa.receiveShadow = true;
  escena.add(mesa);

  const camara = new THREE.PerspectiveCamera(27, 1, 0.1, 40);
  const giro = new THREE.Group();
  escena.add(giro);
  const centro = new THREE.Vector3();
  let lejos = 7;
  let caja = new THREE.Box3();

  const vaciar = () => {
    giro.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material ?? []].flat()) x.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    giro.clear();
  };
  const encuadrar = (subida = 0.62) => {
    camara.position.set(centro.x, centro.y + Math.sin(subida) * lejos, centro.z + Math.cos(subida) * lejos);
    camara.lookAt(centro);
  };
  /** Acerca la cámara hasta que el plato, gire como gire, llene el cuadro sin salirse. */
  const ajustar = () => {
    if (caja.isEmpty()) return;
    const { min, max } = caja;
    const radio = Math.max(-min.x, max.x, -min.z, max.z);
    centro.set(0, (min.y + max.y) / 2, 0);
    const v = new THREE.Vector3();
    for (let vuelta = 0; vuelta < 4; vuelta++) {
      encuadrar();
      camara.updateMatrixWorld();
      let borde = 0;
      for (let a = 0; a < 6.28; a += 0.4)
        for (const y of [min.y, max.y]) {
          v.set(Math.cos(a) * radio * (y === max.y && max.y > 1.1 ? 0.6 : 1), y, Math.sin(a) * radio).project(camara);
          borde = Math.max(borde, Math.abs(v.x), Math.abs(v.y));
        }
      lejos *= borde / 0.93;
    }
    encuadrar();
  };
  return {
    render,
    giro,
    poner(id: string) {
      vaciar();
      const p = armarPlato(id);
      giro.add(p);
      caja = new THREE.Box3().setFromObject(p);
      ajustar();
    },
    medir(w: number, h: number, dpr: number) {
      render.setPixelRatio(dpr);
      render.setSize(w, h, false);
      camara.aspect = w / h;
      camara.updateProjectionMatrix();
      ajustar();
    },
    pintar: () => render.render(escena, camara),
    cerrar() {
      vaciar();
      escena.environment?.dispose();
      render.dispose();
      render.forceContextLoss();
    },
  };
}
