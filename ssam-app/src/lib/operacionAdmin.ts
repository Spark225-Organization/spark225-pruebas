// Operación de materiales desde el panel de administrador (Bloque 3): atorados,
// acciones en grupo, papelera, decisiones, solicitudes, anuncios y mantenimiento.
// Cada acción pasa por la base (SQL 11) y deja rastro en la bitácora.
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";
import { invalidateOperacion } from "@/data/operacion";
import { avisarCambio } from "@/lib/pulso";
import { dependeDe, type Dependencia } from "@/lib/statusModel";
import type { Evento } from "@/lib/poderes";
import { reglas } from "@/lib/configBase";

type Registrar = (e: Evento) => Promise<string | null>;
const listo = () => {
  invalidateOperacion();
  avisarCambio();
};

export type MaterialAdmin = {
  id: string;
  folio: number | null;
  titulo: string;
  status: string;
  cliente_id: string | null;
  responsable_principal_id: string | null;
  fecha_comprometida: string | null;
  fecha_requerida_cliente: string | null;
  updated_at: string | null;
};
export type Persona = { id: string; nombre: string | null; rol: string | null; cliente_id: string | null; suspendido?: boolean | null };

/** Días para considerar «atorado» un material en su etapa (regla editable, Bloque 7). */
export const diasAtorado = () => reglas().diasAtorado;
const TERMINALES = new Set(["implementado", "archivado"]);
const DIA = 86400000;

export async function cargarMateriales() {
  const [m, c, p, h] = await Promise.all([
    supabase.from("materials").select("id, folio, titulo, status, cliente_id, responsable_principal_id, fecha_comprometida, fecha_requerida_cliente, updated_at"),
    supabase.from("clients").select("id, nombre"),
    supabase.from("profiles").select("*"),
    // La base real guarda performed_at por cambio; la demo, inicio/fin. La etapa
    // actual empieza en el cambio más reciente de cada material.
    supabase.from("status_history").select("*"),
  ]);
  const abiertas = new Map<string, string>();
  ((h.data ?? []) as { material_id: string; inicio?: string; fin?: string | null; performed_at?: string }[]).forEach((x) => {
    const desde = x.inicio ?? x.performed_at;
    if (!desde || x.fin) return;
    if (!abiertas.has(x.material_id) || desde > abiertas.get(x.material_id)!) abiertas.set(x.material_id, desde);
  });
  const materiales = ((m.data ?? []) as MaterialAdmin[]).map((x) => {
    const desde = abiertas.get(x.id) ?? x.updated_at;
    const dias = desde ? Math.max(0, Math.floor((Date.now() - new Date(desde).getTime()) / DIA)) : 0;
    return { ...x, diasEtapa: dias, depende: dependeDe(x.status) as Dependencia, activo: !TERMINALES.has(x.status) };
  });
  return {
    materiales: materiales.sort((a, b) => (b.folio ?? 0) - (a.folio ?? 0)),
    clientes: (c.data ?? []) as { id: string; nombre: string }[],
    personas: (p.data ?? []) as Persona[],
    error: m.error?.message ?? null,
  };
}
export type MaterialFila = Awaited<ReturnType<typeof cargarMateriales>>["materiales"][number];

const nombres = (ms: MaterialAdmin[]) => ms.map((m) => `${m.folio ? `#${m.folio}` : m.titulo}`).join(", ");

/** Corre una acción por material y junta los errores; deja un solo registro en la bitácora. */
async function porMaterial(ms: MaterialAdmin[], hacer: (m: MaterialAdmin) => Promise<string | null>, evento: Evento, registrar: Registrar) {
  const fallos: string[] = [];
  const hechos: MaterialAdmin[] = [];
  for (const m of ms) {
    const e = await hacer(m);
    if (e) fallos.push(`${m.folio ? `#${m.folio}` : m.titulo}: ${e}`);
    else hechos.push(m);
  }
  if (hechos.length) {
    await registrar({ ...evento, objeto: `${hechos.length} ${hechos.length === 1 ? "material" : "materiales"} (${nombres(hechos)})`, antes: { materiales: hechos.map((m) => ({ id: m.id, status: m.status, responsable: m.responsable_principal_id, fecha: m.fecha_comprometida })) } });
    listo();
  }
  return { hechos: hechos.length, fallos };
}

export const masivo = {
  responsable: (ms: MaterialAdmin[], a: Persona, motivo: string, reg: Registrar) =>
    porMaterial(
      ms,
      async (m) => {
        const { data, error } = await (supabase.from("materials") as any).update({ responsable_principal_id: a.id }).eq("id", m.id).select("id");
        return error?.message ?? (data?.length ? null : "sin permiso");
      },
      { accion: "masivo_responsable", despues: { responsable: a.id, nombre: a.nombre }, motivo },
      reg,
    ),
  fecha: (ms: MaterialAdmin[], fecha: string, motivo: string, reg: Registrar) =>
    porMaterial(ms, async (m) => (await api.materials.setFechaComprometida(m.id, fecha, motivo, "otro")).error, { accion: "masivo_fecha", despues: { fecha_comprometida: fecha }, motivo }, reg),
  etapa: (ms: MaterialAdmin[], status: string, motivo: string, reg: Registrar) =>
    porMaterial(ms, async (m) => (m.status === status ? null : /^aprobacion_cliente_/.test(status) ? "Para enviar al cliente se exige el checklist de envío: use «Enviar al cliente» en el material." : (await api.materials.changeStatus(m.id, status)).error), { accion: status === "archivado" ? "masivo_archivar" : "masivo_etapa", despues: { status }, motivo }, reg),
  papelera: async (ms: MaterialAdmin[], motivo: string) => {
    const fallos: string[] = [];
    for (const m of ms) {
      const { error } = await supabase.rpc("mandar_a_papelera" as any, { p_tipo: "material", p_id: m.id, p_motivo: motivo } as any);
      if (error) fallos.push(`#${m.folio}: ${error.message}`);
    }
    listo();
    return { hechos: ms.length - fallos.length, fallos };
  },
};

// ── Papelera ──
export type EnPapelera = { tipo: "material" | "version"; id: string; nombre: string; cliente: string | null; eliminado_at: string; eliminado_por: string | null; motivo: string | null; con_decision: boolean };
export async function papelera() {
  const { data, error } = await supabase.rpc("papelera_listar" as any);
  return { lista: (data ?? []) as EnPapelera[], error: error?.message ?? null };
}
export async function restaurar(x: EnPapelera, motivo: string) {
  const { error } = await supabase.rpc("restaurar" as any, { p_tipo: x.tipo, p_id: x.id, p_motivo: motivo } as any);
  if (!error) listo();
  return error?.message ?? null;
}
export async function borrarParaSiempre(x: EnPapelera, motivo: string) {
  const { data, error } = await supabase.rpc("borrar_para_siempre" as any, { p_tipo: x.tipo, p_id: x.id, p_motivo: motivo } as any);
  if (error) return error.message;
  // La base devuelve las rutas de los archivos para quitarlos del almacenamiento.
  const rutas = ((data ?? []) as string[]).filter((r) => r && !/^https?:/.test(r));
  if (rutas.length) await supabase.storage.from("material-files").remove(rutas);
  listo();
  return null;
}

// ── Decisiones del cliente ──
export type Decision = { id: string; material_id: string; stage: string; decision: string; motivo: string | null; comentario: string | null; created_at: string; approver_id: string | null };
export async function decisiones(materialId: string) {
  const [a, r] = await Promise.all([
    supabase.from("approvals").select("*").eq("material_id", materialId),
    (supabase.from("decision_correcciones") as any).select("*").eq("material_id", materialId),
  ]);
  return {
    decisiones: ((a.data ?? []) as Decision[]).sort((x, y) => y.created_at.localeCompare(x.created_at)),
    correcciones: (r.error ? [] : r.data ?? []) as { approval_id: string; motivo: string; at: string }[],
  };
}
export async function reabrirDecision(d: Decision, motivo: string) {
  const { error } = await supabase.rpc("reabrir_decision" as any, { p_approval_id: d.id, p_motivo: motivo } as any);
  if (!error) listo();
  return error?.message ?? null;
}

// ── Solicitudes de clientes ──
export type Solicitud = {
  id: string; at?: string; created_at?: string; cliente_id: string; solicitado_por: string | null; tipo_pieza: string; titulo: string; brief: string;
  producto_id: string | null; indicacion_id: string | null; fecha_deseada: string | null; referencias: string[] | null;
  estado: "nueva" | "necesita_info" | "aceptada" | "rechazada"; respuesta: string | null; material_id: string | null;
};
export const ESTADO_SOLICITUD: Record<Solicitud["estado"], string> = { nueva: "Nueva", necesita_info: "Esperando al cliente", aceptada: "Aceptada", rechazada: "Rechazada" };

export async function cargarSolicitudes() {
  const [s, c, p, pr, i] = await Promise.all([
    (supabase.from("solicitudes") as any).select("*"),
    supabase.from("clients").select("id, nombre"),
    supabase.from("profiles").select("*"),
    supabase.from("products").select("id, nombre, unidad_id, cliente_id"),
    supabase.from("indications").select("id, nombre"),
  ]);
  return {
    solicitudes: ((s.error ? [] : s.data ?? []) as Solicitud[]).sort((a, b) => (b.at ?? b.created_at ?? "").localeCompare(a.at ?? a.created_at ?? "")),
    clientes: (c.data ?? []) as { id: string; nombre: string }[],
    personas: (p.data ?? []) as Persona[],
    productos: (pr.data ?? []) as { id: string; nombre: string; unidad_id: string | null }[],
    indicaciones: (i.data ?? []) as { id: string; nombre: string }[],
    sinTabla: !!s.error,
  };
}

const hoyISO = () => new Date().toISOString().slice(0, 10);

/** Acepta la solicitud y crea el material con lo que pidió el cliente. */
export async function aceptarSolicitud(s: Solicitud, responsable: Persona, comprometida: string, unidad: string | null, motivo: string, reg: Registrar, etapaInicial = "ideacion") {
  const fila = {
    titulo: `${s.tipo_pieza} · ${s.titulo}`,
    cliente_id: s.cliente_id,
    producto_id: s.producto_id,
    indicacion_id: s.indicacion_id,
    unidad_id: unidad,
    status: etapaInicial,
    prioridad: "media",
    formato_material: s.tipo_pieza,
    responsable_principal_id: responsable.id,
    fecha_solicitud: (s.at ?? s.created_at ?? hoyISO()).slice(0, 10),
    fecha_comprometida: comprometida,
    fecha_comprometida_original: comprometida,
    fecha_requerida_cliente: s.fecha_deseada,
    visible_para_cliente: true,
  };
  const { data: nuevo, error } = await (supabase as any).from("materials").insert(fila).select().single();
  if (error || !nuevo) return error?.message ?? "No se pudo crear el material.";
  const u = await (supabase.from("solicitudes") as any).update({ estado: "aceptada", material_id: nuevo.id, respuesta: motivo || null }).eq("id", s.id).select("id");
  if (u.error) return u.error.message;
  await reg({ accion: "aceptar_solicitud", objeto: s.titulo, objeto_id: s.id, material_id: nuevo.id, cliente_id: s.cliente_id, despues: { material: nuevo.id, responsable: responsable.nombre, fecha_comprometida: comprometida }, motivo });
  listo();
  return null;
}
export async function responderSolicitud(s: Solicitud, estado: "necesita_info" | "rechazada", texto: string, reg: Registrar) {
  const { data, error } = await (supabase.from("solicitudes") as any).update({ estado, respuesta: texto }).eq("id", s.id).select("id");
  if (error) return error.message;
  if (!data?.length) return "La base no aceptó el cambio (sin permiso).";
  await reg({ accion: estado === "rechazada" ? "rechazar_solicitud" : "pedir_info_solicitud", objeto: s.titulo, objeto_id: s.id, cliente_id: s.cliente_id, antes: { estado: s.estado }, despues: { estado }, motivo: texto });
  listo();
  return null;
}

// ── Anuncio y mantenimiento ──
export type Anuncio = { id: string; texto: string; alcance: "todos" | "internos" | "cliente"; cliente_id: string | null; hasta: string | null; activo: boolean; at?: string; created_at?: string };
export async function cargarAvisos() {
  const [a, e] = await Promise.all([(supabase.from("anuncios") as any).select("*"), (supabase.from("ssam_estado") as any).select("*").eq("id", "general").maybeSingle()]);
  return {
    anuncios: ((a.error ? [] : a.data ?? []) as Anuncio[]).sort((x, y) => (y.at ?? y.created_at ?? "").localeCompare(x.at ?? x.created_at ?? "")),
    estado: (e.data ?? { id: "general", mantenimiento: false, mensaje: null }) as { mantenimiento: boolean; mensaje: string | null },
  };
}
/** Anuncios vigentes para quien mira (la base ya filtra por cliente). */
export const vigentes = (as: Anuncio[], esCliente: boolean) =>
  as.filter((a) => a.activo && (!a.hasta || a.hasta >= hoyISO()) && (esCliente ? a.alcance !== "internos" : a.alcance !== "cliente"));

export async function publicarAnuncio(a: Omit<Anuncio, "id" | "activo">, motivo: string, reg: Registrar) {
  const { error } = await (supabase.from("anuncios") as any).insert({ ...a, activo: true });
  if (error) return error.message;
  await reg({ accion: "publicar_anuncio", objeto: a.texto.slice(0, 80), cliente_id: a.cliente_id, despues: a, motivo });
  listo();
  return null;
}
export async function retirarAnuncio(a: Anuncio, motivo: string, reg: Registrar) {
  const { error } = await (supabase.from("anuncios") as any).update({ activo: false }).eq("id", a.id);
  if (error) return error.message;
  await reg({ accion: "retirar_anuncio", objeto: a.texto.slice(0, 80), objeto_id: a.id, cliente_id: a.cliente_id, motivo });
  listo();
  return null;
}
export async function ponerMantenimiento(activo: boolean, mensaje: string, motivo: string, reg: Registrar) {
  const { error } = await (supabase.from("ssam_estado") as any).upsert({ id: "general", mantenimiento: activo, mensaje: mensaje || null });
  if (error) return error.message;
  await reg({ accion: activo ? "mantenimiento_on" : "mantenimiento_off", despues: { mensaje }, motivo });
  listo();
  return null;
}
