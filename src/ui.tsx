export const soles = (c: number) => `S/ ${(c / 100).toFixed(2)}`;
export const minutos = (ms: number) => Math.max(0, Math.round(ms / 60000));

const TRAZOS: Record<string, string> = {
  salon: "M4 10h16M6 10v9M18 10v9M12 10V5M8 5h8",
  cocina: "M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 11h20M9 3v4M15 3v4",
  caja: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  volver: "M15 5l-7 7 7 7",
  mas: "M12 5v14M5 12h14",
  quitar: "M6 6l12 12M18 6L6 18",
  fuego: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z",
  check: "M5 12.500l5 5L19 7",
};
export const Icono = ({ n }: { n: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={TRAZOS[n]} />
  </svg>
);
