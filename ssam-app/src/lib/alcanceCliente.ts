// Alcance de cada cuenta de cliente (SQL 22): sector (unidades de negocio), productos y nivel.
// La base lo hace cumplir (reglas restrictivas, en_mi_alcance y el trigger de aprobaciones);
// aquí solo se decide qué mostrar.

export type Nivel = "consulta" | "revisor" | "aprobador_medico" | "aprobador_grafico" | "aprobador_total";

export const NIVELES: { id: Nivel; nombre: string; corto: string; detalle: string }[] = [
  { id: "consulta", nombre: "Consulta", corto: "Consulta", detalle: "Ve los materiales y su avance. No comenta ni aprueba." },
  { id: "revisor", nombre: "Revisor", corto: "Revisor", detalle: "Ve y comenta. No aprueba." },
  { id: "aprobador_medico", nombre: "Aprobador médico", corto: "Aprueba médico", detalle: "Aprueba o devuelve el contenido médico." },
  { id: "aprobador_grafico", nombre: "Aprobador de marca / gráfico", corto: "Aprueba diseño", detalle: "Aprueba o devuelve el diseño." },
  { id: "aprobador_total", nombre: "Aprueba ambas etapas", corto: "Aprueba todo", detalle: "Aprueba o devuelve el contenido médico y el diseño." },
];
export const nombreNivel = (n: Nivel) => NIVELES.find((x) => x.id === n)?.corto ?? "Aprueba";

type ConNivel = { nivel_cliente?: string | null; tipo_contacto?: string | null };
/** Nivel efectivo: el guardado o, en cuentas anteriores al SQL 22, el que da su tipo de contacto. */
export const nivelDe = (p: ConNivel | null | undefined): Nivel =>
  (p?.nivel_cliente as Nivel) || (p?.tipo_contacto === "solo_ve" ? "consulta" : "aprobador_total");

export const esAprobador = (n: Nivel) => n.startsWith("aprobador");
export const tipoContactoDe = (n: Nivel) => (esAprobador(n) ? "aprueba" : "solo_ve");
export const puedeComentar = (n: Nivel) => n !== "consulta";
/** ¿Puede aprobar o devolver en esta etapa del material? */
export const puedeDecidir = (n: Nivel, status: string) =>
  n === "aprobador_total" ||
  (n === "aprobador_medico" && status === "aprobacion_cliente_medico") ||
  (n === "aprobador_grafico" && status === "aprobacion_cliente_grafico");

export type Alcance = { unidades: string[] | null; productos: string[] | null; nivel: Nivel; puede_solicitar: boolean };
export const ALCANCE_TOTAL: Alcance = { unidades: null, productos: null, nivel: "aprobador_total", puede_solicitar: true };

type ConAlcance = ConNivel & { alcance_unidades?: string[] | null; alcance_productos?: string[] | null; puede_solicitar?: boolean | null };
export const alcanceDe = (p: ConAlcance | null | undefined): Alcance => ({
  unidades: p?.alcance_unidades?.length ? p.alcance_unidades : null,
  productos: p?.alcance_productos?.length ? p.alcance_productos : null,
  nivel: nivelDe(p),
  puede_solicitar: p?.puede_solicitar !== false,
});
/** Columnas de profiles / invitaciones para guardar un alcance. */
export const columnasAlcance = (a: Alcance) => ({
  alcance_unidades: a.unidades?.length ? a.unidades : null,
  alcance_productos: a.productos?.length ? a.productos : null,
  nivel_cliente: a.nivel,
  puede_solicitar: a.puede_solicitar,
  tipo_contacto: tipoContactoDe(a.nivel),
});

/** ¿Este producto entra en el alcance? (igual que en_mi_alcance de la base) */
export function productoEnAlcance(a: Pick<Alcance, "unidades" | "productos">, producto: { id: string; unidad_id?: string | null } | undefined) {
  if (a.productos?.length) return !!producto && a.productos.includes(producto.id);
  if (a.unidades?.length) return !!producto?.unidad_id && a.unidades.includes(producto.unidad_id);
  return true;
}

/** Resumen corto: «Oncología · Producto A» o «Todo el laboratorio». */
export function resumenAlcance(a: Pick<Alcance, "unidades" | "productos">, unidades: Map<string, string>, productos: Map<string, string>) {
  if (a.productos?.length) return a.productos.map((id) => productos.get(id) ?? "Producto").join(", ");
  if (a.unidades?.length) return a.unidades.map((id) => unidades.get(id) ?? "Sector").join(", ");
  return "Todo el laboratorio";
}
