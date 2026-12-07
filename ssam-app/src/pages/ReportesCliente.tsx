// Reportes del cliente (punto 7 de Dirección): materiales ENTREGADOS por
// periodo, con desglose por producto, indicación y formato, filtros y
// exportación a CSV. Solo los materiales del laboratorio del usuario, con el
// mismo criterio que el portal del cliente (ClientPortal.tsx). No muestra
// datos internos de Spark225 (responsables ni tiempos internos).
import { useMemo, useState, type ReactNode } from "react";
import { Download, PackageCheck, CalendarCheck, X, FileBarChart } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { useOperacion } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import type { Material, MaterialMetric } from "@/lib/api-types";
import { momento } from "@/lib/portalModelo";
import { formatDate } from "@/lib/statusModel";
import { cn } from "@/lib/utils";

type Periodo = "30d" | "90d" | "6m" | "12m" | "todo" | "rango";

const PERIODOS: { id: Periodo; nombre: string }[] = [
  { id: "30d", nombre: "Últimos 30 días" },
  { id: "90d", nombre: "Últimos 90 días" },
  { id: "6m", nombre: "Últimos 6 meses" },
  { id: "12m", nombre: "Últimos 12 meses" },
  { id: "todo", nombre: "Todo" },
  { id: "rango", nombre: "Rango personalizado" },
];

const SIN_PRODUCTO = "Sin producto";
const SIN_INDICACION = "Sin indicación";
const SIN_FORMATO = "Sin formato";
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Convierte "AAAA-MM-DD" o una marca ISO a Date local (sin desfase de zona). */
function aFecha(f?: string | null): Date | null {
  if (!f) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(f)) {
    const [y, m, d] = f.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(f);
  return isNaN(d.getTime()) ? null : d;
}
const soloDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const claveMes = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const nombreMes = (k: string) => {
  const [y, m] = k.split("-").map(Number);
  return `${MESES[m - 1]} ${String(y).slice(2)}`;
};
const isoDia = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

interface Entregado {
  id: string;
  folio: number | null;
  nombre: string;
  producto: string;
  indicacion: string;
  formato: string;
  requerida: string | null;
  entrega: Date;
  /** true a tiempo, false tarde, null sin fecha requerida. */
  aTiempo: boolean | null;
  codigo: string;
}

/** Fecha de entrega: paquete final entregado; si no hay, la última actualización. */
function fechaEntrega(m: Material, met?: MaterialMetric): Date | null {
  return (
    aFecha(m.paquete_final_entregado_at) ??
    aFecha(met?.paquete_final_entregado_at) ??
    aFecha(m.updated_at) ??
    aFecha(met?.updated_at) ??
    aFecha(m.created_at)
  );
}

function rangoPeriodo(p: Periodo, desde: string, hasta: string): { ini: Date | null; fin: Date | null } {
  const hoy = soloDia(new Date());
  const fin = new Date(hoy.getTime() + 86400000 - 1);
  const atras = (dias: number) => new Date(hoy.getTime() - dias * 86400000);
  const meses = (n: number) => new Date(hoy.getFullYear(), hoy.getMonth() - n, hoy.getDate());
  switch (p) {
    case "30d":
      return { ini: atras(30), fin };
    case "90d":
      return { ini: atras(90), fin };
    case "6m":
      return { ini: meses(6), fin };
    case "12m":
      return { ini: meses(12), fin };
    case "rango": {
      const a = aFecha(desde);
      const b = aFecha(hasta);
      return { ini: a, fin: b ? new Date(b.getTime() + 86400000 - 1) : null };
    }
    default:
      return { ini: null, fin: null };
  }
}

/** Descarga un CSV con BOM UTF-8 para que Excel respete los acentos. */
function descargarCsv(nombre: string, encabezados: string[], filas: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [encabezados.map(esc).join(","), ...filas.map((f) => f.map(esc).join(","))].join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const tarjeta = "rounded-2xl border border-[#E3E6EA] bg-white shadow-sm";

const ReportesCliente = () => {
  const { user } = useAuth();
  const data = useOperacion();
  const [periodo, setPeriodo] = useState<Periodo>("12m");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [producto, setProducto] = useState("");
  const [indicacion, setIndicacion] = useState("");
  const [formato, setFormato] = useState("");

  // Solo sus materiales visibles (mismo criterio que el portal del cliente).
  const mios: Material[] = useMemo(() => {
    const cid = user?.clientId ?? null;
    return data.materials.filter(
      (m) =>
        !!cid &&
        (m.client_id ?? (m as any).cliente_id) === cid &&
        m.visible_para_cliente !== false &&
        !data.demoIds.has(m.id) &&
        m.status !== "archivado",
    );
  }, [data.materials, data.demoIds, user?.clientId]);

  const metricas = useMemo(() => {
    const r: Record<string, MaterialMetric> = {};
    for (const x of data.metrics) r[x.material_id] = x;
    return r;
  }, [data.metrics]);

  // Todos los entregados del laboratorio (antes de filtros).
  const entregados: Entregado[] = useMemo(() => {
    const out: Entregado[] = [];
    for (const m of mios) {
      if (momento(m) !== "entregado") continue;
      const met = metricas[m.id];
      const entrega = fechaEntrega(m, met);
      if (!entrega) continue;
      const requerida = m.fecha_requerida_cliente ?? met?.fecha_requerida_cliente ?? null;
      const req = aFecha(requerida);
      let aTiempo: boolean | null = null;
      if (req) aTiempo = soloDia(entrega).getTime() <= soloDia(req).getTime();
      else if (met?.a_tiempo_vs_requerida != null) aTiempo = met.a_tiempo_vs_requerida;
      out.push({
        id: m.id,
        folio: m.folio ?? null,
        nombre: m.name,
        producto: m.product_name ?? SIN_PRODUCTO,
        indicacion: m.indication_name ?? SIN_INDICACION,
        formato: String((m as any).formato_material ?? "").trim() || SIN_FORMATO,
        requerida,
        entrega,
        aTiempo,
        codigo: m.codigo_aprobacion_interna ?? m.codigo_regulatorio ?? "",
      });
    }
    return out.sort((a, b) => b.entrega.getTime() - a.entrega.getTime());
  }, [mios, metricas]);

  const { ini, fin } = useMemo(() => rangoPeriodo(periodo, desde, hasta), [periodo, desde, hasta]);

  const enPeriodo = useMemo(
    () =>
      entregados.filter(
        (e) => (!ini || e.entrega.getTime() >= ini.getTime()) && (!fin || e.entrega.getTime() <= fin.getTime()),
      ),
    [entregados, ini, fin],
  );

  // Opciones de filtro: lo que existe entre sus entregados.
  const unicos = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b, "es"));
  const productos = useMemo(() => unicos(entregados.map((e) => e.producto)), [entregados]);
  const indicaciones = useMemo(
    () => unicos(entregados.filter((e) => !producto || e.producto === producto).map((e) => e.indicacion)),
    [entregados, producto],
  );
  const formatos = useMemo(() => unicos(entregados.map((e) => e.formato)), [entregados]);

  const filtrados = useMemo(
    () =>
      enPeriodo.filter(
        (e) =>
          (!producto || e.producto === producto) &&
          (!indicacion || e.indicacion === indicacion) &&
          (!formato || e.formato === formato),
      ),
    [enPeriodo, producto, indicacion, formato],
  );

  const conFecha = filtrados.filter((e) => e.aTiempo !== null);
  const aTiempo = conFecha.filter((e) => e.aTiempo).length;
  const pctATiempo = conFecha.length ? Math.round((aTiempo / conFecha.length) * 100) : null;

  const desglose = (clave: (e: Entregado) => string) => {
    const r = new Map<string, { total: number; aTiempo: number; conFecha: number }>();
    for (const e of filtrados) {
      const k = clave(e);
      const x = r.get(k) ?? { total: 0, aTiempo: 0, conFecha: 0 };
      x.total += 1;
      if (e.aTiempo !== null) {
        x.conFecha += 1;
        if (e.aTiempo) x.aTiempo += 1;
      }
      r.set(k, x);
    }
    return [...r.entries()]
      .map(([nombre, x]) => ({ nombre, ...x }))
      .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, "es"));
  };
  const porProducto = useMemo(() => desglose((e) => e.producto), [filtrados]); // eslint-disable-line react-hooks/exhaustive-deps
  const porIndicacion = useMemo(() => desglose((e) => e.indicacion), [filtrados]); // eslint-disable-line react-hooks/exhaustive-deps
  const porFormato = useMemo(() => desglose((e) => e.formato), [filtrados]); // eslint-disable-line react-hooks/exhaustive-deps

  // Entregados por mes, con los meses vacíos en medio.
  const porMes = useMemo(() => {
    if (!filtrados.length && !ini) return [];
    const cuenta = new Map<string, number>();
    for (const e of filtrados) cuenta.set(claveMes(e.entrega), (cuenta.get(claveMes(e.entrega)) ?? 0) + 1);
    const fechas = filtrados.map((e) => e.entrega.getTime());
    const a = ini ?? (fechas.length ? new Date(Math.min(...fechas)) : null);
    const b = fin && fin.getTime() < Date.now() ? fin : fechas.length ? new Date(Math.max(Date.now(), ...fechas)) : fin;
    if (!a || !b) return [];
    const out: { mes: string; entregados: number }[] = [];
    let cur = new Date(a.getFullYear(), a.getMonth(), 1);
    const tope = new Date(b.getFullYear(), b.getMonth(), 1);
    let guard = 0;
    while (cur.getTime() <= tope.getTime() && guard < 120) {
      const k = claveMes(cur);
      out.push({ mes: nombreMes(k), entregados: cuenta.get(k) ?? 0 });
      cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      guard += 1;
    }
    return out;
  }, [filtrados, ini, fin]);

  const hayFiltro = !!(producto || indicacion || formato);
  const limpiar = () => {
    setProducto("");
    setIndicacion("");
    setFormato("");
  };

  const exportar = () => {
    const etiquetaPeriodo =
      periodo === "rango" ? `${desde || "inicio"}_a_${hasta || "hoy"}` : periodo;
    descargarCsv(
      `materiales_entregados_${etiquetaPeriodo}_${isoDia(new Date())}.csv`,
      ["Folio", "Material", "Producto", "Indicación", "Formato", "Fecha requerida", "Fecha de entrega", "Entrega", "Código de aprobación"],
      filtrados.map((e) => [
        e.folio != null ? `#${e.folio}` : "",
        e.nombre,
        e.producto,
        e.indicacion,
        e.formato,
        e.requerida ? isoDia(aFecha(e.requerida) as Date) : "",
        isoDia(e.entrega),
        e.aTiempo === null ? "Sin fecha requerida" : e.aTiempo ? "A tiempo" : "Después de la fecha requerida",
        e.codigo,
      ]),
    );
  };

  if (data.loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (!user?.clientId) {
    return (
      <div className={cn(tarjeta, "py-14 text-center")}>
        <p className="text-sm font-semibold text-[#0E1E2A]">Su cuenta aún no tiene un laboratorio asignado.</p>
        <p className="mt-1 text-xs text-[#7A8590]">Cuando se le asigne, aquí verá el reporte de sus materiales entregados.</p>
      </div>
    );
  }

  const etiquetaPeriodo = PERIODOS.find((p) => p.id === periodo)?.nombre ?? "";

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0E1E2A]">Reportes</h1>
          <p className="text-sm text-[#7A8590]">
            Materiales entregados a su laboratorio, por producto, indicación y formato.
          </p>
        </div>
        <button
          type="button"
          onClick={exportar}
          disabled={!filtrados.length}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E37439] px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#D0652D] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" /> Exportar CSV
        </button>
      </div>

      {/* Filtros */}
      <div className={cn(tarjeta, "flex flex-wrap items-center gap-2 p-3")}>
        <Selector valor={periodo} cambiar={(v) => setPeriodo(v as Periodo)} opciones={PERIODOS.map((p) => p.id)} etiqueta={(id) => PERIODOS.find((p) => p.id === id)?.nombre ?? id} />
        {periodo === "rango" && (
          <div className="flex items-center gap-1.5 text-xs text-[#4E5964]">
            <label className="sr-only" htmlFor="rep-desde">Desde</label>
            <input id="rep-desde" type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} className={campo} />
            <span>a</span>
            <label className="sr-only" htmlFor="rep-hasta">Hasta</label>
            <input id="rep-hasta" type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} className={campo} />
          </div>
        )}
        <Selector valor={producto} cambiar={(v) => { setProducto(v); setIndicacion(""); }} vacio="Todos los productos" opciones={productos} />
        <Selector valor={indicacion} cambiar={setIndicacion} vacio="Todas las indicaciones" opciones={indicaciones} />
        <Selector valor={formato} cambiar={setFormato} vacio="Todos los formatos" opciones={formatos} />
        {hayFiltro && (
          <button type="button" onClick={limpiar} className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#E37439] hover:underline">
            <X className="h-3 w-3" /> Quitar filtros
          </button>
        )}
      </div>

      {filtrados.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DBDBDB] bg-white py-14 text-center">
          <FileBarChart className="mx-auto h-8 w-8 text-[#B8C0C8]" />
          <p className="mt-3 text-sm font-semibold text-[#0E1E2A]">
            {entregados.length === 0
              ? "Aún no hay materiales entregados."
              : "No hay materiales entregados con estos filtros."}
          </p>
          <p className="mt-1 text-xs text-[#7A8590]">
            {entregados.length === 0
              ? "Cuando Spark225 le entregue materiales, aquí verá el reporte."
              : "Pruebe con otro periodo o quite los filtros."}
          </p>
          {entregados.length > 0 && (hayFiltro || periodo !== "todo") && (
            <button
              type="button"
              onClick={() => { limpiar(); setPeriodo("todo"); }}
              className="mt-4 inline-flex h-8 items-center rounded-xl border border-[#E3E6EA] px-3 text-xs font-semibold text-[#4E5964] hover:bg-[#F6F7F8]"
            >
              Ver todo el historial
            </button>
          )}
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Kpi icono={<PackageCheck className="h-4 w-4" />} titulo="Entregados en el periodo" valor={String(filtrados.length)} nota={etiquetaPeriodo} />
            <Kpi
              icono={<CalendarCheck className="h-4 w-4" />}
              titulo="A tiempo vs. fecha requerida"
              valor={pctATiempo === null ? "—" : `${pctATiempo} %`}
              nota={conFecha.length ? `${aTiempo} de ${conFecha.length} con fecha requerida` : "Ningún material tenía fecha requerida"}
              acento
            />
            <Kpi
              titulo="Productos con entregas"
              valor={String(porProducto.length)}
              nota={`${porFormato.filter((f) => f.nombre !== SIN_FORMATO).length} formatos distintos`}
            />
          </div>

          {/* Gráfica por mes */}
          {porMes.length > 0 && (
            <section className={cn(tarjeta, "p-4")}>
              <h2 className="text-sm font-bold text-[#0E1E2A]">Entregados por mes</h2>
              <div className="mt-3 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={porMes} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#EEF0F2" />
                    <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#7A8590" }} tickLine={false} axisLine={{ stroke: "#E3E6EA" }} interval="preserveStartEnd" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#7A8590" }} tickLine={false} axisLine={false} />
                    <Tooltip
                      cursor={{ fill: "#E37439", fillOpacity: 0.06 }}
                      formatter={(v) => [v, "Entregados"]}
                      contentStyle={{ borderRadius: 12, border: "1px solid #E3E6EA", fontSize: 12 }}
                    />
                    <Bar dataKey="entregados" fill="#E37439" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Desgloses */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Desglose titulo="Por producto" filas={porProducto} total={filtrados.length} />
            <Desglose titulo="Por indicación" filas={porIndicacion} total={filtrados.length} />
            <Desglose titulo="Por formato" filas={porFormato} total={filtrados.length} />
          </div>

          {/* Detalle */}
          <section className={tarjeta}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-4">
              <h2 className="text-sm font-bold text-[#0E1E2A]">Detalle de materiales entregados</h2>
              <p className="text-xs text-[#7A8590] tabular-nums">{filtrados.length} materiales</p>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-y border-[#E3E6EA] bg-[#F8F9FA] text-[11px] uppercase tracking-wide text-[#7A8590]">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold">Material</th>
                    <th className="px-4 py-2 text-left font-semibold">Producto</th>
                    <th className="px-4 py-2 text-left font-semibold">Indicación</th>
                    <th className="px-4 py-2 text-left font-semibold">Formato</th>
                    <th className="px-4 py-2 text-right font-semibold">Fecha requerida</th>
                    <th className="px-4 py-2 text-right font-semibold">Entregado</th>
                    <th className="px-4 py-2 text-left font-semibold">Entrega</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F2]">
                  {filtrados.map((e) => (
                    <tr key={e.id} className="hover:bg-[#F8F9FA]">
                      <td className="px-4 py-2.5">
                        <span className="font-semibold text-[#0E1E2A]">{e.nombre}</span>
                        {e.folio != null && <span className="ml-1.5 text-xs text-[#7A8590] tabular-nums">#{e.folio}</span>}
                      </td>
                      <td className="px-4 py-2.5 text-[#4E5964]">{e.producto}</td>
                      <td className="px-4 py-2.5 text-[#4E5964]">{e.indicacion}</td>
                      <td className="px-4 py-2.5 text-[#4E5964]">{e.formato}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#4E5964]">{e.requerida ? formatDate(e.requerida) : "—"}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#0E1E2A]">{formatDate(isoDia(e.entrega))}</td>
                      <td className="px-4 py-2.5">
                        {e.aTiempo === null ? (
                          <span className="rounded-full bg-[#9AA3AD]/15 px-2 py-0.5 text-[11px] font-semibold text-[#4E5964]">Sin fecha requerida</span>
                        ) : e.aTiempo ? (
                          <span className="rounded-full bg-[#2E9E5B]/12 px-2 py-0.5 text-[11px] font-semibold text-[#1E7D47]">A tiempo</span>
                        ) : (
                          <span className="rounded-full bg-[#D64545]/12 px-2 py-0.5 text-[11px] font-semibold text-[#B23A3A]">Después de la fecha</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

const campo =
  "h-9 rounded-xl border border-[#E3E6EA] bg-white px-2.5 text-sm text-[#0E1E2A] outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20";

function Selector({
  valor,
  cambiar,
  opciones,
  vacio,
  etiqueta,
}: {
  valor: string;
  cambiar: (v: string) => void;
  opciones: string[];
  vacio?: string;
  etiqueta?: (v: string) => string;
}) {
  return (
    <select value={valor} onChange={(e) => cambiar(e.target.value)} className={cn(campo, "max-w-[220px] pr-8", valor && vacio ? "border-[#E37439]/60" : "")}>
      {vacio !== undefined && <option value="">{vacio}</option>}
      {opciones.map((o) => (
        <option key={o} value={o}>
          {etiqueta ? etiqueta(o) : o}
        </option>
      ))}
    </select>
  );
}

function Kpi({
  titulo,
  valor,
  nota,
  icono,
  acento,
}: {
  titulo: string;
  valor: string;
  nota?: string;
  icono?: ReactNode;
  acento?: boolean;
}) {
  return (
    <div className={cn(tarjeta, "p-4")}>
      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7A8590]">
        {icono && <span className={acento ? "text-[#E37439]" : "text-[#4E5964]"}>{icono}</span>}
        {titulo}
      </div>
      <p className={cn("mt-1.5 text-3xl font-extrabold tabular-nums", acento ? "text-[#E37439]" : "text-[#0E1E2A]")}>{valor}</p>
      {nota && <p className="mt-0.5 text-xs text-[#7A8590]">{nota}</p>}
    </div>
  );
}

function Desglose({
  titulo,
  filas,
  total,
}: {
  titulo: string;
  filas: { nombre: string; total: number; aTiempo: number; conFecha: number }[];
  total: number;
}) {
  return (
    <section className={cn(tarjeta, "p-4")}>
      <h2 className="text-sm font-bold text-[#0E1E2A]">{titulo}</h2>
      <table className="mt-3 w-full text-sm">
        <thead className="text-[11px] uppercase tracking-wide text-[#7A8590]">
          <tr>
            <th className="pb-1.5 text-left font-semibold"> </th>
            <th className="pb-1.5 text-right font-semibold">Entregados</th>
            <th className="pb-1.5 text-right font-semibold">A tiempo</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.nombre} className="border-t border-[#EEF0F2]">
              <td className="py-2 pr-2">
                <span className="block truncate text-[#0E1E2A]" title={f.nombre}>{f.nombre}</span>
                <span className="mt-1 block h-1 rounded-full bg-[#F1F2F4]">
                  <span className="block h-1 rounded-full bg-[#E37439]" style={{ width: `${total ? Math.max(4, (f.total / total) * 100) : 0}%` }} />
                </span>
              </td>
              <td className="py-2 text-right font-semibold tabular-nums text-[#0E1E2A]">{f.total}</td>
              <td className="py-2 text-right tabular-nums text-[#4E5964]">
                {f.conFecha ? `${Math.round((f.aTiempo / f.conFecha) * 100)} %` : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default ReportesCliente;
