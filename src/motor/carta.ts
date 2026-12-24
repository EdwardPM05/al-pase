export type Estacion = "frio" | "wok" | "parrilla" | "horno" | "barra";
export const ESTACIONES: Record<Estacion, { nombre: string; puestos: number }> = {
  frio: { nombre: "Fríos", puestos: 3 },
  wok: { nombre: "Wok", puestos: 2 },
  parrilla: { nombre: "Parrilla", puestos: 4 },
  horno: { nombre: "Horno", puestos: 3 },
  barra: { nombre: "Barra", puestos: 4 },
};

export const ALERGENOS = ["pescado", "mariscos", "lácteos", "gluten", "maní", "huevo"] as const;
export type Alergeno = (typeof ALERGENOS)[number];

/** 0 bebidas, 1 entradas, 2 fondos, 3 postres */
export type Tiempo = 0 | 1 | 2 | 3;
export const TIEMPOS = ["Bebidas", "Entradas", "Fondos", "Postres"] as const;

export interface Plato {
  id: string;
  nombre: string;
  tiempo: Tiempo;
  /** En céntimos: el dinero nunca se guarda con decimales. */
  precio: number;
  estacion: Estacion;
  minutos: number;
  lleva: Alergeno[];
}

const p = (id: string, nombre: string, tiempo: Tiempo, soles: number, estacion: Estacion, minutos: number, lleva: Alergeno[] = []): Plato => ({ id, nombre, tiempo, precio: Math.round(soles * 100), estacion, minutos, lleva });

export const CARTA: Plato[] = [
  p("chicha", "Chicha morada", 0, 9, "barra", 1),
  p("limonada", "Limonada con hierbabuena", 0, 10, "barra", 2),
  p("maracuya", "Maracuyá frozen", 0, 12, "barra", 3),
  p("agua", "Agua sin gas", 0, 6, "barra", 1),
  p("ceviche", "Ceviche del día", 1, 42, "frio", 7, ["pescado"]),
  p("causa", "Causa de langostinos", 1, 32, "frio", 6, ["mariscos", "huevo"]),
  p("anticuchos", "Anticuchos de corazón", 1, 34, "parrilla", 9, ["maní"]),
  p("choclo", "Choclo con queso", 1, 18, "frio", 4, ["lácteos"]),
  p("conchitas", "Conchitas a la parmesana", 1, 44, "horno", 8, ["mariscos", "lácteos"]),
  p("lomo", "Lomo saltado", 2, 52, "wok", 10, ["gluten"]),
  p("chaufa", "Arroz chaufa de mariscos", 2, 48, "wok", 12, ["mariscos", "huevo", "gluten"]),
  p("pescado", "Pescado a lo macho", 2, 58, "parrilla", 14, ["pescado", "mariscos"]),
  p("aji", "Ají de gallina", 2, 39, "horno", 11, ["lácteos", "gluten", "maní"]),
  p("asado", "Asado con puré", 2, 46, "horno", 15, ["lácteos"]),
  p("pollo", "Pollo a la brasa con ensalada", 2, 44, "parrilla", 13),
  p("suspiro", "Suspiro a la limeña", 3, 18, "frio", 3, ["lácteos", "huevo"]),
  p("picarones", "Picarones con miel", 3, 20, "wok", 7, ["gluten"]),
  p("lucuma", "Helado de lúcuma", 3, 16, "frio", 2, ["lácteos"]),
];
export const plato = (id: string) => CARTA.find((x) => x.id === id)!;

export const MESAS = [
  { n: 1, sitios: 2 }, { n: 2, sitios: 2 }, { n: 3, sitios: 4 }, { n: 4, sitios: 4 }, { n: 5, sitios: 6 },
  { n: 6, sitios: 4 }, { n: 7, sitios: 2 }, { n: 8, sitios: 8 }, { n: 9, sitios: 4 }, { n: 10, sitios: 2 },
];
