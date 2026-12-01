// «Ver como» (Bloque 2): quien tiene poder de administrador ve el SSAM como otra
// persona (interna o contacto de cliente), en solo lectura, con motivo, franja
// visible y salida limpia. Entrada y salida quedan en la bitácora.
//
// En la demo, la base ficticia aplica las reglas de esa persona (solo ve lo
// suyo) y bloquea cualquier guardado. En la base real todavía no está activo:
// la sesión sigue siendo la del administrador; se habilita con su prueba en el
// Bloque 10.
import { Eye, X } from "lucide-react";
import { DEMO, verComoActivo, ponerVerComo } from "@/lib/demo/demoState";
import { registrar } from "@/lib/poderes";
import type { Perfil } from "@/lib/personas";

export const verComoDisponible = DEMO;

const base = () => import.meta.env.BASE_URL || "/";

export async function iniciarVerComo(actor: { id: string; name: string }, p: Perfil, esCliente: boolean, motivo: string) {
  const e = await registrar(actor, { accion: "ver_como", objeto: p.nombre ?? p.email, objeto_id: p.id, cliente_id: p.cliente_id, motivo });
  if (e) return e;
  ponerVerComo({ perfil: p.id, nombre: p.nombre ?? p.email ?? "", motivo, desde: new Date().toISOString(), actor: actor.id, actorNombre: actor.name, esCliente });
  window.location.assign(base() + (esCliente ? "portal" : ""));
  return null;
}

export async function salirVerComo() {
  const v = verComoActivo();
  ponerVerComo(null);
  if (v) await registrar({ id: v.actor, name: v.actorNombre }, { accion: "salir_ver_como", objeto: v.nombre, objeto_id: v.perfil });
  window.location.assign(base() + "admin");
}

/** Franja que se ve en todo momento mientras se mira como otra persona. */
export function FranjaVerComo() {
  const v = verComoActivo();
  if (!v) return null;
  return (
    <div role="status" className="relative z-[45] flex min-h-10 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 bg-[#4E5964] px-4 py-1.5 text-[13px] text-white md:px-6">
      <Eye className="h-4 w-4 shrink-0 text-[#F5C245]" />
      <span className="min-w-0">
        Viendo como <b>{v.nombre}</b> · solo lectura
        <span className="hidden text-white/65 sm:inline"> · {v.motivo}</span>
      </span>
      <span className="flex-1" />
      <button type="button" onClick={() => salirVerComo()} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F5C245] px-3 py-1 text-xs font-bold text-[#0E1E2A] hover:bg-[#F7CF6A]">
        <X className="h-3.5 w-3.5" /> Salir
      </button>
    </div>
  );
}
