// «Esperando al cliente» (inicio de Paco): lo que está en revisión del cliente,
// ordenado por plazo, con un botón para mandarle un recordatorio. El
// recordatorio llega como mensaje de Spark225 en su portal.
import { useConfigActiva } from "@/lib/config";
import { abrirAviso, tipoRecordatorio } from "@/lib/avisos";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { BellRing, Hourglass, Loader2, X } from "lucide-react";
import type { Material } from "@/lib/api-types";
import { mutateCreateComment } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import { avisarCambio } from "@/lib/pulso";
import { estadoPlazo, textoRecordatorio, TONO_PLAZO } from "@/lib/plazos";
import { reglas } from "@/lib/configBase";
import { formatDate } from "@/lib/statusModel";
import { cn } from "@/lib/utils";

export type UltimoRecordatorio = Record<string, { fecha: string; veces: number }>;

export function EsperandoCliente({ materiales, recordatorios, abrir, mostrarCliente }: { materiales: Material[]; recordatorios: UltimoRecordatorio; abrir: (id: string) => void; mostrarCliente: boolean }) {
  useConfigActiva();
  const [recordar, setRecordar] = useState<Material | null>(null);
  const lista = materiales
    .map((m) => ({ m, e: estadoPlazo(m) }))
    .filter((x) => x.e)
    .sort((a, b) => a.e!.dias - b.e!.dias);
  if (!lista.length) return null;
  const vencidos = lista.filter((x) => x.e!.dias < 0).length;

  return (
    <section aria-label="Esperando al cliente" className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
          <Hourglass className="h-4 w-4 text-[#7A6FB0]" /> Esperando al cliente <span className="tabular-nums text-muted-foreground">· {lista.length}</span>
        </p>
        {vencidos > 0 && <span className="rounded-full bg-[#D64545]/12 px-2.5 py-1 text-[11px] font-semibold text-[#B23A3A] dark:text-[#F08A8A]">{vencidos} con plazo vencido</span>}
      </div>
      <ul className="divide-y divide-border">
        {lista.map(({ m, e }) => {
          const r = recordatorios[m.id];
          // Ya vencido: se resalta «Recordar» si no se ha recordado en «recordarCadaDias» días (regla editable).
          const toca = e!.dias <= 0 && (!r || Date.now() - new Date(r.fecha).getTime() >= reglas().recordarCadaDias * 86400000);
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <button type="button" onClick={() => abrir(m.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold text-foreground hover:text-[#E37439]">{m.folio != null ? `#${m.folio} · ` : ""}{m.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {mostrarCliente && m.client_name ? `${m.client_name} · ` : ""}
                  {m.status === "aprobacion_cliente_medico" ? "Contenido médico" : "Diseño"}
                  {r ? ` · ${r.veces === 1 ? "1 recordatorio" : `${r.veces} recordatorios`}, el último el ${formatDate(r.fecha)}` : " · sin recordatorios"}
                </span>
              </button>
              <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold", TONO_PLAZO[e!.tono])}>{e!.corto}</span>
              <button type="button" onClick={() => setRecordar(m)} className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold", toca ? "bg-[#E37439] text-white hover:bg-[#C45B24]" : "border border-border text-foreground hover:border-[#E37439] hover:text-[#E37439]")}>
                <BellRing className="h-3.5 w-3.5" /> Recordar
              </button>
            </li>
          );
        })}
      </ul>
      {recordar && <DialogoRecordar material={recordar} onCerrar={() => setRecordar(null)} />}
    </section>
  );
}

function DialogoRecordar({ material, onCerrar }: { material: Material; onCerrar: () => void }) {
  const { user } = useAuth();
  const [texto, setTexto] = useState(() => textoRecordatorio(material, estadoPlazo(material)));
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCerrar]);

  const enviar = async () => {
    if (!user || !texto.trim()) return;
    setEnviando(true);
    // Siempre empieza con «Recordatorio:» para contarlo y mostrarlo como tal.
    const cuerpo = /^Recordatorio:/.test(texto.trim()) ? texto.trim() : `Recordatorio: ${texto.trim()}`;
    const r = await mutateCreateComment({ material_id: material.id, author_id: user.id, author_name: user.name, body: cuerpo, interno: false });
    setEnviando(false);
    if (r.error) return toast.error(r.error);
    toast.success(`Recordatorio enviado a ${material.client_name ?? "el cliente"}.`);
    avisarCambio();
    onCerrar();
    // Además del mensaje en el portal, el aviso por WhatsApp o correo (amable o firme según el plazo).
    abrirAviso({ tipo: tipoRecordatorio(material), material });
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0E1E2A]/45 sm:items-center sm:p-6" onClick={onCerrar}>
      <div role="dialog" aria-label="Enviar recordatorio" onClick={(e) => e.stopPropagation()} className="ssam-ficha w-full max-w-md rounded-t-3xl border border-border bg-card text-foreground shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h3 className="text-lg font-bold">Enviar recordatorio</h3>
            <p className="truncate text-xs text-muted-foreground">{material.client_name ?? "Cliente"} · {material.name}</p>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <div className="px-6 py-5">
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={5} className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
          <p className="mt-1 text-[11px] text-muted-foreground">El cliente lo verá como mensaje de Spark225 en su portal y en la conversación del material.</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
          <button type="button" onClick={onCerrar} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted">Cancelar</button>
          <button type="button" onClick={enviar} disabled={enviando || !texto.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-[#E37439] px-4 py-2 text-sm font-semibold text-white hover:bg-[#C45B24] disabled:opacity-40">
            {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />} Enviar recordatorio
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
