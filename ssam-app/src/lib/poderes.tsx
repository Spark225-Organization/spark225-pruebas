// Poderes del SSAM (Bloque 1, 1 dic 2026). Misma lógica que el Portal de colaboradores:
// «administrador» y «programador» van aparte del rol de trabajo. Se activan con un
// interruptor visible; mientras están activos se ve una franja con «Salir».
// La base los hace cumplir (tiene_poder() y RLS, SQL 09): esto solo es la pantalla.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { avisarCambio } from "@/lib/pulso";
import { esVistaPrevia } from "@/lib/demo/demoState";

export type Poder = "administrador" | "programador";

export const MODOS: Record<Poder, { nombre: string; activar: string; ruta: string; franja: string }> = {
  administrador: { nombre: "Modo administrador", activar: "Pasar a administrador", ruta: "/admin", franja: "Lo que hagas queda en la bitácora." },
  programador: { nombre: "Modo programador", activar: "Modo programador", ruta: "/programador", franja: "Los cambios son borrador hasta publicar." },
};

export type Evento = {
  accion: string;
  objeto?: string | null;
  objeto_id?: string | null;
  material_id?: string | null;
  cliente_id?: string | null;
  antes?: unknown;
  despues?: unknown;
  motivo?: string | null;
};

/**
 * Registra una acción con poderes en la bitácora. La base exige que quien
 * escribe tenga poderes y sea quien hace la acción; nadie edita ni borra.
 */
export async function registrar(actor: { id: string; name: string }, e: Evento) {
  const fila = {
    actor_id: actor.id,
    actor_nombre: actor.name,
    accion: e.accion,
    objeto: e.objeto ?? null,
    objeto_id: e.objeto_id ?? null,
    material_id: e.material_id ?? null,
    cliente_id: e.cliente_id ?? null,
    antes: e.antes ?? null,
    despues: e.despues ?? null,
    motivo: e.motivo ?? null,
  };
  const { error } = await (supabase.from("auditoria") as any).insert(fila);
  if (!error) avisarCambio();
  return error ? String(error.message ?? error) : null;
}

const CLAVE = "ssam-modo";
type Ctx = {
  modo: Poder | null;
  tiene: (p: Poder) => boolean;
  conPoderes: boolean;
  activar: (p: Poder) => Promise<void>;
  salir: () => Promise<void>;
  registrar: (e: Evento) => Promise<string | null>;
};
const PoderesCtx = createContext<Ctx | null>(null);

function leerModo(): Poder | null {
  if (esVistaPrevia()) return null;
  try {
    const v = sessionStorage.getItem(CLAVE);
    return v === "administrador" || v === "programador" ? v : null;
  } catch {
    return null;
  }
}

export function PoderesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [modo, setModo] = useState<Poder | null>(leerModo);
  const tiene = useCallback((p: Poder) => !!user?.poderes?.includes(p), [user]);
  const conPoderes = !!user?.poderes?.length;

  // Si la persona ya no tiene el poder (o cambió de cuenta), el modo se apaga.
  useEffect(() => {
    if (esVistaPrevia()) return; // la vista previa no toca la sesión del editor
    if (modo && !tiene(modo)) {
      setModo(null);
      try { sessionStorage.removeItem(CLAVE); } catch { /* nada */ }
    }
  }, [modo, tiene]);

  const reg = useCallback(async (e: Evento) => (user ? registrar(user, e) : "Sin sesión"), [user]);

  const activar = useCallback(
    async (p: Poder) => {
      if (!tiene(p) || modo === p) return;
      if (modo) await reg({ accion: "salir_modo", objeto: modo });
      setModo(p);
      try { sessionStorage.setItem(CLAVE, p); } catch { /* nada */ }
      await reg({ accion: "entrar_modo", objeto: p });
    },
    [tiene, modo, reg],
  );
  const salir = useCallback(async () => {
    if (!modo) return;
    const antes = modo;
    setModo(null);
    try { sessionStorage.removeItem(CLAVE); } catch { /* nada */ }
    await reg({ accion: "salir_modo", objeto: antes });
  }, [modo, reg]);

  const valor = useMemo(() => ({ modo: modo && tiene(modo) ? modo : null, tiene, conPoderes, activar, salir, registrar: reg }), [modo, tiene, conPoderes, activar, salir, reg]);
  return <PoderesCtx.Provider value={valor}>{children}</PoderesCtx.Provider>;
}

export function usePoderes(): Ctx {
  const c = useContext(PoderesCtx);
  if (!c) throw new Error("usePoderes va dentro de PoderesProvider");
  return c;
}

/** Nombres legibles de las acciones de la bitácora. */
export const ACCIONES: Record<string, string> = {
  entrar_modo: "Entró al modo",
  salir_modo: "Salió del modo",
  exportar_bitacora: "Exportó la bitácora",
  cambiar_rol: "Cambió el rol de",
  cambiar_tipo: "Cambió qué puede hacer",
  cambiar_poderes: "Cambió los poderes de",
  suspender: "Suspendió a",
  reactivar: "Reactivó a",
  aprobar_alta: "Aprobó el alta de",
  rechazar_alta: "Rechazó el alta de",
  reasignar: "Reasignó",
  invitar: "Invitó a",
  cancelar_invitacion: "Canceló la invitación de",
  enlace_contrasena: "Creó un enlace de nueva contraseña para",
  ver_como: "Vio como",
  salir_ver_como: "Dejó de ver como",
  revision_accesos: "Revisó los accesos",
  papelera: "Mandó a la papelera",
  restaurar: "Restauró",
  borrar_para_siempre: "Borró para siempre",
  masivo_responsable: "Cambió responsable de",
  masivo_fecha: "Movió la fecha de",
  masivo_etapa: "Cambió la etapa de",
  masivo_archivar: "Archivó",
  reabrir_decision: "Reabrió la decisión de",
  aceptar_solicitud: "Aceptó la solicitud",
  pedir_info_solicitud: "Pidió información sobre",
  rechazar_solicitud: "Rechazó la solicitud",
  publicar_anuncio: "Publicó el anuncio",
  retirar_anuncio: "Retiró el anuncio",
  mantenimiento_on: "Activó el modo mantenimiento",
  mantenimiento_off: "Quitó el modo mantenimiento",
  publicar_config: "Publicó cambios del editor",
  descartar_borrador: "Descartó el borrador",
  llevar_version_al_borrador: "Llevó al borrador la versión",
  aceptar_invitacion: "Aceptó su invitación",
  exportar_expediente: "Exportó el expediente de",
  crear_tipo_pieza: "Creó el tipo de pieza",
  editar_tipo_pieza: "Editó el tipo de pieza",
  agregar_punto_checklist: "Agregó al checklist",
  editar_punto_checklist: "Editó en el checklist",
  quitar_punto_checklist: "Quitó del checklist",
};
