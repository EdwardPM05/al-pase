import { writeFile } from "node:fs/promises";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Solo en desarrollo: herramientas/miniaturas.html?guardar deja aquí las imágenes de los platos 3D. */
const guardarMiniaturas: Plugin = {
  name: "guardar-miniaturas",
  apply: "serve",
  configureServer(s) {
    s.middlewares.use("/__miniatura/", (req, res) => {
      const id = /^\/([a-z]{2,20})$/.exec(req.url ?? "")?.[1];
      if (req.method !== "POST" || !id) return void res.writeHead(400).end();
      const partes: Buffer[] = [];
      req.on("data", (x: Buffer) => partes.push(x));
      req.on("end", () => writeFile(`public/platos/${id}.webp`, Buffer.concat(partes)).then(() => res.writeHead(204).end(), () => res.writeHead(500).end()));
    });
  },
};

// base relativa: el mismo build sirve en la raíz de un dominio o dentro de una carpeta.
export default defineConfig({ base: "./", plugins: [react(), guardarMiniaturas] });
