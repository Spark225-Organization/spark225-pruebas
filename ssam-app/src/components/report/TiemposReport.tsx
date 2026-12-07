// Reportes internos · pestaña «Tiempos» (punto 7 de Dirección).
// - Tiempos por etapa: promedio y mediana de días por etapa, y los materiales
//   más lentos con la etapa donde más se detuvieron.
// - Tiempos por responsable (área): Medical, Diseño, Cliente y Regulatorio.
// Fuente: v_stage_durations (data.durations); si viene vacía, se calcula con
// los hitos reales de v_material_timeline (data.timeline, sin estimados).
// Acotado a los clientes permitidos del usuario (clientesAsignados).
import { useMemo } from "react";
import { Download } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { OperacionData } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import { clientesAsignados, dentroDeAlcance } from "@/lib/alcance";
import { statusShortLabel, MATERIAL_STATUSES, type MaterialStatus } from "@/lib/statusModel";
import { r1, median } from "@/lib/reportMath";
import { exportCsv, EmptyReport } from "@/components/reportPrimitives";

/** Área responsable de cada etapa. */
export type AreaResponsable = "medical" | "diseno" | "cliente" | "regulatorio";

export const AREAS: { id: AreaResponsable; nombre: string; color: string }[] = [
  { id: "medical", nombre: "Medical", color: "#7A6FB0" },
  { id: "diseno", nombre: "Diseño", color: "#E37439" },
  { id: "cliente", nombre: "Cliente", color: "#4E5964" },
  { id: "regulatorio", nombre: "Regulatorio", color: "#D99A12" },
];

const AREA_POR_ETAPA: Partial<Record<MaterialStatus, AreaResponsable>> = {
  ideacion: "medical",
  desarrollo_medico: "medical",
  revision_direccion: "medical",
  validacion_medica_final: "medical",
  desarrollo_grafico: "diseno",
  revision_direccion_grafico: "diseno",
  aprobacion_cliente_medico: "cliente",
  aprobacion_cliente_grafico: "cliente",
  sometimiento_final: "regulatorio",
  crc: "regulatorio",
  aprobado: "regulatorio",
  produccion: "regulatorio",
};

/** Etapas que no cuentan como tiempo de proceso. */
const FUERA = new Set(["implementado", "archivado"]);

interface Tramo {
  material_id: string;
  status: string;
  dias: number;
  en_curso: boolean;
}

const DIA = 86400000;

function tramosDesdeTimeline(data: OperacionData): Tramo[] {
  const ahora = Date.now();
  const out: Tramo[] = [];
  for (const t of data.timeline) {
    if (t.tipo === "estimado" || !t.inicio) continue;
    const ini = new Date(t.inicio).getTime();
    const fin = t.fin ? new Date(t.fin).getTime() : ahora;
    if (isNaN(ini) || isNaN(fin) || fin < ini) continue;
    out.push({ material_id: t.material_id, status: t.status, dias: (fin - ini) / DIA, en_curso: t.tipo === "en_curso" || !t.fin });
  }
  return out;
}

const etiquetaEtapa = (s: string) => statusShortLabel(s as MaterialStatus) ?? s;
const ordenEtapa = (s: string) => {
  const i = (MATERIAL_STATUSES as readonly string[]).indexOf(s);
  return i < 0 ? 99 : i;
};

export function TiemposReport({
  data,
  materialIds,
}: {
  data: OperacionData;
  /** Materiales que ya pasaron los filtros de la página (cliente, periodo, DEMO). */
  materialIds: Set<string>;
}) {
  const { user } = useAuth();
  const alcance = useMemo(() => clientesAsignados(data, user), [data, user]);

  // material_id → { nombre, cliente_id, cliente }
  const info = useMemo(() => {
    const r: Record<string, { nombre: string; clientId: string | null; cliente: string }> = {};
    for (const m of data.metrics)
      r[m.material_id] = { nombre: m.name, clientId: m.client_id ?? null, cliente: m.client_name ?? "" };
    for (const m of data.materials) {
      const prev = r[m.id];
      r[m.id] = {
        nombre: m.name ?? prev?.nombre ?? "",
        clientId: m.client_id ?? prev?.clientId ?? null,
        cliente: m.client_name ?? prev?.cliente ?? "",
      };
    }
    return r;
  }, [data.metrics, data.materials]);

  const tramos: Tramo[] = useMemo(() => {
    const base: Tramo[] = data.durations.length
      ? data.durations
          .map((d) => ({
            material_id: d.material_id,
            status: d.status,
            dias: d.dias ?? (d.dias_trabajo ?? 0) + (d.dias_en_cola ?? 0),
            en_curso: !!d.en_curso,
          }))
      : tramosDesdeTimeline(data);
    return base.filter(
      (t) =>
        !FUERA.has(t.status) &&
        Number.isFinite(t.dias) &&
        t.dias >= 0 &&
        materialIds.has(t.material_id) &&
        dentroDeAlcance(alcance, info[t.material_id]?.clientId),
    );
  }, [data, materialIds, alcance, info]);

  // Por etapa
  const porEtapa = useMemo(() => {
    const g = new Map<string, { dias: number[]; enCurso: number }>();
    for (const t of tramos) {
      const x = g.get(t.status) ?? { dias: [], enCurso: 0 };
      x.dias.push(t.dias);
      if (t.en_curso) x.enCurso += 1;
      g.set(t.status, x);
    }
    return [...g.entries()]
      .map(([status, x]) => ({
        status,
        materiales: x.dias.length,
        promedio: x.dias.reduce((a, b) => a + b, 0) / x.dias.length,
        mediana: median(x.dias),
        maximo: Math.max(...x.dias),
        enCurso: x.enCurso,
      }))
      .sort((a, b) => ordenEtapa(a.status) - ordenEtapa(b.status));
  }, [tramos]);
  const maxMediana = Math.max(1, ...porEtapa.map((e) => e.promedio));
  const cuelloBotella = [...porEtapa].sort((a, b) => b.mediana - a.mediana)[0];

  // Por material: total, etapa de mayor demora
  const porMaterial = useMemo(() => {
    const g = new Map<string, { total: number; peor: Tramo | null; enCurso: string | null }>();
    for (const t of tramos) {
      const x = g.get(t.material_id) ?? { total: 0, peor: null, enCurso: null };
      x.total += t.dias;
      if (!x.peor || t.dias > x.peor.dias) x.peor = t;
      if (t.en_curso) x.enCurso = t.status;
      g.set(t.material_id, x);
    }
    return [...g.entries()]
      .map(([id, x]) => ({
        id,
        nombre: info[id]?.nombre || id,
        cliente: info[id]?.cliente || "—",
        total: x.total,
        etapa: x.peor?.status ?? "",
        diasEtapa: x.peor?.dias ?? 0,
        area: x.peor ? AREA_POR_ETAPA[x.peor.status as MaterialStatus] : undefined,
        enCurso: x.enCurso,
      }))
      .sort((a, b) => b.total - a.total);
  }, [tramos, info]);
  const masLentos = porMaterial.slice(0, 10);

  // Por área responsable: días por material dentro de cada área
  const porArea = useMemo(() => {
    const g = new Map<AreaResponsable, Map<string, number>>();
    for (const t of tramos) {
      const a = AREA_POR_ETAPA[t.status as MaterialStatus];
      if (!a) continue;
      const m = g.get(a) ?? new Map<string, number>();
      m.set(t.material_id, (m.get(t.material_id) ?? 0) + t.dias);
      g.set(a, m);
    }
    const totalGeneral = [...g.values()].reduce((s, m) => s + [...m.values()].reduce((a, b) => a + b, 0), 0);
    return AREAS.map((a) => {
      const dias = [...(g.get(a.id)?.values() ?? [])];
      const suma = dias.reduce((x, y) => x + y, 0);
      return {
        ...a,
        materiales: dias.length,
        promedio: dias.length ? suma / dias.length : 0,
        mediana: median(dias),
        participacion: totalGeneral ? Math.round((suma / totalGeneral) * 100) : 0,
        etapas: Object.entries(AREA_POR_ETAPA)
          .filter(([, v]) => v === a.id)
          .map(([k]) => etiquetaEtapa(k))
          .join(", "),
      };
    });
  }, [tramos]);

  const exportar = () =>
    exportCsv(
      "tiempos_por_etapa.csv",
      tramos.map((t) => ({
        material: info[t.material_id]?.nombre ?? t.material_id,
        cliente: info[t.material_id]?.cliente ?? "",
        etapa: etiquetaEtapa(t.status),
        area: AREAS.find((a) => a.id === AREA_POR_ETAPA[t.status as MaterialStatus])?.nombre ?? "",
        dias: r1(t.dias),
        en_curso: t.en_curso ? "sí" : "no",
      })),
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {alcance === null
            ? "Todos los clientes."
            : alcance.size
              ? `Solo sus clientes asignados (${alcance.size}).`
              : "No tiene clientes asignados como responsable."}
        </p>
        <Button variant="outline" size="sm" className="gap-2" onClick={exportar} disabled={!tramos.length}>
          <Download className="h-4 w-4" /> Exportar CSV
        </Button>
      </div>

      {tramos.length === 0 ? (
        <EmptyReport />
      ) : (
        <>
          {/* Por área responsable */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {porArea.map((a) => (
              <Card key={a.id} className="border border-[#DBDBDB] shadow-soft">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: a.color }} />
                    <p className="text-sm font-semibold text-[#0E1E2A]">{a.nombre}</p>
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">{a.participacion} % del tiempo</span>
                  </div>
                  <p className="mt-2 text-3xl font-extrabold text-[#0E1E2A] tabular-nums">
                    {a.materiales ? r1(a.mediana) : "—"}
                    <span className="ml-1 text-sm font-semibold text-muted-foreground">d mediana</span>
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Promedio {a.materiales ? r1(a.promedio) : "—"} d · {a.materiales} materiales
                  </p>
                  <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{a.etapas}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Por etapa */}
            <Card className="border border-[#DBDBDB] shadow-soft">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-[#0E1E2A]">Tiempo por etapa</CardTitle>
                <CardDescription>
                  Días por material en cada etapa.
                  {cuelloBotella && (
                    <> Mayor mediana: <strong className="text-[#0E1E2A]">{etiquetaEtapa(cuelloBotella.status)}</strong> ({r1(cuelloBotella.mediana)} d).</>
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-[10px] border border-[#DBDBDB]">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F9FA]/70 text-[11px] uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold">Etapa</th>
                        <th className="px-3 py-2 text-right font-semibold">Mat.</th>
                        <th className="px-3 py-2 text-right font-semibold">Promedio</th>
                        <th className="px-3 py-2 text-right font-semibold">Mediana</th>
                        <th className="px-3 py-2 text-right font-semibold">Máx.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DBDBDB]">
                      {porEtapa.map((e) => {
                        const area = AREAS.find((a) => a.id === AREA_POR_ETAPA[e.status as MaterialStatus]);
                        return (
                          <tr key={e.status} className="hover:bg-muted/30">
                            <td className="px-3 py-2">
                              <span className="font-medium text-[#0E1E2A]">{etiquetaEtapa(e.status)}</span>
                              {e.enCurso > 0 && (
                                <span className="ml-1.5 text-[11px] text-muted-foreground tabular-nums">· {e.enCurso} en curso</span>
                              )}
                              <span className="mt-1 block h-1 rounded-full bg-[#F1F2F4]">
                                <span
                                  className="block h-1 rounded-full"
                                  style={{ width: `${Math.max(3, (e.promedio / maxMediana) * 100)}%`, background: area?.color ?? "#9AA3AD" }}
                                />
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">{e.materiales}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{r1(e.promedio)}</td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#0E1E2A]">{r1(e.mediana)}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r1(e.maximo)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Materiales más lentos */}
            <Card className="border border-[#DBDBDB] shadow-soft">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-[#0E1E2A]">Materiales más lentos</CardTitle>
                <CardDescription>Los 10 con más días acumulados y la etapa donde más se detuvieron.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-[10px] border border-[#DBDBDB]">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F9FA]/70 text-[11px] uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold">Material</th>
                        <th className="px-3 py-2 text-right font-semibold">Total</th>
                        <th className="px-3 py-2 text-left font-semibold">Mayor demora</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DBDBDB]">
                      {masLentos.map((m) => (
                        <tr key={m.id} className="hover:bg-muted/30">
                          <td className="max-w-[220px] px-3 py-2">
                            <span className="block truncate font-medium text-[#0E1E2A]" title={m.nombre}>{m.nombre}</span>
                            <span className="block truncate text-[11px] text-muted-foreground">{m.cliente}</span>
                          </td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#0E1E2A]">{r1(m.total)} d</td>
                          <td className="px-3 py-2">
                            <span className="text-[#0E1E2A]">{etiquetaEtapa(m.etapa)}</span>
                            <span className="ml-1 tabular-nums text-muted-foreground">({r1(m.diasEtapa)} d)</span>
                            {m.enCurso === m.etapa && (
                              <Badge className="ml-1.5 border border-[#E37439]/25 bg-[#E37439]/12 text-[10px] text-[#E37439]">ahí sigue</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
