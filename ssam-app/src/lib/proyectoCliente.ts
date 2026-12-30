// «Mi proyecto»: la otra mitad del portal del cliente (Weekly, 28 dic 2026).
// Con su mismo usuario ve sus resultados (citas, ventas y origen), en qué se está
// trabajando y comenta. Todo lo escribe y publica Spark225 en palabras del cliente:
// aquí nunca se copian tareas internas ni porcentajes técnicos, y solo hay totales
// (jamás nombres ni datos de pacientes). Tablas: SQL 24.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { avisarCambio, usePulso } from "@/lib/pulso";

export type EstadoTrabajo = "listo" | "en_curso" | "sigue";
export type Trabajo = {
  id: string; cliente_id: string; unidad_id: string | null; titulo: string; detalle: string | null; estado: EstadoTrabajo;
  fecha: string | null; necesitamos: string | null; publicado: boolean; created_at?: string;
};
export type Origen = { origen: string; citas: number };
/** Totales de un mes. null = todavía no hay fuente para ese dato (se muestra «Pendiente»). */
export type Resultado = {
  id: string; cliente_id: string; unidad_id: string | null; periodo: string; citas: number | null; ventas: number | null;
  origenes: Origen[]; nota: string | null; actualizado_al: string; publicado: boolean;
};
export type ComentarioProyecto = {
  id: string; cliente_id: string; unidad_id: string | null; autor_id: string; sobre: string; texto: string; created_at: string;
  profiles?: { nombre: string; cliente_id: string | null } | null;
};
export type Proyecto = { trabajos: Trabajo[]; resultados: Resultado[]; comentarios: ComentarioProyecto[] };

export const ESTADOS_TRABAJO: { id: EstadoTrabajo; nombre: string; ayuda: string; color: string; vacio: string }[] = [
  { id: "en_curso", nombre: "En esto estamos", ayuda: "Lo que Spark225 trabaja ahora", color: "#E37439", vacio: "Nada en curso por ahora." },
  { id: "sigue", nombre: "Lo que sigue", ayuda: "Los próximos pasos", color: "#8894A0", vacio: "Sin próximos pasos por ahora." },
  { id: "listo", nombre: "Ya está listo", ayuda: "Lo terminado más reciente", color: "#2E9E5B", vacio: "Aún no hay avances terminados." },
];
export const ORIGENES = ["Facebook e Instagram", "Google", "Sitio web", "WhatsApp", "Recomendación", "Otro"];
export const TEMAS = ["General", "Resultados", "Avances"];

const tabla = (t: string) => supabase.from(t as any) as any;
const dia = (f: string) => new Date(`${f.slice(0, 10)}T12:00:00`);
export const nombreMes = (p: string) => dia(p).toLocaleDateString("es-MX", { month: "long", year: "numeric" });
export const soloMes = (p: string) => dia(p).toLocaleDateString("es-MX", { month: "long" });
export const fechaLarga = (f: string) => dia(f).toLocaleDateString("es-MX", { day: "numeric", month: "long" });
export const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
/** El corte es anterior al último día del mes: las cifras son parciales. */
export function esParcial(r: Pick<Resultado, "periodo" | "actualizado_al">) {
  const p = dia(r.periodo);
  return dia(r.actualizado_al) < new Date(p.getFullYear(), p.getMonth() + 1, 0);
}
/** Mes inmediato anterior, si está publicado; sin él no se compara. */
export function mesAnterior(r: Resultado, todos: Resultado[]) {
  const p = dia(r.periodo);
  const q = new Date(p.getFullYear(), p.getMonth() - 1, 1);
  const k = `${q.getFullYear()}-${String(q.getMonth() + 1).padStart(2, "0")}`;
  return todos.find((x) => x.periodo.slice(0, 7) === k) ?? null;
}
/** Orígenes de mayor a menor; lo que falta para llegar al total se dice, no se reparte. */
export function origenesDe(r: Resultado): Origen[] {
  const xs = (r.origenes ?? []).filter((o) => o.citas > 0).sort((a, b) => b.citas - a.citas);
  const falta = (r.citas ?? 0) - xs.reduce((s, o) => s + o.citas, 0);
  return xs.length && falta > 0 ? [...xs, { origen: "Sin identificar", citas: falta }] : xs;
}

/** ¿Esta cuenta de cliente ve «Mi proyecto»? null = cargando. Sin el SQL 24, no. */
export function useVeProyecto(): boolean | null {
  const { user } = useAuth();
  const pulso = usePulso();
  const [ve, setVe] = useState<{ id: string; ok: boolean } | null>(null);
  const id = user?.role === "client" ? user.id : null;
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    tabla("proyecto_accesos").select("perfil_id").eq("perfil_id", id).then(({ data, error }: any) => vivo && setVe({ id, ok: !error && !!data?.length }));
    return () => { vivo = false; };
  }, [id, pulso]);
  return id ? (ve?.id === id ? ve.ok : null) : false;
}

export async function cargarProyecto(clienteId: string): Promise<{ data: Proyecto | null; error: string | null }> {
  const [t, r, c] = await Promise.all([
    tabla("proyecto_trabajos").select("*").eq("cliente_id", clienteId).order("created_at", { ascending: false }),
    tabla("proyecto_resultados").select("*").eq("cliente_id", clienteId).order("periodo", { ascending: false }),
    tabla("proyecto_comentarios").select("*, profiles!proyecto_comentarios_autor_id_fkey(nombre, cliente_id)").eq("cliente_id", clienteId).order("created_at"),
  ]);
  const e = t.error ?? r.error ?? c.error;
  if (e) return { data: null, error: e.message };
  return { data: { trabajos: t.data ?? [], resultados: r.data ?? [], comentarios: c.data ?? [] }, error: null };
}

export async function comentarProyecto(c: { cliente_id: string; unidad_id: string | null; autor_id: string; sobre: string; texto: string }) {
  const { error } = await tabla("proyecto_comentarios").insert(c);
  if (!error) avisarCambio();
  return (error?.message as string) ?? null;
}

// ── Solo administradores ──
async function guardar(t: string, fila: Record<string, unknown> & { id?: string }) {
  const { id, ...datos } = fila;
  const { data, error } = await (id ? tabla(t).update(datos).eq("id", id) : tabla(t).insert(datos)).select("id");
  if (error) return error.message as string;
  if (!data?.length) return "No se pudo guardar.";
  avisarCambio();
  return null;
}
export const guardarTrabajo = (t: Omit<Trabajo, "id" | "created_at"> & { id?: string }) => guardar("proyecto_trabajos", t);
export const guardarResultado = (r: Omit<Resultado, "id"> & { id?: string }) => guardar("proyecto_resultados", r);
export async function borrarTrabajo(id: string) {
  const { error } = await tabla("proyecto_trabajos").delete().eq("id", id);
  if (!error) avisarCambio();
  return (error?.message as string) ?? null;
}
export async function cargarAccesos(clienteId: string) {
  const [p, a] = await Promise.all([
    tabla("profiles").select("id, nombre, email").eq("cliente_id", clienteId).order("nombre"),
    tabla("proyecto_accesos").select("perfil_id"),
  ]);
  const con = new Set(((a.data ?? []) as { perfil_id: string }[]).map((x) => x.perfil_id));
  return ((p.data ?? []) as { id: string; nombre: string; email: string }[]).map((x) => ({ ...x, ve: con.has(x.id) }));
}
export async function ponerAcceso(perfilId: string, ve: boolean) {
  const { error } = ve ? await tabla("proyecto_accesos").insert({ perfil_id: perfilId }) : await tabla("proyecto_accesos").delete().eq("perfil_id", perfilId);
  if (!error) avisarCambio();
  return (error?.message as string) ?? null;
}
