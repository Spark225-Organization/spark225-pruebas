// Lo que hace el cliente en su portal (Bloque 4): pedir materiales, calificar,
// aprobar con cambios menores con su checklist, y la constancia de qué versión
// abrió y cuándo (para el expediente COFEPRIS). Todo va a la base (SQL 12),
// que solo deja a cada cliente ver y tocar lo de su laboratorio.
import { supabase } from "@/lib/supabase";
import { avisarCambio } from "@/lib/pulso";
import { invalidateOperacion } from "@/data/operacion";
import { crearPuntos, separarPuntos } from "@/lib/correcciones";

const listo = () => {
  invalidateOperacion();
  avisarCambio();
};

// ── Pedir un material ──
/** Tipos de pieza y el dato extra que pide cada uno (ramificación del formulario). */
export const TIPOS_PIEZA: { tipo: string; extra?: { etiqueta: string; ejemplo: string } }[] = [
  { tipo: "Ayuda visual", extra: { etiqueta: "Número de láminas", ejemplo: "Ej. 6" } },
  { tipo: "Folleto para paciente", extra: { etiqueta: "Formato", ejemplo: "Ej. tríptico carta" } },
  { tipo: "Banner digital", extra: { etiqueta: "Medidas", ejemplo: "Ej. 300×250 y 728×90" } },
  { tipo: "Email médico" },
  { tipo: "Video corto", extra: { etiqueta: "Duración", ejemplo: "Ej. 30 segundos" } },
  { tipo: "Infografía", extra: { etiqueta: "Dónde se usará", ejemplo: "Ej. redes e impresa" } },
  { tipo: "Presentación para congreso", extra: { etiqueta: "Número de láminas", ejemplo: "Ej. 20" } },
  { tipo: "Post para redes", extra: { etiqueta: "Redes", ejemplo: "Ej. LinkedIn e Instagram" } },
  { tipo: "Folder", extra: { etiqueta: "Medidas o formato", ejemplo: "Ej. carta con bolsa interior" } },
  { tipo: "Tarjetón", extra: { etiqueta: "Medidas o formato", ejemplo: "Ej. media carta, frente y vuelta" } },
  { tipo: "Invitación", extra: { etiqueta: "Evento y fecha", ejemplo: "Ej. simposio, 15 de marzo" } },
  { tipo: "Propuesta creativa", extra: { etiqueta: "¿Para qué campaña o pieza?", ejemplo: "Ej. lanzamiento del producto" } },
  { tipo: "Blog médico", extra: { etiqueta: "Tema", ejemplo: "Ej. adherencia al tratamiento" } },
  { tipo: "Monografía", extra: { etiqueta: "Número de páginas", ejemplo: "Ej. 24" } },
  { tipo: "Otro", extra: { etiqueta: "¿Qué pieza es?", ejemplo: "Descríbela en pocas palabras" } },
];

export type MiSolicitud = {
  id: string; at?: string; created_at?: string; tipo_pieza: string; titulo: string; brief: string;
  fecha_deseada: string | null; estado: "nueva" | "necesita_info" | "aceptada" | "rechazada"; respuesta: string | null; material_id: string | null;
};

export async function pedirMaterial(d: {
  clienteId: string; userId: string; tipo: string; titulo: string; brief: string; productoId: string | null; indicacionId: string | null; fechaDeseada: string | null; archivos: File[];
}) {
  const id = crypto.randomUUID();
  const referencias: string[] = [];
  for (const f of d.archivos) {
    const ruta = `solicitudes/${d.clienteId}/${id}/${f.name.replace(/[^\w.\-]+/g, "_")}`;
    const { error } = await supabase.storage.from("material-files").upload(ruta, f);
    if (error) return `No se pudo subir ${f.name}: ${error.message}`;
    referencias.push(ruta);
  }
  const { error } = await (supabase.from("solicitudes") as any).insert({
    id, cliente_id: d.clienteId, solicitado_por: d.userId, tipo_pieza: d.tipo, titulo: d.titulo.trim(), brief: d.brief.trim(),
    producto_id: d.productoId, indicacion_id: d.indicacionId, fecha_deseada: d.fechaDeseada, referencias, estado: "nueva",
  });
  if (error) return error.message;
  listo();
  return null;
}

export async function misSolicitudes() {
  const { data, error } = await (supabase.from("solicitudes") as any).select("*");
  if (error) return [] as MiSolicitud[];
  return ((data ?? []) as MiSolicitud[]).sort((a, b) => (b.at ?? b.created_at ?? "").localeCompare(a.at ?? a.created_at ?? ""));
}

/** El cliente contesta lo que le preguntó Spark225: se suma al brief y vuelve a la bandeja. */
export async function responderInformacion(s: MiSolicitud, texto: string) {
  const fecha = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "short" });
  const brief = `${s.brief}\n\nRespuesta del cliente (${fecha}): ${texto.trim()}`;
  const { data, error } = await (supabase.from("solicitudes") as any).update({ brief, estado: "nueva" }).eq("id", s.id).select("id");
  if (error) return error.message;
  if (!data?.length) return "No se pudo guardar.";
  listo();
  return null;
}

// ── Calificar ──
export const CRITERIOS = [
  { id: "calidad", nombre: "Calidad" },
  { id: "tiempo", nombre: "Tiempo de entrega" },
  { id: "brief", nombre: "Apego a lo que pedí" },
] as const;
export type Calificacion = {
  id?: string; material_id: string; cliente_id: string; por: string; general: number;
  calidad: number | null; tiempo: number | null; brief: number | null; comentario: string | null; at?: string;
};

export async function misCalificaciones(userId: string) {
  const { data, error } = await (supabase.from("calificaciones") as any).select("*").eq("por", userId);
  return (error ? [] : data ?? []) as Calificacion[];
}
export async function calificar(c: Calificacion) {
  // Una por persona y material: si ya calificó, se actualiza.
  const { data: ya } = await (supabase.from("calificaciones") as any).select("id").eq("material_id", c.material_id).eq("por", c.por);
  const q = ya?.length
    ? (supabase.from("calificaciones") as any).update({ ...c, at: new Date().toISOString() }).eq("id", ya[0].id).select("id")
    : (supabase.from("calificaciones") as any).insert(c).select("id");
  const { data, error } = await q;
  if (error) return error.message;
  if (!data?.length) return "No se pudo guardar.";
  listo();
  return null;
}

// ── Aprobar con checklist y cambios menores ──
/** Lo que el cliente confirma antes de aprobar (se vuelve editable en el Bloque 6). */
export const CHECKLIST_CLIENTE = [
  "Nombre, presentación y dosis del producto correctos",
  "Indicación y claims dentro de lo aprobado (IPP)",
  "Referencias citadas y completas",
  "Leyendas regulatorias y aviso de publicidad presentes",
];

/** Constancia de la decisión: qué confirmó en el checklist y si pidió cambios menores. */
export async function guardarDetalleDecision(d: { materialId: string; versionId: string | null; userId: string; checklist: string[]; cambiosMenores: string[] }) {
  const { error } = await (supabase.from("decision_detalle") as any).insert({
    material_id: d.materialId, version_id: d.versionId, por: d.userId, decision: "aprobado",
    checklist: d.checklist, cambios_menores: d.cambiosMenores.length > 0,
  });
  return error?.message ?? null;
}

/** «Aprobado con cambios menores»: el material avanza y los cambios quedan como puntos para Spark225. */
export async function registrarCambiosMenores(materialId: string, versionId: string | null, autor: { id: string; name: string }, texto: string) {
  const puntos = separarPuntos(texto);
  if (!puntos.length) return null;
  const { data, error } = await (supabase.from("comments") as any)
    .insert({ material_id: materialId, autor_id: autor.id, texto: `Aprobado con cambios menores (no requiere otra revisión):\n${puntos.map((p, i) => `${i + 1}. ${p}`).join("\n")}`, visibilidad: "visible_para_cliente", requiere_cambio: false, estado: "resuelto", version_id: versionId })
    .select("id")
    .single();
  if (error || !data) return error?.message ?? "No se pudo guardar el comentario.";
  return (await crearPuntos(materialId, data.id, versionId, autor.id, puntos)).error;
}

// ── Constancia de aperturas de versión ──
const vistas = new Set<string>();
/** Registra una vez por sesión que esta persona abrió esta versión (para el expediente). */
export async function registrarApertura(materialId: string, versionId: string, userId: string) {
  const k = `${userId}:${versionId}`;
  if (vistas.has(k)) return;
  vistas.add(k);
  await (supabase.from("aperturas_version") as any).insert({ material_id: materialId, version_id: versionId, por: userId });
}
