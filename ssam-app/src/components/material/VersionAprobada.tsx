// Control 2 (retrabajos, dic 2026): lo que sale es exactamente lo que aprobó el cliente.
// Después de la aprobación gráfica del cliente compara la versión vigente con la aprobada.
// Si cambió, avisa: la base (SQL 23) no deja avanzar hasta regresarla al cliente o
// justificarla como cambio menor (queda en vistos_buenos con su motivo).
import { useEffect, useState } from "react";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { registrarVistoBueno, versionesDelMaterial, type VersionInfo } from "@/lib/versionExacta";
import { DialogoMotivo } from "@/components/poderes/Dialogo";
import type { Material } from "@/lib/api-types";

const DESPUES_DEL_CLIENTE = ["sometimiento_final", "crc", "aprobado", "produccion"];

export function VersionAprobada({ material, recarga }: { material: Material; recarga?: string }) {
  const [estado, setEstado] = useState<{ vigente: VersionInfo | null; aprobada: VersionInfo | null } | null>(null);
  const [justificando, setJustificando] = useState(false);
  const [n, setN] = useState(0);
  const aplica = DESPUES_DEL_CLIENTE.includes(material.status);

  useEffect(() => {
    if (!aplica) return;
    let vivo = true;
    (async () => {
      const [versiones, a, vb] = await Promise.all([
        versionesDelMaterial(material.id),
        (supabase.from("approvals") as any).select("version_id, decision, stage, created_at").eq("material_id", material.id),
        (supabase.from("vistos_buenos") as any).select("version_id, tipo, at").eq("material_id", material.id),
      ]);
      if (!vivo) return;
      const marcas = [
        ...((a.data ?? []) as any[])
          .filter((x) => x.stage === "aprobacion_cliente_grafico" && ["approved", "aprobado"].includes(x.decision) && x.version_id)
          .map((x) => ({ v: x.version_id, at: x.created_at })),
        ...((vb.error ? [] : vb.data ?? []) as any[]).filter((x) => x.tipo === "cambio_menor" && x.version_id).map((x) => ({ v: x.version_id, at: x.at })),
      ].sort((x, y) => y.at.localeCompare(x.at));
      const vigente = versiones.find((v) => v.final) ?? null;
      setEstado({ vigente, aprobada: versiones.find((v) => v.id === marcas[0]?.v) ?? null });
    })();
    return () => {
      vivo = false;
    };
  }, [aplica, material.id, n, recarga]);

  if (!aplica || !estado?.aprobada || !estado.vigente) return null;
  const igual = estado.vigente.id === estado.aprobada.id;
  const v = (x: VersionInfo) => `${x.nombre} · v${x.numero}`;

  if (igual)
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-[#2E9E5B]/30 bg-[#F2FBF6] px-4 py-3 text-sm text-[#1E7D47]">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span>Sale la versión que aprobó el cliente: <span className="font-semibold">{v(estado.vigente)}</span>{estado.vigente.sha256 ? <span className="ml-1 font-mono text-xs opacity-70">#{estado.vigente.sha256.slice(0, 8)}</span> : null}</span>
      </div>
    );

  return (
    <div className="rounded-2xl border border-[#C8102E]/30 bg-[#FFF5F6] p-4 text-sm text-[#7A0A1C]">
      <p className="flex items-center gap-2 font-semibold"><ShieldAlert className="h-4 w-4" /> La versión cambió después de la aprobación del cliente</p>
      <p className="mt-1">El cliente aprobó <span className="font-semibold">{v(estado.aprobada)}</span> y la vigente es <span className="font-semibold">{v(estado.vigente)}</span>. No puede avanzar así: regrésela a revisión del cliente o, si el cambio no toca el contenido, justifíquelo como cambio menor.</p>
      <button type="button" onClick={() => setJustificando(true)} className="mt-3 rounded-lg bg-[#0E1E2A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1B2D3C]">Justificar cambio menor</button>
      {justificando && (
        <DialogoMotivo
          titulo="Justificar cambio menor"
          detalle={`La ${v(estado.vigente)} queda como la versión que sale, ligada a tu nombre y al motivo.`}
          boton="Justificar"
          onCerrar={() => setJustificando(false)}
          onConfirmar={async (motivo) => {
            const r = await registrarVistoBueno(material.id, material.status, motivo, "cambio_menor");
            if (r.error) return /vistos_buenos/.test(r.error) ? "Falta activar las versiones aprobadas en la base (SQL 23)." : r.error;
            setN((x) => x + 1);
            return null;
          }}
        />
      )}
    </div>
  );
}
