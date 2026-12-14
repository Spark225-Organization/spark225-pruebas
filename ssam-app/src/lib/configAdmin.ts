// Configuración y salud del SSAM (Bloque 6): tipos de pieza con su flujo
// (estilo Ziflow: qué etapas, quién revisa y regla de decisión), checklists
// editables, salud del sistema y expediente por material para auditoría.
import { supabase } from "@/lib/supabase";
import { avisarCambio } from "@/lib/pulso";
import { TIPOS_PIEZA } from "@/lib/cliente";
import type { Evento } from "@/lib/poderes";

type Registrar = (e: Evento) => Promise<string | null>;

/** Etapas que puede tener un flujo, en orden, y quién revisa por omisión. */
export const ETAPAS_FLUJO: { id: string; nombre: string; revisa: Revisor }[] = [
  { id: "ideacion", nombre: "Ideación", revisa: "direccion" },
  { id: "desarrollo_medico", nombre: "Desarrollo médico", revisa: "medico" },
  { id: "revision_direccion", nombre: "Revisión de dirección", revisa: "direccion" },
  { id: "aprobacion_cliente_medico", nombre: "Aprobación cliente (médico)", revisa: "cliente" },
  { id: "desarrollo_grafico", nombre: "Desarrollo gráfico", revisa: "diseno" },
  { id: "revision_direccion_grafico", nombre: "Revisión de dirección gráfica", revisa: "direccion" },
  { id: "validacion_medica_final", nombre: "Validación médica final", revisa: "medico" },
  { id: "aprobacion_cliente_grafico", nombre: "Aprobación cliente (gráfico)", revisa: "cliente" },
  { id: "sometimiento_final", nombre: "Sometimiento final", revisa: "regulatorio" },
];
export type Revisor = "medico" | "diseno" | "direccion" | "cliente" | "regulatorio";
export const REVISORES: Record<Revisor, string> = { medico: "Médico", diseno: "Diseño", direccion: "Dirección", cliente: "Cliente", regulatorio: "Regulatorio" };

export type TipoPieza = {
  id: string;
  nombre: string;
  dato_extra: string | null;
  ejemplo: string | null;
  etapas: string[];
  revisores: Record<string, Revisor>;
  regla_cliente: "uno" | "todos";
  orden: number;
  activo: boolean;
};

/** Lo que había en el código antes del Bloque 6: sirve de base si la tabla está vacía. */
export const tiposBase = (): TipoPieza[] =>
  TIPOS_PIEZA.map((t, i) => ({
    id: `base-${i}`,
    nombre: t.tipo,
    dato_extra: t.extra?.etiqueta ?? null,
    ejemplo: t.extra?.ejemplo ?? null,
    etapas: ETAPAS_FLUJO.map((e) => e.id),
    revisores: {},
    regla_cliente: "uno",
    orden: (i + 1) * 10,
    activo: true,
  }));

export async function cargarTipos(): Promise<{ tipos: TipoPieza[]; desdeBase: boolean }> {
  const { data, error } = await (supabase.from("tipos_pieza") as any).select("*");
  const filas = (error ? [] : data ?? []) as TipoPieza[];
  if (!filas.length) return { tipos: tiposBase(), desdeBase: true };
  return { tipos: filas.sort((a, b) => a.orden - b.orden), desdeBase: false };
}
export const revisorDe = (t: TipoPieza, etapa: string): Revisor => t.revisores?.[etapa] ?? ETAPAS_FLUJO.find((e) => e.id === etapa)?.revisa ?? "direccion";
/** Primera etapa del flujo del tipo (para crear el material desde una solicitud). */
export const primeraEtapa = (t?: TipoPieza | null) => (t?.etapas?.length ? ETAPAS_FLUJO.find((e) => t.etapas.includes(e.id))?.id ?? "ideacion" : "ideacion");

export async function guardarTipo(t: TipoPieza, antes: TipoPieza | null, motivo: string, reg: Registrar) {
  const fila = { ...t, id: t.id.startsWith("base-") || t.id.startsWith("nuevo-") ? crypto.randomUUID() : t.id };
  const { error } = await (supabase.from("tipos_pieza") as any).upsert(fila);
  if (error) return error.message;
  await reg({ accion: antes ? "editar_tipo_pieza" : "crear_tipo_pieza", objeto: t.nombre, objeto_id: fila.id, antes, despues: fila, motivo });
  avisarCambio();
  return null;
}
/** La primera vez, pasa los tipos del código a la tabla para poder editarlos. */
export async function sembrarTipos(reg: Registrar) {
  const filas = tiposBase().map((t) => ({ ...t, id: crypto.randomUUID() }));
  const { error } = await (supabase.from("tipos_pieza") as any).insert(filas);
  if (error) return error.message;
  await reg({ accion: "crear_tipo_pieza", objeto: `${filas.length} tipos de pieza iniciales`, motivo: "Se pasan los tipos que estaban en el código a la configuración" });
  avisarCambio();
  return null;
}

// ── Checklists (tabla checklist_templates) ──
export type PuntoChecklist = { id: string; tipo: string; item: string; detalle: string | null; formatos: string[] | null; orden: number; activo: boolean; cliente_id?: string | null };
export const LISTAS: { tipo: string; nombre: string; quien: string }[] = [
  { tipo: "aprobacion_cliente", nombre: "Antes de que el cliente apruebe", quien: "Cliente" },
  { tipo: "pre_envio_medico", nombre: "Antes de enviar el contenido médico", quien: "Médico" },
  { tipo: "pre_envio_grafico", nombre: "Antes de enviar el diseño", quien: "Diseño" },
  { tipo: "paquete_final", nombre: "Paquete final", quien: "Diseño" },
];
// El checklist del cliente vive en su propia tabla (checklist_cliente, SQL 13): la de Dirección
// (checklist_templates) solo acepta pre_envio_medico, pre_envio_grafico y paquete_final.
const tablaDe = (tipo: string) => (tipo === "aprobacion_cliente" ? "checklist_cliente" : "checklist_templates");
export async function cargarChecklists() {
  const [t, c] = await Promise.all([(supabase.from("checklist_templates") as any).select("*"), (supabase.from("checklist_cliente") as any).select("*")]);
  const equipo = ((t.data ?? []) as PuntoChecklist[]).filter((p) => !p.cliente_id);
  const cliente = ((c.error ? [] : c.data ?? []) as PuntoChecklist[]).map((p) => ({ ...p, tipo: "aprobacion_cliente" }));
  return { puntos: [...equipo, ...cliente].sort((a, b) => a.orden - b.orden), error: t.error?.message ?? null };
}
export async function guardarPunto(p: Partial<PuntoChecklist> & { tipo: string }, antes: PuntoChecklist | null, motivo: string, reg: Registrar) {
  const base = { ...p, id: p.id ?? crypto.randomUUID(), activo: p.activo ?? true };
  const cliente = p.tipo === "aprobacion_cliente";
  // En checklist_cliente no hay «tipo», «formatos» ni «cliente_id».
  const fila = cliente ? { id: base.id, item: base.item, detalle: base.detalle ?? null, orden: base.orden ?? 0, activo: base.activo } : { ...base, cliente_id: null };
  const { error } = await (supabase.from(tablaDe(p.tipo)) as any).upsert(fila);
  if (error) return error.message;
  await reg({ accion: antes ? (antes.activo && fila.activo === false ? "quitar_punto_checklist" : "editar_punto_checklist") : "agregar_punto_checklist", objeto: `${p.item ?? antes?.item} (${LISTAS.find((l) => l.tipo === p.tipo)?.nombre ?? p.tipo})`, objeto_id: fila.id, antes, despues: fila, motivo });
  avisarCambio();
  return null;
}
/** Checklist que confirma el cliente antes de aprobar: el configurado o, si no hay, el de siempre. */
export async function checklistCliente(base: string[]) {
  const { data, error } = await (supabase.from("checklist_cliente") as any).select("*");
  const activos = ((error ? [] : data ?? []) as PuntoChecklist[]).filter((p) => p.activo !== false).sort((a, b) => a.orden - b.orden);
  return activos.length ? activos.map((p) => p.item) : base;
}

// ── Salud ──
export type Salud = {
  materiales_activos: number; sin_responsable: number; responsable_suspendido: number; vencidos: number;
  versiones: number; bytes: number; en_papelera: number;
  personas_activas: number; suspendidas: number; pendientes: number; invitaciones: number;
  solicitudes_nuevas: number; ultima_actividad: string | null; correo: string;
};
export async function salud() {
  const { data, error } = await supabase.rpc("salud_ssam" as any);
  return { s: (data ?? null) as Salud | null, error: error?.message ?? null };
}

// ── Expediente por material ──
export async function expediente(materialId: string) {
  const q = (t: string) => (supabase.from(t) as any).select("*").eq("material_id", materialId);
  const [m, hist, files, ap, det, corr, com, aud, cal, abr, perf, cli] = await Promise.all([
    supabase.from("materials").select("*").eq("id", materialId).maybeSingle(),
    q("status_history"),
    q("files"),
    q("approvals"),
    q("decision_detalle"),
    q("decision_correcciones"),
    q("comments"),
    q("auditoria"),
    q("calificaciones"),
    q("aperturas_version"),
    supabase.from("profiles").select("id, nombre, rol, cliente_id"),
    supabase.from("clients").select("id, nombre"),
  ]);
  const archivos = (files.data ?? []) as { id: string; nombre: string }[];
  const vers = archivos.length ? await (supabase.from("file_versions") as any).select("*").in("file_id", archivos.map((a) => a.id)) : { data: [] };
  const arr = (r: any) => (r?.error ? [] : r?.data ?? []) as any[];
  return {
    material: (m.data ?? null) as any,
    historial: arr(hist),
    archivos,
    versiones: arr(vers),
    decisiones: arr(ap),
    detalle: arr(det),
    correcciones: arr(corr),
    comentarios: arr(com),
    bitacora: arr(aud),
    calificaciones: arr(cal),
    aperturas: arr(abr),
    personas: arr(perf) as { id: string; nombre: string; rol: string | null; cliente_id: string | null }[],
    clientes: arr(cli) as { id: string; nombre: string }[],
  };
}
