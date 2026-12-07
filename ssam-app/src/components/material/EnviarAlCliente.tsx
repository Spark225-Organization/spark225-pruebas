// Enviar al cliente (Paco): manda el material a revisión del cliente en un
// solo paso, sin recorrer las etapas internas una por una. Antes:
//  1) revisa que haya una versión nueva si el cliente lo había rechazado,
//  2) pide un mensaje para el cliente (qué cambió; si hubo rechazo, trae la
//     lista de correcciones para marcarlas como atendidas),
//  3) pasa por el checklist obligatorio de envío.
// El mensaje queda en la conversación que ve el cliente.
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Send, X, AlertTriangle, Upload, Loader2 } from "lucide-react";
import { mutateChangeStatus, mutateCreateComment, invalidateOperacion } from "@/data/operacion";
import { approvalsApi } from "@/lib/approvalsApi";
import { StorageService, type StoredFile } from "@/lib/storage";
import { useAuth } from "@/lib/auth";
import { ChecklistEnvio } from "@/components/material/ChecklistEnvio";
import { SubirVersion } from "@/components/material/SubirVersion";
import { PuntosCorreccion, usePuntos } from "@/components/material/PuntosCorreccion";
import { cerrarEnVersion } from "@/lib/correcciones";
import { plazos, plazoDefault, sumarDiasHabiles } from "@/lib/plazos";
import { tx } from "@/lib/configBase";
import { supabase } from "@/lib/supabase";
import { formatDate } from "@/lib/statusModel";
import type { Material } from "@/lib/api-types";
import { cn } from "@/lib/utils";
import { abrirAviso } from "@/lib/avisos";

const A_MEDICO = ["ideacion", "desarrollo_medico", "revision_direccion"];
const A_GRAFICO = ["desarrollo_grafico", "revision_direccion_grafico", "validacion_medica_final"];

/** A qué revisión del cliente va el material desde su etapa actual (o null). */
export function destinoCliente(status: string): string | null {
  if (A_MEDICO.includes(status)) return "aprobacion_cliente_medico";
  if (A_GRAFICO.includes(status)) return "aprobacion_cliente_grafico";
  return null;
}

const esEvidencia = (f: StoredFile) => f.stage === "cambios_cliente" || /^Cambio_cliente_|^Marcas_|^Nota_de_voz_|^Correcciones_/.test(f.name);

export function EnviarAlCliente({ material, onDone, compacto = false }: { material: Material; onDone: () => void; compacto?: boolean }) {
  const destino = destinoCliente(material.status);
  const [abierto, setAbierto] = useState(false);
  if (!destino) return null;
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setAbierto(true);
        }}
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E9E5B]/40",
          compacto ? "rounded-lg bg-[#2E9E5B] px-2 py-1 text-xs hover:bg-[#238048]" : "bg-[#2E9E5B] px-4 py-2 text-sm shadow-sm hover:bg-[#238048]",
        )}
      >
        <Send className={compacto ? "h-3.5 w-3.5" : "h-4 w-4"} /> Enviar al cliente
      </button>
      {abierto && <Dialogo material={material} destino={destino} onCerrar={() => setAbierto(false)} onDone={onDone} />}
    </>
  );
}

/** El diálogo de envío, para abrirlo directo (por ejemplo, después de subir una versión). */
export function DialogoEnviar({ material, onCerrar, onDone }: { material: Material; onCerrar: () => void; onDone: () => void }) {
  const destino = destinoCliente(material.status);
  if (!destino) return null;
  return <Dialogo material={material} destino={destino} onCerrar={onCerrar} onDone={onDone} />;
}

function Dialogo({ material, destino, onCerrar, onDone }: { material: Material; destino: string; onCerrar: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const [archivos, setArchivos] = useState<StoredFile[] | null>(null);
  const [rechazo, setRechazo] = useState<{ created_at: string; comentario: string | null } | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [editado, setEditado] = useState(false);
  const [plazo, setPlazo] = useState<number>(plazoDefault);
  const limite = sumarDiasHabiles(new Date(), plazo);
  const { puntos: todos, setPuntos } = usePuntos(material.id);
  const [paso, setPaso] = useState<"mensaje" | "checklist">("mensaje");
  const [subir, setSubir] = useState(false);
  const [recarga, setRecarga] = useState(0);
  const nombreRevision = destino === "aprobacion_cliente_medico" ? "revisión de contenido médico" : "revisión de diseño";

  useEffect(() => {
    let vivo = true;
    (async () => {
      const [fs, a] = await Promise.all([StorageService.list(material.id), approvalsApi.list(material.id)]);
      if (!vivo) return;
      setArchivos(fs.filter((f) => !esEvidencia(f) && f.category !== "link"));
      const ult = (a.data ?? [])[0];
      const r = ult && ult.decision === "cambios" ? { created_at: ult.created_at, comentario: ult.comentario } : null;
      setRechazo(r);
    })();
    return () => {
      vivo = false;
    };
  }, [material.id, recarga]);

  // Correcciones que cuentan: las del último rechazo (si lo hubo) y cualquiera abierta.
  const puntos = todos === null ? null : rechazo ? todos : todos.filter((p) => p.estado === "abierto");
  const abiertos = (puntos ?? []).filter((p) => p.estado === "abierto");

  // Mensaje propuesto: las correcciones atendidas, una por renglón. Se
  // actualiza mientras Paco marca puntos, hasta que él edite el texto.
  useEffect(() => {
    if (editado || archivos === null) return;
    const hechos = (puntos ?? []).filter((p) => p.estado === "resuelto");
    setMensaje(
      hechos.length
        ? `Atendimos sus correcciones:\n${hechos.map((p, i) => `${i + 1}. ${p.texto} ✔`).join("\n")}`
        : rechazo
          ? tx("envio.correcciones", { material: material.name, cliente: material.client_name ?? "" })
          : tx("envio.primero", { material: material.name, cliente: material.client_name ?? "" }),
    );
  }, [puntos, rechazo, archivos, editado]);

  // ¿Hay alguna versión subida después del rechazo?
  const vigente = useMemo(() => [...(archivos ?? [])].sort((a, b) => (b.uploadedAt || "").localeCompare(a.uploadedAt || ""))[0] ?? null, [archivos]);
  const sinVersionNueva = !!rechazo && (!vigente || (vigente.uploadedAt || "") < rechazo.created_at);
  const sinArchivo = archivos !== null && !vigente;

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && paso === "mensaje" && !subir && onCerrar();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCerrar, paso, subir]);

  if (paso === "checklist") {
    return (
      <ChecklistEnvio
        material={material}
        destino={destino}
        destinoNombre="cliente"
        incluir={destino === "aprobacion_cliente_grafico" && material.status === "desarrollo_grafico" ? ["entrega_diseno"] : []}
        onCerrar={onCerrar}
        onEnviar={async () => {
          // 0) Sin correcciones abiertas (el botón ya lo impide; se revisa otra vez).
          if (abiertos.length) return { error: `Faltan ${abiertos.length} correcciones por marcar como hechas.` };
          // 1) Lo último que subió Paco queda visible para el cliente (si no, la
          //    base lo guarda como interno y el cliente seguiría viendo la anterior).
          const pub = await StorageService.publicar(material.id);
          if (pub.error) return { error: pub.error };
          // 2) El material pasa a la revisión del cliente.
          const r = await mutateChangeStatus(material.id, destino);
          if (r.error) return { error: r.error };
          // 3) Plazo de revisión (columna del SQL 08; si aún no existe, el portal lo calcula).
          await (supabase as any).from("materials").update({ fecha_limite_revision: limite }).eq("id", material.id);
          void invalidateOperacion();
          // Las correcciones hechas quedan ligadas a la versión que se envía.
          await cerrarEnVersion((puntos ?? []).filter((p) => p.estado === "resuelto" && !p.resuelto_en_version_id).map((p) => p.id), vigente?.id ?? null);
          if (user && mensaje.trim()) {
            const v = vigente ? `\n\nArchivo: ${vigente.name} · versión ${vigente.version}` : "";
            const p = `\n\n${tx("envio.plazo", { plazo: formatDate(limite) })}`;
            await mutateCreateComment({ material_id: material.id, author_id: user.id, author_name: user.name, body: mensaje.trim() + p + v, interno: false });
          }
          onDone();
          // Aviso al cliente por WhatsApp o correo, ya redactado (con el plazo nuevo).
          abrirAviso({ tipo: "revision", material: { ...material, status: destino, fecha_limite_revision: limite } as Material });
          return { error: null };
        }}
      />
    );
  }

  return createPortal(
    <>
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0E1E2A]/45 sm:items-center sm:p-6" onClick={onCerrar}>
      <div role="dialog" aria-label="Enviar al cliente" onClick={(e) => e.stopPropagation()} className="ssam-ficha flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border bg-card text-foreground shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h3 className="text-lg font-bold">Enviar al cliente</h3>
            <p className="truncate text-xs text-muted-foreground">Pasa a {nombreRevision} · {material.client_name ?? "cliente"}</p>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {archivos === null ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#E37439]" />
          ) : (
            <div className={cn("rounded-xl border px-3 py-2.5 text-sm", sinVersionNueva || sinArchivo ? "border-[#D99A12]/40 bg-[#F5C245]/10" : "border-border bg-muted/40")}>
              {sinArchivo ? (
                <p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C08A0E]" /> El material no tiene ninguna pieza cargada. Súbela antes de enviarlo.</p>
              ) : sinVersionNueva ? (
                <p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C08A0E]" /> El cliente lo rechazó el {formatDate(rechazo!.created_at)} y no has subido una versión nueva desde entonces.</p>
              ) : (
                <p>El cliente verá <b>{vigente!.name}</b> · versión {vigente!.version}.</p>
              )}
              {(sinArchivo || sinVersionNueva) && (
                <button type="button" onClick={() => setSubir(true)} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#E37439] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#C45B24]">
                  <Upload className="h-3.5 w-3.5" /> Subir versión
                </button>
              )}
            </div>
          )}

          {puntos && puntos.length > 0 && (
            <div className={cn("rounded-xl border p-3", abiertos.length ? "border-[#D64545]/30 bg-[#D64545]/[0.05]" : "border-[#2E9E5B]/30 bg-[#2E9E5B]/[0.05]")}>
              {abiertos.length > 0 && (
                <p className="mb-2 flex items-start gap-2 text-sm font-semibold text-[#B23A3A] dark:text-[#F08A8A]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  {abiertos.length === 1 ? "Falta 1 corrección por marcar como hecha." : `Faltan ${abiertos.length} correcciones por marcar como hechas.`}
                </p>
              )}
              <PuntosCorreccion puntos={puntos} setPuntos={setPuntos} compacto />
            </div>
          )}

          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">¿Para cuándo necesitas su respuesta?</p>
            <div className="flex flex-wrap gap-1.5">
              {plazos().map((n) => (
                <button key={n} type="button" onClick={() => setPlazo(n)} aria-pressed={plazo === n} className={cn("rounded-xl border px-3 py-1.5 text-xs font-semibold", plazo === n ? "border-[#E37439] bg-[#E37439]/10 text-[#C45B24] dark:text-[#F0A070]" : "border-border text-muted-foreground hover:border-[#E37439]/50")}>
                  {n} {n === 1 ? "día hábil" : "días hábiles"}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">El cliente verá «Revisar antes del {formatDate(limite)}» y el portal se lo recordará.</p>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">Mensaje para el cliente</span>
            <textarea value={mensaje} onChange={(e) => { setEditado(true); setMensaje(e.target.value); }} rows={6} className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
            <span className="mt-1 block text-[11px] text-muted-foreground">Lo verá en la conversación del material junto con la versión que le envías.</span>
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border px-6 py-4">
          <p className="text-[11px] text-muted-foreground">{abiertos.length ? "Marca todas las correcciones para continuar." : "Sigue el checklist obligatorio."}</p>
          <div className="flex gap-2">
            <button type="button" onClick={onCerrar} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted">Cancelar</button>
            <button type="button" onClick={() => setPaso("checklist")} disabled={archivos === null || sinArchivo || puntos === null || abiertos.length > 0} className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E9E5B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#238048] disabled:opacity-40">
              <Send className="h-4 w-4" /> Continuar al checklist
            </button>
          </div>
        </div>
      </div>
    </div>
    {subir && <SubirVersion material={material} preguntarEnvio={false} onCerrar={() => setSubir(false)} onListo={() => setRecarga((n) => n + 1)} />}
    </>,
    document.body,
  );
}
