// Recordatorio en el portal del cliente: si algo vence hoy o ya venció, se le
// avisa arriba (y una vez por día con un aviso emergente al entrar).
import { useConfigActiva } from "@/lib/config";
import { useEffect } from "react";
import { toast } from "sonner";
import { AlarmClock, ArrowRight } from "lucide-react";
import type { Material } from "@/lib/api-types";
import { estadoPlazo } from "@/lib/plazos";
import { reglas } from "@/lib/configBase";
import { cn } from "@/lib/utils";

const CLAVE = "ssam-recordatorio-dia";

export function RecordatorioPlazos({ materiales, abrir }: { materiales: Material[]; abrir: (id: string) => void }) {
  useConfigActiva();
  const urgentes = materiales
    .map((m) => ({ m, e: estadoPlazo(m) }))
    // Avisa desde «recordarAntes» días antes del plazo (regla editable, Bloque 7).
    .filter((x) => x.e && x.e.dias <= reglas().recordarAntes)
    .sort((a, b) => a.e!.dias - b.e!.dias);
  const vencidos = urgentes.filter((x) => x.e!.dias < 0).length;

  // Aviso emergente una vez al día.
  useEffect(() => {
    if (!urgentes.length) return;
    const hoy = new Date().toDateString();
    try {
      if (localStorage.getItem(CLAVE) === hoy) return;
      localStorage.setItem(CLAVE, hoy);
    } catch {
      /* nada */
    }
    toast(vencidos ? `Tienes ${vencidos} ${vencidos === 1 ? "revisión vencida" : "revisiones vencidas"}.` : "Tienes revisiones por vencer.", { icon: "⏰" });
  }, [urgentes.length, vencidos]);

  if (!urgentes.length) return null;
  return (
    <section aria-label="Revisiones por vencer" className={cn("rounded-2xl border p-4", vencidos ? "border-[#D64545]/35 bg-[#FFF1F1]" : "border-[#D99A12]/40 bg-[#FFFAEE]")}>
      <p className={cn("flex items-center gap-2 text-sm font-bold", vencidos ? "text-[#B23A3A]" : "text-[#8A6200]")}>
        <AlarmClock className="h-4 w-4" />
        {vencidos
          ? `${vencidos === 1 ? "Una revisión venció" : `${vencidos} revisiones vencieron`}: Spark225 está esperando tu respuesta para seguir.`
          : urgentes.every((x) => x.e!.dias === 0)
            ? `${urgentes.length === 1 ? "Una revisión vence hoy" : `${urgentes.length} revisiones vencen hoy`}.`
            : `${urgentes.length === 1 ? "Una revisión está por vencer" : `${urgentes.length} revisiones están por vencer`}.`}
      </p>
      <ul className="mt-2 space-y-1">
        {urgentes.map(({ m, e }) => (
          <li key={m.id}>
            <button type="button" onClick={() => abrir(m.id)} className="flex w-full items-center gap-3 rounded-xl bg-white/80 px-3 py-2 text-left hover:bg-white">
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#0E1E2A]">{m.folio != null ? `#${m.folio} · ` : ""}{m.name}</span>
              <span className={cn("shrink-0 text-xs font-semibold", e!.dias < 0 ? "text-[#B23A3A]" : "text-[#8A6200]")}>{e!.corto}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4E5964]" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
