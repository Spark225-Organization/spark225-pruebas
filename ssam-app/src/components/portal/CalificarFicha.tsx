// Calificación dentro de la ficha del material (Bloque 4): muestra la del
// cliente (editable) o le invita a calificar. Se abre sola justo después de
// aprobar el diseño.
import { useConfigActiva } from "@/lib/config";
import { useEffect, useState } from "react";
import type { Material } from "@/lib/api-types";
import { useAuth } from "@/lib/auth";
import { usePulso } from "@/lib/pulso";
import { misCalificaciones, type Calificacion } from "@/lib/cliente";
import { Calificar, Estrellas } from "@/components/portal/Calificar";
import { calificable } from "@/components/portal/PorCalificar";
import { tx } from "@/lib/configBase";

const CLAVE = "ssam-calificar-despues";
/** Marca el material para ofrecer la calificación en cuanto la ficha se actualice. */
export function pedirCalificacion(materialId: string) {
  try { sessionStorage.setItem(CLAVE, materialId); } catch { /* nada */ }
}

export function CalificarFicha({ material }: { material: Material }) {
  useConfigActiva();
  const { user } = useAuth();
  const pulso = usePulso();
  const [mia, setMia] = useState<Calificacion | null | undefined>(undefined);
  const [abierto, setAbierto] = useState(false);
  const puede = calificable(material);

  useEffect(() => {
    if (!user) return;
    misCalificaciones(user.id).then((cs) => setMia(cs.find((c) => c.material_id === material.id) ?? null));
  }, [user, material.id, pulso]);
  useEffect(() => {
    try {
      if (puede && sessionStorage.getItem(CLAVE) === material.id) {
        sessionStorage.removeItem(CLAVE);
        setAbierto(true);
      }
    } catch { /* nada */ }
  }, [puede, material.id]);

  if (!puede || mia === undefined) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E3E6EA] bg-white px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#0E1E2A]">{mia ? "Tu calificación" : tx("portal.calificar")}</p>
        {mia?.comentario && <p className="truncate text-xs text-[#7A8590]">{mia.comentario}</p>}
      </div>
      <button type="button" onClick={() => setAbierto(true)} aria-label={mia ? "Cambiar mi calificación" : "Calificar este material"} className="shrink-0 rounded-lg px-1 py-1 hover:bg-[#F5C245]/15">
        <Estrellas valor={mia?.general ?? 0} etiqueta="Tu calificación" />
      </button>
      {abierto && <Calificar material={material} previa={mia} onCerrar={() => setAbierto(false)} />}
    </div>
  );
}
