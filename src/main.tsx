import "@fontsource-variable/sofia-sans-condensed";
import "@fontsource/shrikhand/latin.css";
import "@fontsource/shrikhand/latin-ext.css";
import "./estilos.css";
import { createRoot } from "react-dom/client";
import { App } from "./App";

createRoot(document.getElementById("raiz")!).render(<App />);
try {
  if (import.meta.env.PROD) navigator.serviceWorker?.register("./sw.js").catch(() => {});
} catch {
  /* incrustada en otra web puede estar prohibido; la app funciona igual */
}
