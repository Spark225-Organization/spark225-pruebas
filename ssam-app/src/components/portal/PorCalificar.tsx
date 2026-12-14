// «¿Cómo quedó?» en el inicio del cliente (Bloque 4): lo que ya aprobó o recibió
// y aún no califica. Un toque en las estrellas abre la calificación.
import { useConfigActiva } from "@/lib/config";
import { useEffect, useState } from "react";
import type { Material } from "@/lib/api-types";
import { useAuth } from "@/lib/auth";
import { usePulso } from "@/lib/pulso";
import { momento } from "@/lib/portalModelo";
import { misCalificaciones, type Calificacion } from "@/lib/cliente";
import { Calificar, Estrellas } from "@/components/portal/Calificar";
import { tx } from "@/lib/configBase";

// Solo se evalúa lo entregado (retro de Dirección, 8 dic 2026): un material aprobado
// aún no se entrega y no debe aparecer en «Evalúe el material entregado».
export const calificable = (m: Material) => momento(m) === "entregado";

export function PorCalificar({ materiales }: { materiales: Material[] }) {
  useConfigActiva();
  const { user } = useAuth();
  const pulso = usePulso();
  const [mias, setMias] = useState<Calificacion[] | null>(null);
  const [abierto, setAbierto] = useState<Material | null>(null);
  useEffect(() => { if (user) misCalificaciones(user.id).then(setMias); }, [user, pulso]);
  if (!mias) return null;
  const hechas = new Set(mias.map((c) => c.material_id));
  const faltan = materiales.filter((m) => calificable(m) && !hechas.has(m.id)).slice(0, 3);
  if (!faltan.length) return null;
  return (
    <section aria-label="Evalúe los materiales recibidos" className="rounded-2xl border border-[#F5C245]/50 bg-[#FFFCF3] px-5 py-4">
      <h2 className="text-sm font-bold text-[#0E1E2A]">{tx("portal.calificar")}</h2>
      <ul className="mt-2 space-y-1.5">
        {faltan.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-3">
            <span className="min-w-0 flex-1 truncate text-sm text-[#0E1E2A]">{m.folio != null ? `#${m.folio} · ` : ""}{m.name}</span>
            <button type="button" onClick={() => setAbierto(m)} aria-label={`Calificar ${m.name}`} className="rounded-lg px-1 hover:bg-[#F5C245]/15">
              <Estrellas valor={0} etiqueta="Sin calificar" />
            </button>
          </li>
        ))}
      </ul>
      {abierto && <Calificar material={abierto} onCerrar={() => setAbierto(null)} />}
    </section>
  );
}
