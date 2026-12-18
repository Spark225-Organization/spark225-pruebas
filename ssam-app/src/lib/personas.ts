// Personas y accesos (Bloque 2). Cada cambio pasa por la base (que lo hace
// cumplir: SQL 09 y 10) y queda en la bitácora con antes, después y motivo.
import { supabase } from "@/lib/supabase";
import { normalizeRol, type Role } from "@/lib/auth";
import { invalidateOperacion } from "@/data/operacion";
import { avisarCambio } from "@/lib/pulso";
import type { Evento } from "@/lib/poderes";
import { columnasAlcance, type Alcance } from "@/lib/alcanceCliente";

export type Perfil = {
  id: string;
  nombre: string | null;
  email: string | null;
  rol: string | null;
  cliente_id: string | null;
  estado: string | null;
  poderes?: string[] | null;
  suspendido?: boolean | null;
  tipo_contacto?: "aprueba" | "solo_ve" | null;
  created_at?: string | null;
  /** SQL 22: alcance de la cuenta de cliente. */
  alcance_unidades?: string[] | null;
  alcance_productos?: string[] | null;
  nivel_cliente?: string | null;
  puede_solicitar?: boolean | null;
};
export type Invitacion = {
  id: string;
  email: string;
  nombre: string | null;
  rol: string | null;
  cliente_id: string | null;
  tipo_contacto: string | null;
  estado: "pendiente" | "aceptada" | "cancelada";
  at?: string;
  created_at?: string;
  motivo?: string | null;
  /** SQL 18: alta (crear cuenta) o nueva_contrasena. */
  tipo?: TipoEnlace | null;
  expira_at?: string | null;
  alcance_unidades?: string[] | null;
  alcance_productos?: string[] | null;
  nivel_cliente?: string | null;
  puede_solicitar?: boolean | null;
};
export type TipoEnlace = "alta" | "nueva_contrasena";
export type MaterialMin = { id: string; folio: number | null; titulo: string; status: string; cliente_id: string | null; responsable_principal_id: string | null };

export type Grupo = "internos" | "clientes" | "pendientes" | "suspendidos";

export const rolDe = (p: Perfil): Role | null => (p.rol ? normalizeRol(p.rol) : null);
// En la base real, quien se registra entra con rol «cliente» y sin laboratorio (handle_new_user):
// eso es «pendiente» hasta que un administrador le dé acceso.
export const esPendiente = (p: Perfil) => (!p.rol || normalizeRol(p.rol) === "client") && !p.cliente_id && String(p.estado ?? "activo").toLowerCase() !== "inactivo";
export const esRechazado = (p: Perfil) => String(p.estado ?? "").toLowerCase() === "inactivo";
export const esContacto = (p: Perfil) => rolDe(p) === "client" && !!p.cliente_id;
export const grupoDe = (p: Perfil): Grupo | null =>
  p.suspendido ? "suspendidos" : esRechazado(p) ? null : esPendiente(p) ? "pendientes" : esContacto(p) ? "clientes" : p.rol && rolDe(p) !== "client" ? "internos" : null;

export const ROLES_INTERNOS: Role[] = ["admin", "medical", "creative", "veeva"];
export const TIPO_CONTACTO = { aprueba: "Aprueba", solo_ve: "Solo ve" } as const;
const TERMINALES = new Set(["implementado", "archivado"]);
export const activo = (m: MaterialMin) => !TERMINALES.has(m.status);

/** Valor que se guarda en profiles.rol: el que ya usa la base para ese rol (español o inglés). */
export function valorRol(rol: Role, perfiles: Perfil[]): string {
  const visto = perfiles.find((p) => p.rol && normalizeRol(p.rol) === rol)?.rol;
  // Valores del enum app_role de la base: admin, medical, creativo, veeva, cliente.
  return visto ?? { admin: "admin", medical: "medical", creative: "creativo", veeva: "veeva", client: "cliente" }[rol];
}

export async function cargarPersonas() {
  const [p, c, m, i, u, pr] = await Promise.all([
    supabase.from("profiles").select("*"),
    supabase.from("clients").select("id, nombre"),
    supabase.from("materials").select("id, folio, titulo, status, cliente_id, responsable_principal_id"),
    (supabase.from("invitaciones") as any).select("*"),
    supabase.from("business_units").select("id, nombre"),
    supabase.from("products").select("id, nombre"),
  ]);
  return {
    perfiles: ((p.data ?? []) as Perfil[]).sort((a, b) => (a.nombre ?? a.email ?? "").localeCompare(b.nombre ?? b.email ?? "", "es")),
    clientes: (c.data ?? []) as { id: string; nombre: string }[],
    materiales: (m.data ?? []) as MaterialMin[],
    // Si la tabla aún no existe (SQL 10 sin correr), simplemente no hay invitaciones.
    // Las caducadas ya no sirven: no se muestran.
    invitaciones: ((i.error ? [] : i.data ?? []) as Invitacion[]).filter((x) => x.estado === "pendiente" && (!x.expira_at || new Date(x.expira_at).getTime() > Date.now())),
    error: p.error?.message ?? null,
    // Nombres de sectores y productos, para el resumen del alcance de cada contacto.
    unidades: new Map(((u.data ?? []) as { id: string; nombre: string }[]).map((x) => [x.id, x.nombre])),
    productos: new Map(((pr.data ?? []) as { id: string; nombre: string }[]).map((x) => [x.id, x.nombre])),
  };
}

type Registrar = (e: Evento) => Promise<string | null>;
const listo = () => {
  invalidateOperacion();
  avisarCambio();
};

/** Cambia campos del perfil y deja el antes y el después en la bitácora. */
export async function cambiarPerfil(p: Perfil, cambios: Partial<Perfil>, accion: string, motivo: string, registrar: Registrar) {
  const antes = Object.fromEntries(Object.keys(cambios).map((k) => [k, (p as any)[k] ?? null]));
  const { data, error } = await (supabase.from("profiles") as any).update(cambios).eq("id", p.id).select("id");
  if (error) return error.message as string;
  if (!data?.length) return "La base no aceptó el cambio (sin permiso).";
  const e = await registrar({ accion, objeto: p.nombre ?? p.email, objeto_id: p.id, cliente_id: p.cliente_id, antes, despues: cambios, motivo });
  listo();
  return e;
}

/** Pasa los materiales activos de una persona a otra. */
export async function reasignar(de: Perfil, a: Perfil, materiales: MaterialMin[], motivo: string, registrar: Registrar) {
  if (!materiales.length) return null;
  const ids = materiales.map((m) => m.id);
  const { data, error } = await (supabase.from("materials") as any).update({ responsable_principal_id: a.id }).in("id", ids).select("id");
  if (error) return error.message as string;
  if (!data?.length) return "La base no aceptó el cambio (sin permiso).";
  const e = await registrar({
    accion: "reasignar",
    objeto: `${materiales.length} ${materiales.length === 1 ? "material" : "materiales"} de ${de.nombre} a ${a.nombre}`,
    objeto_id: de.id,
    antes: { responsable: de.id, materiales: ids },
    despues: { responsable: a.id },
    motivo,
  });
  listo();
  return e;
}

export async function invitar(datos: Omit<Invitacion, "id" | "estado">, registrar: Registrar) {
  const fila = { ...datos, email: datos.email.trim().toLowerCase(), estado: "pendiente" };
  const { error } = await (supabase.from("invitaciones") as any).insert(fila);
  if (error) return error.message as string;
  const e = await registrar({ accion: "invitar", objeto: fila.email, cliente_id: datos.cliente_id, despues: fila, motivo: datos.motivo ?? null });
  listo();
  return e;
}

export async function cancelarInvitacion(inv: Invitacion, motivo: string, registrar: Registrar) {
  const { error } = await (supabase.from("invitaciones") as any).update({ estado: "cancelada" }).eq("id", inv.id);
  if (error) return error.message as string;
  const e = await registrar({ accion: "cancelar_invitacion", objeto: inv.email, objeto_id: inv.id, antes: { estado: "pendiente" }, despues: { estado: "cancelada" }, motivo });
  listo();
  return e;
}

/** Dirección del enlace de un solo uso. La clave va después de «#»: no viaja al servidor de la página. */
export const urlEnlace = (token: string) => `${window.location.origin}${import.meta.env.BASE_URL}enlace#k=${token}`;

/**
 * Crea un enlace de un solo uso (SQL 18): «alta» crea la cuenta con este rol o laboratorio;
 * «nueva_contrasena» deja a esa cuenta definir una contraseña nueva. Solo sirve con ese correo
 * y caduca a los 7 días. La base solo deja crearlos a un administrador con correo @spark225.com.
 */
export async function crearEnlace(
  tipo: TipoEnlace,
  datos: { email: string; nombre?: string | null; rol?: string | null; cliente_id?: string | null; tipo_contacto?: string | null; motivo?: string | null; alcance?: Alcance | null },
  registrar: Registrar,
): Promise<{ error: string | null; url?: string }> {
  const email = datos.email.trim().toLowerCase();
  const { data, error } = await (supabase as any).rpc("crear_enlace", {
    p_tipo: tipo,
    p_email: email,
    p_nombre: datos.nombre ?? null,
    p_rol: datos.rol ?? null,
    p_cliente_id: datos.cliente_id ?? null,
    p_tipo_contacto: datos.tipo_contacto ?? null,
    p_motivo: datos.motivo ?? null,
  });
  if (error) return { error: error.message as string };
  if (!data) return { error: "La base no devolvió el enlace." };
  // SQL 22: el enlace lleva el alcance (sector, productos y nivel) a la cuenta nueva.
  const a = tipo === "alta" && datos.cliente_id ? datos.alcance ?? null : null;
  // Todo el laboratorio, aprueba todo y puede solicitar = lo de siempre: no hace falta guardarlo aparte.
  const esTotal = !!a && !a.unidades && !a.productos && a.nivel === "aprobador_total" && a.puede_solicitar;
  if (a && !esTotal) {
    const f = await (supabase as any).rpc("fijar_alcance_enlace", {
      p_email: email,
      p_unidades: a.unidades ?? [],
      p_productos: a.productos ?? [],
      p_nivel: a.nivel,
      p_puede_solicitar: a.puede_solicitar,
    });
    if (f.error) {
      // Sin alcance el enlace daría acceso a todo el laboratorio: mejor cancelarlo.
      await (supabase.from("invitaciones") as any).update({ estado: "cancelada" }).eq("email", email).eq("estado", "pendiente").eq("tipo", "alta");
      return { error: /fijar_alcance_enlace/.test(f.error.message) ? "Falta activar los accesos por sector en la base (SQL 22). El enlace no se creó." : f.error.message };
    }
  }
  const despues = { email, tipo, rol: datos.rol ?? null, cliente_id: datos.cliente_id ?? null, tipo_contacto: datos.tipo_contacto ?? null, ...(a ? columnasAlcance(a) : {}) };
  const e = await registrar({ accion: tipo === "alta" ? "invitar" : "enlace_contrasena", objeto: email, cliente_id: datos.cliente_id ?? null, despues, motivo: datos.motivo ?? null });
  listo();
  return { error: e, url: urlEnlace(String(data)) };
}
