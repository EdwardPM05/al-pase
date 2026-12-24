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
  /** Qué trae, para la carta de los clientes. */
  detalle: string;
  /** Preguntas que el mozo hace al anotar. El primer valor es como sale normalmente y no se escribe en la comanda. */
  opciones: [string, ...string[]][];
}

const p = (id: string, nombre: string, tiempo: Tiempo, soles: number, estacion: Estacion, minutos: number, lleva: Alergeno[], detalle: string, ...opciones: [string, ...string[]][]): Plato => ({ id, nombre, tiempo, precio: Math.round(soles * 100), estacion, minutos, lleva, detalle, opciones });
const HIELO: [string, ...string[]] = ["Con hielo", "Poco hielo", "Sin hielo"];
const PICANTE: [string, ...string[]] = ["Picante normal", "Sin picante", "Bien picante"];

export const CARTA: Plato[] = [
  p("chicha", "Chicha morada", 0, 9, "barra", 1, [], "Maíz morado hervido con piña, canela y clavo, con limón recién exprimido.", HIELO, ["Azúcar normal", "Baja en azúcar"]),
  p("limonada", "Limonada con hierbabuena", 0, 10, "barra", 2, [], "Limón y hierbabuena licuados al momento.", HIELO, ["Azúcar normal", "Baja en azúcar"]),
  p("maracuya", "Maracuyá frozen", 0, 12, "barra", 3, [], "Pulpa de maracuyá con hielo molido y sus pepitas."),
  p("agua", "Agua sin gas", 0, 6, "barra", 1, [], "Botella de vidrio, con vaso y limón aparte.", ["Helada", "Al tiempo"]),
  p("ceviche", "Ceviche del día", 1, 42, "frio", 7, ["pescado"], "Pescado del día en leche de tigre, cebolla morada, camote y choclo.", PICANTE, ["Con cebolla", "Sin cebolla"]),
  p("causa", "Causa de langostinos", 1, 32, "frio", 6, ["mariscos", "huevo"], "Papa amarilla con ají y limón, palta, mayonesa de la casa y langostinos."),
  p("anticuchos", "Anticuchos de corazón", 1, 34, "parrilla", 9, ["maní"], "Tres palitos de corazón de res a la brasa, papa dorada, choclo y ají.", ["Punto medio", "Jugosos", "Bien cocidos"]),
  p("choclo", "Choclo con queso", 1, 18, "frio", 4, ["lácteos"], "Choclo de grano grande con queso fresco y crema de ají amarillo."),
  p("conchitas", "Conchitas a la parmesana", 1, 44, "horno", 8, ["mariscos", "lácteos"], "Conchas de abanico gratinadas con parmesano y mantequilla."),
  p("lomo", "Lomo saltado", 2, 52, "wok", 10, ["gluten"], "Lomo al wok con cebolla, tomate y ají amarillo, papas fritas y arroz.", ["Punto medio", "Jugoso", "Bien cocido"], ["Con cebolla", "Sin cebolla"]),
  p("chaufa", "Arroz chaufa de mariscos", 2, 48, "wok", 12, ["mariscos", "huevo", "gluten"], "Arroz al wok con langostinos, calamar, tortilla y cebollita china."),
  p("pescado", "Pescado a lo macho", 2, 58, "parrilla", 14, ["pescado", "mariscos"], "Filete a la plancha bajo una salsa de ají panca con mariscos y choros.", PICANTE),
  p("aji", "Ají de gallina", 2, 39, "horno", 11, ["lácteos", "gluten", "maní"], "Gallina deshilachada en crema de ají amarillo, papa, huevo, aceituna y arroz.", ["Con aceituna y huevo", "Sin aceituna", "Sin huevo"]),
  p("asado", "Asado con puré", 2, 46, "horno", 15, ["lácteos"], "Res cocida a fuego lento en su jugo, con puré de papa amarilla y verduras."),
  p("pollo", "Pollo a la brasa con ensalada", 2, 44, "parrilla", 13, [], "Un cuarto de pollo a la brasa, papas fritas y ensalada fresca.", ["Pierna", "Pecho"], ["Con papas", "Solo ensalada"]),
  p("suspiro", "Suspiro a la limeña", 3, 18, "frio", 3, ["lácteos", "huevo"], "Manjar blanco de la casa con merengue al oporto y canela."),
  p("picarones", "Picarones con miel", 3, 20, "wok", 7, ["gluten"], "Aros de zapallo y camote recién fritos, con miel de chancaca.", ["Miel encima", "Miel aparte"]),
  p("lucuma", "Helado de lúcuma", 3, 16, "frio", 2, ["lácteos"], "Tres bolas de helado de lúcuma con trozos de chocolate y barquillo."),
];
export const plato = (id: string) => CARTA.find((x) => x.id === id)!;

export const MESAS = [
  { n: 1, sitios: 2 }, { n: 2, sitios: 2 }, { n: 3, sitios: 4 }, { n: 4, sitios: 4 }, { n: 5, sitios: 6 },
  { n: 6, sitios: 4 }, { n: 7, sitios: 2 }, { n: 8, sitios: 8 }, { n: 9, sitios: 4 }, { n: 10, sitios: 2 },
];
