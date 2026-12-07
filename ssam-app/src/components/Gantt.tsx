import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { StageDuration } from "@/lib/api-types";
import {
  statusShortLabel,
  formatDate,
  type MaterialStatus,
} from "@/lib/statusModel";
import { SPARK_COLORS, colorFor } from "@/lib/chartTheme";
import { cn } from "@/lib/utils";

type Grouped = {
  materialId: string;
  materialName: string;
  stages: StageDuration[];
};

const DAY = 1000 * 60 * 60 * 24;

// Cada barra se pinta según quién tiene el material en esa etapa, no por su
// posición: así los colores significan lo mismo en todas las filas y la
// leyenda los explica. Acepta los estatus internos y las etapas del cliente.
export const GRUPOS_ETAPA = [
  { id: "planeacion", nombre: "Planeación", ayuda: "Solicitado, aún sin iniciar", color: "#9AA3AD" },
  { id: "desarrollo", nombre: "Desarrollo en Spark225", ayuda: "Contenido médico, diseño y revisiones internas", color: "#E37439" },
  { id: "cliente", nombre: "Revisión del cliente", ayuda: "En espera de aprobación o comentarios del cliente", color: "#F5C245" },
  { id: "regulatorio", nombre: "Trámite regulatorio", ayuda: "Sometimiento y código de aprobación", color: "#0E1E2A" },
  { id: "aprobado", nombre: "Aprobado y producción", ayuda: "Aprobado, en producción o entregado", color: "#2E9E5B" },
] as const;
export function grupoEtapa(estatus: string | null | undefined) {
  const s = String(estatus ?? "").toLowerCase();
  const id =
    s === "ideacion" || s.startsWith("planead") ? "planeacion"
    : s.startsWith("aprobacion_cliente") || s.includes("revisión cliente") || s.includes("revision cliente") ? "cliente"
    : s === "sometimiento_final" || s === "crc" || s.includes("regulatori") ? "regulatorio"
    : s === "aprobado" || s === "produccion" || s === "implementado" || s.startsWith("aprobado") || s.startsWith("entregad") ? "aprobado"
    : "desarrollo";
  return GRUPOS_ETAPA.find((g) => g.id === id)!;
}

/** Leyenda de colores de la línea de tiempo. */
export const LeyendaGantt = ({ comprometida = true }: { comprometida?: boolean }) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#4E5964]" aria-label="Leyenda de colores">
    {GRUPOS_ETAPA.map((g) => (
      <span key={g.id} className="inline-flex items-center gap-1.5" title={g.ayuda}>
        <span className="h-2.5 w-4 rounded-[3px]" style={{ backgroundColor: g.color }} />
        {g.nombre}
      </span>
    ))}
    {comprometida && (
      <span className="inline-flex items-center gap-1.5">
        <span className="h-3 w-1 rounded-sm" style={{ backgroundColor: "#D64545" }} />
        Fecha comprometida
      </span>
    )}
    <span className="inline-flex items-center gap-1.5">
      <span className="h-3 w-px bg-[#D64545]" />
      Hoy
    </span>
  </div>
);

export const Gantt = ({
  rows,
  fechaComprometidaMap = {},
  showToday = true,
  height = 360,
  onAbrir,
}: {
  rows: StageDuration[];
  fechaComprometidaMap?: Record<string, string | null>;
  showToday?: boolean;
  height?: number;
  /** Si se indica, el nombre abre el material aquí (p. ej. la ficha del cliente) en lugar de ir a su página interna. */
  onAbrir?: (materialId: string) => void;
}) => {
  const [zoom, setZoom] = useState<"weeks" | "months">("weeks");

  const { groups, minTs, maxTs, todayTs } = useMemo(() => {
    const map: Record<string, Grouped> = {};
    let min = Infinity;
    let max = -Infinity;
    for (const r of rows) {
      if (!map[r.material_id])
        map[r.material_id] = {
          materialId: r.material_id,
          materialName: r.material_name,
          stages: [],
        };
      map[r.material_id].stages.push(r);
      if (r.fecha_inicio)
        min = Math.min(min, new Date(r.fecha_inicio).getTime());
      if (r.fecha_fin) max = Math.max(max, new Date(r.fecha_fin).getTime());
    }
    const today = new Date(new Date().toDateString()).getTime();
    if (!isFinite(min)) min = today - 30 * DAY;
    if (!isFinite(max)) max = today + 30 * DAY;
    max = Math.max(max, today);
    min = Math.min(min, today - 14 * DAY);
    return {
      groups: Object.values(map).sort((a, b) =>
        a.materialName.localeCompare(b.materialName),
      ),
      minTs: min,
      maxTs: max,
      todayTs: today,
    };
  }, [rows]);

  const span = maxTs - minTs || DAY;
  const pct = (ts: number) => ((ts - minTs) / span) * 100;
  // «Semanas»: una marca por lunes y la línea se ensancha para leerse; «Meses»: una por mes.
  const monthTicks = useMemo(() => {
    const out: { ts: number; label: string }[] = [];
    const d = new Date(minTs);
    d.setHours(0, 0, 0, 0);
    if (zoom === "weeks") {
      d.setDate(d.getDate() + ((8 - d.getDay()) % 7));
      while (d.getTime() <= maxTs) {
        out.push({ ts: d.getTime(), label: d.toLocaleDateString("es-MX", { day: "numeric", month: "short" }) });
        d.setDate(d.getDate() + 7);
      }
      return out;
    }
    d.setDate(1);
    while (d.getTime() <= maxTs) {
      if (d.getTime() >= minTs) out.push({
        ts: d.getTime(),
        label: d.toLocaleDateString("es-MX", {
          month: "short",
          year: "2-digit",
        }),
      });
      d.setMonth(d.getMonth() + 1);
    }
    return out;
  }, [minTs, maxTs, zoom]);

  if (groups.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-[12px] border border-dashed border-[#DBDBDB] bg-[#F8F9FA]/60 text-sm text-muted-foreground"
        style={{ height }}
      >
        Aún no hay datos suficientes
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
      <LeyendaGantt />
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-[#0E1E2A]">Escala:</span>
        {(["weeks", "months"] as const).map((z) => (
          <button
            key={z}
            onClick={() => setZoom(z)}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
              zoom === z
                ? "bg-[#E37439] text-white"
                : "bg-muted text-muted-foreground hover:bg-muted/70",
            )}
          >
            {z === "weeks" ? "Semanas" : "Meses"}
          </button>
        ))}
      </div>
      </div>
      <div className="overflow-x-auto rounded-[12px] border border-[#DBDBDB] bg-white">
        <div style={{ minHeight: height, minWidth: zoom === "weeks" ? Math.max(760, 180 + monthTicks.length * 64) : 760 }}>
          {/* Timeline header */}
          <div className="flex h-7 border-b border-[#DBDBDB] bg-[#F8F9FA]/60">
          {/* Misma columna de nombres que las filas, para que las marcas caigan sobre las barras. */}
          <div className="w-[180px] shrink-0 border-r border-[#DBDBDB]" />
          <div className="relative flex-1 overflow-hidden">
            {monthTicks.map((t) => (
              <div
                key={t.ts}
                className="absolute top-0 h-full border-l border-[#DBDBDB] px-1.5 text-[10px] font-semibold text-muted-foreground flex items-center"
                style={{ left: `${pct(t.ts)}%` }}
              >
                {t.label}
              </div>
            ))}
            {showToday && (
              <div
                className="absolute top-0 bottom-0 w-px bg-[#D64545]"
                style={{ left: `${pct(todayTs)}%` }}
              />
            )}
          </div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-[#DBDBDB]">
            {groups.map((g, gi) => {
              const fechaC = fechaComprometidaMap[g.materialId] ?? null;
              return (
                <div
                  key={g.materialId}
                  className="flex items-stretch hover:bg-muted/30"
                  style={{
                    height: Math.max(34, (height - 28) / groups.length),
                  }}
                >
                  <div className="w-[180px] shrink-0 truncate border-r border-[#DBDBDB] px-3 py-1.5 text-xs font-semibold text-[#0E1E2A]">
                    {onAbrir ? (
                      <button type="button" onClick={() => onAbrir(g.materialId)} className="max-w-full truncate text-left hover:text-[#E37439]" title={g.materialName}>
                        {g.materialName}
                      </button>
                    ) : (
                    <Link
                      to={`/materials/${g.materialId}`}
                      className="hover:text-[#E37439]"
                      title={g.materialName}
                    >
                      {g.materialName}
                    </Link>
                    )}
                  </div>
                  <div className="relative flex-1 bg-[#F8F9FA]/30">
                    {g.stages.map((s, si) => {
                      const start = s.fecha_inicio
                        ? new Date(s.fecha_inicio).getTime()
                        : null;
                      const end = s.fecha_fin
                        ? new Date(s.fecha_fin).getTime()
                        : null;
                      if (!start || !end) return null;
                      const left = pct(start);
                      const width = Math.max(1.5, pct(end) - left);
                      const grupo = grupoEtapa(s.status);
                      const color = grupo.color;
                      return (
                        <div
                          key={`${gi}-${si}`}
                          title={`${s.material_name} · ${grupo.nombre} · ${statusShortLabel(
                            s.status as MaterialStatus,
                          ) || s.status} · ${formatDate(s.fecha_inicio)} → ${formatDate(
                            s.fecha_fin,
                          )} (${s.dias ?? 0}d)`}
                          className="absolute top-1/2 h-3.5 -translate-y-1/2 rounded-[3px] transition-all hover:h-4"
                          style={{
                            left: `${left}%`,
                            width: `${width}%`,
                            backgroundColor: color,
                          }}
                        />
                      );
                    })}
                    {fechaC && (
                      <div
                        className="absolute top-1/2 h-5 w-1 -translate-y-1/2 rounded-sm"
                        style={{
                          left: `${pct(new Date(fechaC).getTime())}%`,
                          backgroundColor: SPARK_COLORS.red,
                        }}
                        title={`Fecha comprometida: ${formatDate(fechaC)}`}
                      />
                    )}
                    {showToday && (
                      <div
                        className="absolute top-0 bottom-0 w-px bg-[#D64545]/40"
                        style={{ left: `${pct(todayTs)}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
