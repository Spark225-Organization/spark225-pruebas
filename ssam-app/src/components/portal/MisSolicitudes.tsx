// Lo que el cliente pidió y en qué va (Bloque 4). Si Spark225 le preguntó algo,
// aparece primero con un campo para responder.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { MessageCircleQuestion, ArrowRight, Loader2 } from "lucide-react";
import { usePulso } from "@/lib/pulso";
import { misSolicitudes, responderInformacion, type MiSolicitud } from "@/lib/cliente";
import { cn } from "@/lib/utils";

const ESTADO: Record<MiSolicitud["estado"], { t: string; c: string }> = {
  nueva: { t: "En revisión de Spark225", c: "bg-[#4E5964]/10 text-[#4E5964]" },
  necesita_info: { t: "Spark225 requiere información", c: "bg-[#F5C245]/25 text-[#8A6200]" },
  aceptada: { t: "Aceptada", c: "bg-[#2E9E5B]/12 text-[#1E7D47]" },
  rechazada: { t: "No procede", c: "bg-[#9AA3AD]/15 text-[#4E5964]" },
};
const DIA = 86400000;

export function MisSolicitudes({ abrir }: { abrir: (materialId: string) => void }) {
  const pulso = usePulso();
  const [lista, setLista] = useState<MiSolicitud[] | null>(null);
  const [respuesta, setRespuesta] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState<string | null>(null);
  useEffect(() => { misSolicitudes().then(setLista); }, [pulso]);
  if (!lista) return null;
  // Se ven las abiertas y las resueltas de los últimos 30 días.
  const visibles = lista.filter((s) => s.estado === "nueva" || s.estado === "necesita_info" || Date.now() - new Date(s.at ?? s.created_at ?? 0).getTime() < 30 * DIA);
  if (!visibles.length) return null;
  const orden = [...visibles].sort((a, b) => Number(b.estado === "necesita_info") - Number(a.estado === "necesita_info"));

  const responder = async (s: MiSolicitud) => {
    const t = respuesta[s.id]?.trim();
    if (!t) return;
    setEnviando(s.id);
    const e = await responderInformacion(s, t);
    setEnviando(null);
    if (e) return toast.error(e);
    toast.success("Respuesta enviada a Spark225.");
  };

  return (
    <section aria-label="Solicitudes en cola" className="rounded-2xl border border-[#E3E6EA] bg-white">
      {/* Retro de Dirección (8 dic 2026): una solicitud no es un material. Hasta que
          Spark225 la acepta no entra a desarrollo ni aparece en Materiales. */}
      <div className="px-5 pb-1 pt-4">
        <h2 className="text-sm font-bold text-[#0E1E2A]">Solicitudes en cola</h2>
        <p className="text-xs text-[#7A8590]">Lo que usted pidió y aún no entra a desarrollo. Cuando Spark225 lo acepte, aparecerá en sus materiales.</p>
      </div>
      <ul className="divide-y divide-[#EEF0F2]">
        {orden.map((s) => {
          const e = ESTADO[s.estado];
          const pregunta = s.estado === "necesita_info";
          return (
            <li key={s.id} className={cn("px-5 py-3", pregunta && "bg-[#FFFAEE]")}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#0E1E2A]">{s.titulo}</span>
                  <span className="block text-xs text-[#7A8590]">{s.tipo_pieza}{s.fecha_deseada ? ` · para el ${new Date(`${s.fecha_deseada}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}` : ""}</span>
                </span>
                {!s.material_id && s.estado !== "rechazada" && (
                  <span className="shrink-0 rounded-full border border-dashed border-[#9AA4B2] px-2.5 py-1 text-[11px] font-semibold text-[#4E5964]">Solicitud · aún no en desarrollo</span>
                )}
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold", e.c)}>{s.material_id ? "Ya en desarrollo" : e.t}</span>
                {s.material_id && (
                  <button type="button" onClick={() => abrir(s.material_id!)} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#E37439] hover:underline">Ver material <ArrowRight className="h-3.5 w-3.5" /></button>
                )}
              </div>
              {s.respuesta && s.estado !== "aceptada" && (
                <p className="mt-2 flex gap-2 text-sm text-[#0E1E2A]">
                  <MessageCircleQuestion className="mt-0.5 h-4 w-4 shrink-0 text-[#B5840A]" /> <span>{s.respuesta}</span>
                </p>
              )}
              {pregunta && (
                <div className="mt-2 flex gap-2">
                  <input value={respuesta[s.id] ?? ""} onChange={(ev) => setRespuesta((r) => ({ ...r, [s.id]: ev.target.value }))} placeholder="Su respuesta" aria-label={`Responder sobre ${s.titulo}`} className="h-10 min-w-0 flex-1 rounded-xl border border-[#E3E6EA] bg-white px-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
                  <button type="button" onClick={() => responder(s)} disabled={!respuesta[s.id]?.trim() || enviando === s.id} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#0E1E2A] px-4 text-sm font-semibold text-white disabled:opacity-40">
                    {enviando === s.id && <Loader2 className="h-4 w-4 animate-spin" />} Responder
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
