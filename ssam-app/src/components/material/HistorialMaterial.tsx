// Historial del material (retro del área médica, punto 4): una sola línea de tiempo con
// cada cambio y su motivo: versiones (con su nota, SQL 20), cambios de etapa,
// fechas comprometidas movidas y dudas de contenido resueltas.
import { useEffect, useMemo, useState } from "react";
import { History, FileUp, ArrowRightLeft, CalendarClock, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StorageService, esEvidenciaCliente, type StoredFile } from "@/lib/storage";
import { getCommitmentHistory } from "@/data/operacion";
import { usePulso } from "@/lib/pulso";
import { formatDate, statusLabel, type MaterialStatus } from "@/lib/statusModel";
import type { Client, Comment, CommitmentDateChange, StageDuration, TeamMember } from "@/lib/api-types";
import { cn } from "@/lib/utils";

type Evento = { id: string; at: string; tipo: "version" | "etapa" | "fecha" | "duda"; titulo: string; detalle?: string | null; quien?: string | null };

const ICONO = {
  version: FileUp,
  etapa: ArrowRightLeft,
  fecha: CalendarClock,
  duda: CheckCircle2,
} as const;
const COLOR = {
  version: "bg-[#E37439]/10 text-[#E37439]",
  etapa: "bg-[#4E5964]/10 text-[#4E5964]",
  fecha: "bg-[#F5C245]/20 text-[#8A5A00]",
  duda: "bg-[#2E9E5B]/10 text-[#2E9E5B]",
} as const;

export function HistorialMaterial({
  materialId,
  client,
  comments,
  durations,
  team,
}: {
  materialId: string;
  client: Client | null;
  comments: Comment[];
  durations: StageDuration[];
  team: TeamMember[];
}) {
  const pulso = usePulso();
  const [archivos, setArchivos] = useState<StoredFile[] | null>(null);
  const [fechas, setFechas] = useState<CommitmentDateChange[]>([]);
  const [todo, setTodo] = useState(false);

  useEffect(() => {
    let vivo = true;
    Promise.all([StorageService.list(materialId), getCommitmentHistory(materialId)]).then(([fs, cs]) => {
      if (!vivo) return;
      setArchivos(fs);
      setFechas(cs.data ?? []);
    });
    return () => {
      vivo = false;
    };
  }, [materialId, pulso, comments.length]);

  const nombre = (id?: string | null) => (id ? team.find((t) => t.id === id)?.name ?? null : null);

  const eventos = useMemo<Evento[]>(() => {
    const ev: Evento[] = [];
    for (const f of archivos ?? []) {
      if (esEvidenciaCliente(f)) continue;
      ev.push({
        id: `v-${f.id}`,
        at: f.uploadedAt,
        tipo: "version",
        titulo: f.version > 1 ? `Versión ${f.version} de ${f.name}` : `Se subió ${f.name}`,
        detalle: f.notes ?? (f.version > 1 ? "Sin motivo registrado" : null),
        quien: f.uploadedByName || nombre(f.uploadedBy),
      });
    }
    for (const d of durations.filter((x) => x.material_id === materialId && x.fecha_inicio)) {
      ev.push({
        id: `e-${d.status}-${d.fecha_inicio}`,
        at: d.fecha_inicio!,
        tipo: "etapa",
        titulo: `Pasó a ${statusLabel(d.status as MaterialStatus, client)}`,
      });
    }
    for (const c of fechas) {
      ev.push({
        id: `f-${c.id}`,
        at: c.changed_at,
        tipo: "fecha",
        titulo: `Fecha comprometida: ${formatDate(c.fecha_anterior)} → ${formatDate(c.fecha_nueva)}`,
        detalle: c.motivo,
        quien: c.changed_by_name ?? nombre(c.changed_by),
      });
    }
    for (const c of comments) {
      if (c.tipo !== "duda" || c.parent_id || c.estado !== "resuelto" || !c.resuelto_at) continue;
      ev.push({
        id: `d-${c.id}`,
        at: c.resuelto_at,
        tipo: "duda",
        titulo: "Duda resuelta",
        detalle: c.body,
        quien: nombre(c.resuelto_por),
      });
    }
    return ev.sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  }, [archivos, fechas, comments, durations, materialId, client, team]);

  const visibles = todo ? eventos : eventos.slice(0, 6);

  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <History className="h-4 w-4 text-[#E37439]" />
          Historial
        </CardTitle>
      </CardHeader>
      <CardContent>
        {archivos === null ? (
          <Skeleton className="h-24 rounded-lg" />
        ) : eventos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no hay cambios registrados.</p>
        ) : (
          <ol className="relative space-y-3">
            {visibles.map((e) => {
              const Icono = ICONO[e.tipo];
              return (
                <li key={e.id} className="flex gap-2.5">
                  <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full", COLOR[e.tipo])}>
                    <Icono className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug">{e.titulo}</p>
                    {e.detalle && (
                      <p className={cn("mt-0.5 text-xs leading-relaxed", e.detalle === "Sin motivo registrado" ? "italic text-muted-foreground/70" : "text-muted-foreground")}>
                        {e.detalle}
                      </p>
                    )}
                    <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                      {formatDate(e.at)}
                      {e.quien ? ` · ${e.quien}` : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {eventos.length > 6 && (
          <button type="button" onClick={() => setTodo((v) => !v)} className="mt-3 text-xs font-semibold text-[#E37439] hover:underline">
            {todo ? "Ver menos" : `Ver todo (${eventos.length})`}
          </button>
        )}
      </CardContent>
    </Card>
  );
}
