// Portal del cliente. Misma estructura limpia que la vista de administrador
// (junta con Carlos, 25 nov 2026): encabezado con conteos y cambio de vista,
// lo que espera su revisión, indicadores por etapa en orden cronológico
// (por revisar → en desarrollo → aprobados → por producirse → entregados),
// tabla de materiales con búsqueda y filtros, y abajo sus productos con sus
// indicaciones médicas y las próximas entregas.
import { useConfigActiva } from "@/lib/config";
import { estadoPlazo, TONO_PLAZO } from "@/lib/plazos";
import { RecordatorioPlazos } from "@/components/portal/RecordatorioPlazos";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Search,
  LayoutList,
  Columns3,
  GanttChartSquare,
  ArrowRight,
  CalendarClock,
  Truck,
  FolderOpen,
  FileText,
  ChevronRight,
  X,
  Eye,
  EyeOff,
  Plus,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Gantt } from "@/components/Gantt";
import { MaterialFicha } from "@/components/portal/MaterialFicha";
import { MensajesSpark } from "@/components/portal/MensajesSpark";
import { PedirMaterial } from "@/components/portal/PedirMaterial";
import { MisSolicitudes } from "@/components/portal/MisSolicitudes";
import { PorCalificar } from "@/components/portal/PorCalificar";
import { tx } from "@/lib/configBase";
import { Composicion, EVENTO_ABRIR } from "@/components/Composicion";
import { useOperacion } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import type { Material, ClientTimelineRow, MaterialMetric, MaterialForecast } from "@/lib/api-types";
import { formatDate } from "@/lib/statusModel";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  MOMENTOS,
  type Momento,
  momento,
  teToca,
  semaforo,
  TONO_CLASE,
  cuandoLlega,
  indicadores,
  diasHasta,
  momentoIndice,
  pasoHecho,
  indicacionesDe,
  INDICACIONES_PENDIENTE,
  materialesDelCliente,
  seccionCliente,
  type SeccionCliente,
} from "@/lib/portalModelo";
import { cn } from "@/lib/utils";

type Vista = "lista" | "tablero" | "tiempo";
type Seccion = "panel" | "productos" | "vigentes" | "planeacion" | "entregados";
type Periodo = "" | "30" | "90" | "180" | "365";

// Encabezado de cada sección del menú del cliente.
const SECCION_INFO: Record<Exclude<Seccion, "panel">, { titulo: string; texto: string; base?: SeccionCliente }> = {
  productos: { titulo: "Producto e indicación", texto: "Consulte sus materiales organizados por producto y por indicación médica." },
  vigentes: { titulo: "Materiales vigentes", texto: "Materiales en desarrollo y en espera de su aprobación.", base: "vigente" },
  planeacion: { titulo: "En planeación", texto: "Materiales solicitados que aún no inician, y sus solicitudes en curso.", base: "planeacion" },
  entregados: { titulo: "Materiales entregados", texto: "Histórico de materiales entregados. Filtre por producto, indicación, formato y periodo.", base: "entregado" },
};
const formatoDe = (m: Material) => ((m as any).formato_material as string | undefined) || "Sin formato";
const fechaEntrega = (m: Material) => m.paquete_final_entregado_at ?? (m as any).updated_at ?? null;

const fechaCorta = (f?: string | null) => (f ? formatDate(f) : "—");

const ClientPortal = () => {
  useConfigActiva();
  const { user } = useAuth();
  const data = useOperacion();
  const params = useParams();
  const seccion: Seccion = (["productos", "vigentes", "planeacion", "entregados"] as const).includes(params.seccion as any) ? (params.seccion as Seccion) : "panel";
  const [vista, setVista] = useState<Vista>("lista");
  const [formato, setFormato] = useState<string>("");
  const [periodo, setPeriodo] = useState<Periodo>("");
  const [buscar, setBuscar] = useState("");
  const [producto, setProducto] = useState<string>("");
  const [indicacion, setIndicacion] = useState<string>("");
  const [momentoSel, setMomentoSel] = useState<Momento | "">("");
  const [ocultarEntregados, setOcultarEntregados] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  // Un bloque «lista de materiales» del modo programador abre la ficha con este evento.
  useEffect(() => {
    const abrir = (e: Event) => setAbierto((e as CustomEvent).detail);
    window.addEventListener(EVENTO_ABRIR, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR, abrir);
  }, []);

  // Solo sus materiales visibles (la base ya lo filtra; aquí se refuerza).
  const mios: Material[] = useMemo(
    () => materialesDelCliente(data.materials, data.demoIds, user?.clientId),
    [data.materials, data.demoIds, user?.clientId],
  );
  // Lo que muestra la sección elegida en el menú (pasado, presente o futuro).
  const info = seccion === "panel" ? null : SECCION_INFO[seccion];
  const base: Material[] = useMemo(
    () => (info?.base ? mios.filter((m) => seccionCliente(m) === info.base) : mios),
    [mios, info],
  );
  // Al cambiar de sección se limpian los filtros.
  useEffect(() => {
    setProducto("");
    setIndicacion("");
    setMomentoSel("");
    setBuscar("");
    setFormato("");
    setPeriodo("");
    setOcultarEntregados(false);
  }, [seccion]);

  const metricas = useMemo(() => {
    const r: Record<string, MaterialMetric> = {};
    for (const x of data.metrics) r[x.material_id] = x;
    return r;
  }, [data.metrics]);
  const pronostico = useMemo(() => {
    const r: Record<string, MaterialForecast> = {};
    for (const x of data.forecast) r[x.material_id] = x;
    return r;
  }, [data.forecast]);

  const ind = useMemo(() => indicadores(mios, metricas), [mios, metricas]);
  const porRevisar = useMemo(
    () => mios.filter((m) => momento(m) === "revisar").sort((a, b) => (a.updated_at ?? "").localeCompare(b.updated_at ?? "")),
    [mios],
  );

  // Productos con sus indicaciones médicas (tabla indications, por producto)
  // y su avance. Si el producto aún no tiene indicaciones registradas, se usan
  // las de sus materiales; la lista completa llega con la tabla de Paco.
  const carpetas = useMemo(() => {
    const map = new Map<string, { nombre: string; materiales: Material[]; indicaciones: Set<string>; productoId: string | null }>();
    for (const m of mios) {
      const k = m.product_name ?? "Sin producto";
      if (!map.has(k)) map.set(k, { nombre: k, materiales: [], indicaciones: new Set(), productoId: m.product_id ?? null });
      const c = map.get(k)!;
      c.materiales.push(m);
    }
    for (const c of map.values()) {
      const medicas = indicacionesDe(c.productoId, data.indications);
      for (const n of medicas) c.indicaciones.add(n);
      if (!medicas.length) for (const m of c.materiales) if (m.indication_name) c.indicaciones.add(m.indication_name);
    }
    return [...map.values()].sort((a, b) => b.materiales.length - a.materiales.length);
  }, [mios, data.indications]);

  const productos = useMemo(() => [...new Set(base.map((m) => m.product_name ?? "Sin producto"))].sort(), [base]);
  const indicaciones = useMemo(() => {
    const s = new Set<string>();
    for (const m of base) if ((!producto || m.product_name === producto) && m.indication_name) s.add(m.indication_name);
    return [...s].sort();
  }, [base, producto]);
  const formatos = useMemo(() => [...new Set(base.map(formatoDe))].sort(), [base]);

  const filtrados = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const desde = periodo ? Date.now() - Number(periodo) * 86400000 : null;
    return base.filter((m) => {
      if (producto && (m.product_name ?? "Sin producto") !== producto) return false;
      if (indicacion && m.indication_name !== indicacion) return false;
      if (formato && formatoDe(m) !== formato) return false;
      if (desde) {
        const f = fechaEntrega(m);
        if (!f || new Date(f).getTime() < desde) return false;
      }
      if (momentoSel && momento(m) !== momentoSel) return false;
      if (ocultarEntregados && momento(m) === "entregado") return false;
      if (q) {
        const t = `${m.name} ${m.product_name ?? ""} ${m.indication_name ?? ""} #${m.folio ?? ""}`.toLowerCase();
        if (!t.includes(q)) return false;
      }
      return true;
    });
  }, [base, producto, indicacion, formato, periodo, momentoSel, ocultarEntregados, buscar]);

  const proximas = useMemo(
    () =>
      mios
        // Respeta el producto y la indicación elegidos, igual que la tabla de materiales.
        .filter((m) => momento(m) !== "entregado" && (!producto || (m.product_name ?? "Sin producto") === producto) && (!indicacion || m.indication_name === indicacion))
        .map((m) => ({ m, f: cuandoLlega(m, pronostico[m.id]) }))
        .filter((x) => x.f && x.f.slice(0, 10) >= new Date().toISOString().slice(0, 10))
        .sort((a, b) => a.f!.localeCompare(b.f!))
        .slice(0, 5),
    [mios, pronostico, producto, indicacion],
  );

  const hayFiltro = !!(producto || indicacion || formato || periodo || momentoSel || buscar || ocultarEntregados);
  const limpiar = () => {
    setProducto("");
    setIndicacion("");
    setFormato("");
    setPeriodo("");
    setMomentoSel("");
    setBuscar("");
    setOcultarEntregados(false);
  };
  const irA = (m: Momento) => {
    setMomentoSel((x) => (x === m ? "" : m));
    document.getElementById("materiales")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const timeline: ClientTimelineRow[] = useMemo(() => {
    const ids = new Set(filtrados.map((m) => m.id));
    return data.clientTimeline.filter((r) => ids.has(r.material_id));
  }, [data.clientTimeline, filtrados]);

  if (data.loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const nombre = (user?.name ?? "").split(/[\s(]/)[0];
  const material = abierto ? mios.find((m) => m.id === abierto) ?? null : null;

  const activos = mios.filter((m) => momento(m) !== "entregado").length;

  const tarjetaMateriales = (
    <>
      {/* Materiales: tarjeta con búsqueda, filtros y tabla, como el administrador */}
      <Card id="materiales" data-tour="materiales" className="scroll-mt-6 border-none shadow-sm">
        <CardHeader className="space-y-3 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-lg font-bold text-[#0E1E2A]">Materiales</h2>
            <p className="text-xs text-[#7A8590]">
              {filtrados.length} de {base.length}
              {hayFiltro && (
                <button type="button" onClick={limpiar} className="ml-2 inline-flex items-center gap-0.5 font-semibold text-[#E37439] hover:underline">
                  <X className="h-3 w-3" /> Quitar filtros
                </button>
              )}
            </p>
            </div>
            {/* El cambio de vista va junto a la tabla que modifica (revisión de Dirección, 4 dic 2026). */}
            <SelectorVista vista={vista} cambiar={setVista} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8590]" />
              <input
                value={buscar}
                onChange={(e) => setBuscar(e.target.value)}
                placeholder="Buscar por nombre, producto o número de folio"
                className="h-9 w-full rounded-xl border border-[#E3E6EA] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20"
              />
            </div>
            <Selector valor={producto} cambiar={(v) => { setProducto(v); setIndicacion(""); }} vacio="Todos los productos" opciones={productos} />
            <Selector valor={indicacion} cambiar={setIndicacion} vacio="Todas las indicaciones" opciones={indicaciones} />
            <Selector valor={formato} cambiar={setFormato} vacio="Todos los formatos" opciones={formatos} />
            {seccion === "entregados" && (
              <Selector
                valor={periodo}
                cambiar={(v) => setPeriodo(v as Periodo)}
                vacio="Todo el periodo"
                opciones={["30", "90", "180", "365"]}
                etiqueta={(x) => ({ "30": "Últimos 30 días", "90": "Últimos 90 días", "180": "Últimos 6 meses", "365": "Últimos 12 meses" })[x] ?? x}
              />
            )}
            {(seccion === "panel" || seccion === "productos" || seccion === "vigentes") && (
            <Selector
              valor={momentoSel}
              cambiar={(v) => setMomentoSel(v as Momento | "")}
              vacio="Todas las etapas"
              opciones={MOMENTOS.map((x) => x.id)}
              etiqueta={(id) => MOMENTOS.find((x) => x.id === id)?.nombre ?? id}
            />
            )}
            {(seccion === "panel" || seccion === "productos") && (
            <button
              type="button"
              onClick={() => setOcultarEntregados((v) => !v)}
              aria-pressed={ocultarEntregados}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors",
                ocultarEntregados ? "border-[#0E1E2A] bg-[#0E1E2A] text-white" : "border-[#E3E6EA] bg-white text-[#4E5964] hover:bg-[#F6F7F8]",
              )}
            >
              {ocultarEntregados ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {ocultarEntregados ? "Entregados ocultos" : "Ocultar entregados"}
            </button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {filtrados.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DBDBDB] bg-white py-14 text-center">
              <p className="text-sm font-semibold text-[#0E1E2A]">
                {base.length === 0 ? (seccion === "entregados" ? "Aún no hay materiales entregados" : seccion === "planeacion" ? "No hay materiales en planeación" : "Aún no hay materiales en su portal") : "Ningún material coincide con estos filtros"}
              </p>
              <p className="mt-1 text-xs text-[#7A8590]">
                {base.length === 0 ? "Spark225 los habilitará en esta sección en cuanto correspondan." : "Retire algún filtro para ver más resultados."}
              </p>
            </div>
          ) : vista === "lista" ? (
            <Lista materiales={filtrados} pronostico={pronostico} abrir={setAbierto} />
          ) : vista === "tablero" ? (
            <Tablero materiales={filtrados} abrir={setAbierto} />
          ) : (
            <Gantt
              onAbrir={setAbierto}
              rows={timeline.map((r) => ({
                material_id: r.material_id,
                material_name: r.name,
                client_name: r.product_name ?? null,
                status: r.etapa,
                fecha_inicio: r.fecha_inicio,
                // La etapa en curso llega sin fin: se dibuja hasta hoy.
                fecha_fin: r.fecha_fin ?? new Date().toISOString().slice(0, 10),
                dias: r.dias ?? 0,
                dias_en_cola: 0,
                dias_trabajo: r.dias ?? 0,
                en_curso: !r.fecha_fin,
                depende_de: null,
              }))}
              fechaComprometidaMap={Object.fromEntries(timeline.filter((r) => r.fecha_comprometida).map((r) => [r.material_id, r.fecha_comprometida]))}
              height={340}
              showToday
            />
          )}
        </CardContent>
      </Card>
    </>
  );
  const seccionProductos = (
    <>
      {/* Productos con indicaciones médicas + próximas entregas */}
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <Card className="border-none shadow-sm">
          <CardHeader className="pb-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0E1E2A]">
              <FolderOpen className="h-4 w-4 text-[#E37439]" /> Productos
            </h2>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Producto</TableHead>
                    <TableHead>
                      Indicaciones médicas
                    </TableHead>
                    <TableHead className="text-right">Materiales</TableHead>
                    <TableHead className="text-right">Por revisar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {carpetas.map((c) => {
                    const activo = producto === c.nombre;
                    const pend = c.materiales.filter((m) => momento(m) === "revisar").length;
                    return (
                      <TableRow
                        key={c.nombre}
                        onClick={() => {
                          setProducto(activo ? "" : c.nombre);
                          setIndicacion("");
                          document.getElementById("materiales")?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className={cn("cursor-pointer hover:bg-muted/30", activo && "bg-[#FFF7F2]")}
                        aria-selected={activo}
                      >
                        <TableCell className="font-semibold text-[#0E1E2A]">{c.nombre}</TableCell>
                        <TableCell>
                          {c.indicaciones.size ? (
                            <div className="flex flex-wrap gap-1">
                              {[...c.indicaciones].map((n) => (
                                <span key={n} className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[11px] text-[#4E5964]">{n}</span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-[#9AA4B2]">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{c.materiales.length}</TableCell>
                        <TableCell className={cn("text-right tabular-nums", pend ? "font-semibold text-[#E37439]" : "text-[#9AA4B2]")}>{pend}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-sm">
          <CardHeader className="pb-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0E1E2A]">
              <Truck className="h-4 w-4 text-[#E37439]" /> Próximas entregas
              {producto && <span className="truncate font-medium text-[#7A8590]">· {producto}{indicacion ? ` · ${indicacion}` : ""}</span>}
            </h2>
          </CardHeader>
          <CardContent>
            {proximas.length === 0 ? (
              <p className="text-sm text-[#7A8590]">{producto ? "Sin entregas programadas para este producto." : "Sin entregas programadas por el momento."}</p>
            ) : (
              <ol className="space-y-2">
                {proximas.map(({ m, f }) => {
                  const d = diasHasta(f);
                  return (
                    <li key={m.id}>
                      <button type="button" onClick={() => setAbierto(m.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-[#F6F7F8]">
                        <span className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-[#F6F7F8] py-1">
                          <span className="text-[10px] uppercase text-[#7A8590]">{new Date(f!).toLocaleDateString("es-MX", { month: "short", timeZone: "UTC" })}</span>
                          <span className="text-lg font-bold leading-none text-[#0E1E2A]">{new Date(f!).getUTCDate()}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-[#0E1E2A]">{m.name}</span>
                          <span className="block text-xs text-[#7A8590]">
                            Fecha estimada de entrega {d != null && d >= 0 ? (d === 0 ? "hoy" : `en ${d} días`) : "vencida"} · {MOMENTOS.find((x) => x.id === momento(m))!.corto}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </section>
    </>
  );

  const botonPedir = (
    <button type="button" data-tour="pedir" onClick={() => setPidiendo(true)} className={cn("inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-transform active:scale-[0.97]", porRevisar.length ? "border border-[#E3E6EA] bg-white text-[#0E1E2A] hover:border-[#E37439] hover:text-[#E37439]" : "bg-[#E37439] text-white shadow-[0_6px_18px_rgba(227,116,57,0.25)] hover:bg-[#C45B24]")}>
      <Plus className="h-4 w-4" /> {tx("portal.pedir")}
    </button>
  );
  const fichas = (
    <>
      {pidiendo && <PedirMaterial onCerrar={() => setPidiendo(false)} />}
      <MaterialFicha material={material} onClose={() => setAbierto(null)} onCambio={data.reload} />
    </>
  );

  // Secciones del menú del cliente: su encabezado y lo que corresponde a cada una.
  if (info) {
    return (
      <div className="space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-[#0E1E2A]">{info.titulo}</h1>
            <p className="mt-1 text-sm text-[#4E5964]">{info.texto}</p>
          </div>
          {seccion === "planeacion" && botonPedir}
        </div>
        {seccion === "productos" && seccionProductos}
        {seccion === "planeacion" && (
          <div className="empty:hidden">
            <MisSolicitudes abrir={setAbierto} />
          </div>
        )}
        {seccion === "entregados" && (
          <div className="empty:hidden">
            <PorCalificar materiales={mios} />
          </div>
        )}
        {tarjetaMateriales}
        {fichas}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Encabezado del panel de control */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-[#7A8590] first-letter:uppercase">
            {new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0E1E2A]">{nombre ? tx("portal.saludo", { nombre }) : tx("portal.saludo", { nombre: "" }).replace(/,\s*$/, "")}</h1>
          <p className="text-[#4E5964]">
            {ind.revisar > 0 ? (
              <span className="font-semibold text-[#E37439]">
                {ind.revisar} {ind.revisar === 1 ? "material pendiente" : "materiales pendientes"} de su revisión
              </span>
            ) : (
              "Sin materiales pendientes de su revisión"
            )}
            {" · "}
            <span className="font-medium text-[#0E1E2A]">{activos} activos</span>
            {" · "}
            {ind.entregados} entregados
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">{botonPedir}</div>
      </div>

      {/* Panorama: avance y cumplimiento de su portafolio, como el del administrador pero solo con su información. */}
      {/* Lo esencial en tres bloques: qué revisar, qué le estamos entregando y qué ya tiene. */}
      <TresBloques materiales={mios} porRevisar={porRevisar} pronostico={pronostico} abrir={setAbierto} />

      <PanoramaCliente materiales={mios} pronostico={pronostico} ind={ind} />

      {/* Secciones del inicio: orden, ocultar y bloques propios los decide el modo programador (Bloque 9). */}
      <Composicion
        pagina="portal.inicio"
        className="space-y-6"
        secciones={{
          plazos: (
            <>
      {/* Recordatorio: lo que vence hoy o ya venció */}
      <RecordatorioPlazos materiales={porRevisar} abrir={setAbierto} />
            </>
          ),
          revisar: (
            <>
      {/* Lo que espera su revisión (lo único que depende del cliente) */}
      {porRevisar.length > 0 && (
        <section data-tour="por-revisar" aria-label="Pendientes de su revisión" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {porRevisar.map((m, i) => {
            const plazo = estadoPlazo(m);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setAbierto(m.id)}
                style={{ animationDelay: `${i * 60}ms` }}
                className="ssam-subir ssam-latido group flex flex-col gap-2 rounded-2xl border border-[#E37439]/35 bg-white p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E37439]"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#E37439]">{m.status === "aprobacion_cliente_medico" ? "Contenido médico" : "Diseño"}</span>
                  {m.folio != null && <span className="font-mono text-[#9AA4B2]">#{m.folio}</span>}
                </div>
                <p className="text-[15px] font-bold leading-snug text-[#0E1E2A]">{m.name}</p>
                <p className="text-xs text-[#4E5964]">
                  {m.product_name ?? "—"}
                  {m.indication_name ? ` · ${m.indication_name}` : ""}
                </p>
                <span className="mt-auto flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E37439] px-3 py-1.5 text-xs font-semibold text-white transition-colors group-hover:bg-[#C45B24]">
                    Revisar <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                  {plazo && <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", TONO_PLAZO[plazo.tono])}>{plazo.corto}</span>}
                </span>
              </button>
            );
          })}
        </section>
      )}
            </>
          ),
          mensajes: (
            <>
      <MensajesSpark materiales={mios} abrir={setAbierto} />
            </>
          ),
          solicitudes: (
            <>
      {/* Lo que pidió y lo que puede calificar (Bloque 4) */}
      <div className="grid gap-4 empty:hidden lg:grid-cols-2 [&>*]:min-w-0 [&>*:only-child]:lg:col-span-2">
        <MisSolicitudes abrir={setAbierto} />
        <PorCalificar materiales={mios} />
      </div>
            </>
          ),
          etapas: (
            <>
      {/* Etapas en orden cronológico; cada una filtra la tabla */}
      <section data-tour="etapas" aria-label="Materiales por etapa">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {MOMENTOS.map((x, i) => {
            const valor = mios.filter((m) => momento(m) === x.id).length;
            const activo = momentoSel === x.id;
            const extra =
              x.id === "revisar" ? "requieren su revisión"
              : x.id === "desarrollo" ? "con Spark225"
              : x.id === "aprobado" ? "en trámite de código"
              : x.id === "producir" ? "con código o en producción"
              : ind.entregados ? `${ind.entregadosATiempo} a tiempo` : "aún ninguno";
            return (
              <button
                key={x.id}
                type="button"
                onClick={() => irA(x.id)}
                aria-pressed={activo}
                className={cn(
                  "flex flex-col items-start rounded-2xl border bg-white px-4 py-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E37439]",
                  activo ? "border-[#0E1E2A]" : "border-[#E3E6EA]",
                )}
              >
                <span className="flex items-center gap-1.5 text-xs font-medium text-[#4E5964]">
                  <span className="text-[10px] font-bold tabular-nums text-[#9AA4B2]">{i + 1}</span>
                  <span className="h-2 w-2 rounded-full" style={{ background: x.color }} />
                  {x.nombre}
                </span>
                <span className="mt-1 text-[28px] font-bold leading-none tabular-nums text-[#0E1E2A]">{valor}</span>
                <span className="mt-1 text-[11px] text-[#7A8590]">{extra}</span>
              </button>
            );
          })}
        </div>
        {ind.total > 0 && (
          <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-[#EEF0F2]" aria-hidden="true">
            {MOMENTOS.map((x) => {
              const n = mios.filter((m) => momento(m) === x.id).length;
              return n ? <span key={x.id} style={{ width: `${(n / ind.total) * 100}%`, background: x.color }} title={`${x.nombre}: ${n}`} /> : null;
            })}
          </div>
        )}
      </section>
            </>
          ),
          materiales: tarjetaMateriales,
          productos: seccionProductos,
        }}
      />
      {fichas}
    </div>
  );
};

/** Selector de vista (tabla, tablero, línea de tiempo), junto a la tabla que cambia. */
function SelectorVista({ vista, cambiar }: { vista: Vista; cambiar: (v: Vista) => void }) {
  return (
    <div className="inline-flex rounded-xl border border-[#E3E6EA] bg-white p-1" role="tablist" aria-label="Vista de los materiales">
      {(
        [
          ["lista", "Tabla", LayoutList],
          ["tablero", "Tablero", Columns3],
          ["tiempo", "Línea de tiempo", GanttChartSquare],
        ] as [Vista, string, typeof LayoutList][]
      ).map(([v, t, Ico]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={vista === v}
          onClick={() => cambiar(v)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
            vista === v ? "bg-[#0E1E2A] text-white" : "text-[#4E5964] hover:bg-[#F6F7F8]",
          )}
        >
          <Ico className="h-3.5 w-3.5" /> {t}
        </button>
      ))}
    </div>
  );
}

/** Panorama del cliente: avance y cumplimiento de su laboratorio, sin datos internos de Spark225. */
function PanoramaCliente({ materiales, pronostico, ind }: { materiales: Material[]; pronostico: Record<string, MaterialForecast>; ind: ReturnType<typeof indicadores> }) {
  const hoy = Date.now();
  const ventana = hoy + 56 * 86400000;
  let planeadas = 0, aTiempo = 0, tarde = 0;
  for (const m of materiales) {
    if (momento(m) === "entregado") continue;
    const f = cuandoLlega(m, pronostico[m.id]);
    if (!f) continue;
    const t = new Date(f).getTime();
    if (t < hoy - 86400000 || t > ventana) continue;
    planeadas += 1;
    if (m.fecha_requerida_cliente && t > new Date(m.fecha_requerida_cliente).getTime() + 86400000) tarde += 1;
    else aTiempo += 1;
  }
  const cumplimiento = ind.entregados ? Math.round((ind.entregadosATiempo / ind.entregados) * 100) : null;
  const avance = ind.total ? Math.round(((ind.entregados + ind.producir + ind.aprobados) / ind.total) * 100) : 0;
  const Dato = ({ etiqueta, valor, sufijo, nota }: { etiqueta: string; valor: string | number; sufijo?: string; nota?: string }) => (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/55">{etiqueta}</p>
      <p className="mt-1 text-[28px] font-bold leading-none tabular-nums text-white">
        {valor}
        {sufijo && <span className="ml-0.5 text-base font-semibold text-white/70">{sufijo}</span>}
      </p>
      {nota && <p className="mt-1 text-[11px] text-white/60">{nota}</p>}
    </div>
  );
  return (
    <section data-tour="panorama" aria-label="Panorama de su portafolio" className="rounded-2xl bg-[#0F1B2D] px-5 py-5 text-white">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold">Panorama de su portafolio</h2>
        <p className="text-[11px] text-white/60">Próximas 8 semanas</p>
      </div>
      <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
        <Dato etiqueta="Avance del portafolio" valor={avance} sufijo="%" nota={`${ind.entregados + ind.producir + ind.aprobados} de ${ind.total} aprobados o entregados`} />
        <Dato etiqueta="Entregados a tiempo" valor={cumplimiento ?? "—"} sufijo={cumplimiento == null ? undefined : "%"} nota={ind.entregados ? `${ind.entregadosATiempo} de ${ind.entregados} entregados` : "Aún sin entregas"} />
        <Dato etiqueta="Entregas programadas" valor={planeadas} nota={planeadas ? `${aTiempo} a tiempo · ${tarde} después de su fecha` : "Sin entregas en la ventana"} />
        <Dato etiqueta="En espera de su revisión" valor={ind.revisar} nota={ind.revisar ? "Requieren su aprobación" : "Sin pendientes"} />
      </div>
      {ind.total > 0 && (
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
          <span className="block h-full rounded-full bg-[#2E9E5B]" style={{ width: `${avance}%` }} />
        </div>
      )}
    </section>
  );
}

function Selector({
  valor,
  cambiar,
  vacio,
  opciones,
  etiqueta = (x: string) => x,
}: {
  valor: string;
  cambiar: (v: string) => void;
  vacio: string;
  opciones: string[];
  etiqueta?: (x: string) => string;
}) {
  return (
    <select
      value={valor}
      onChange={(e) => cambiar(e.target.value)}
      className={cn(
        "h-9 rounded-xl border bg-white px-3 text-xs font-semibold outline-none focus:ring-2 focus:ring-[#E37439]/20",
        valor ? "border-[#E37439] text-[#0E1E2A]" : "border-[#E3E6EA] text-[#4E5964]",
      )}
    >
      <option value="">{vacio}</option>
      {opciones.map((o) => (
        <option key={o} value={o}>
          {etiqueta(o)}
        </option>
      ))}
    </select>
  );
}

/** Avance en las 5 etapas del cliente, en orden cronológico. */
export function Pasos({ material }: { material: Material }) {
  const i = momentoIndice(material);
  return (
    <span className="flex h-1 gap-0.5" title={MOMENTOS[i]?.nombre}>
      {MOMENTOS.map((x, k) => (
        <span key={x.id} className={cn("flex-1 rounded-full", pasoHecho(k, i) ? "bg-[#2E9E5B]" : k === i ? "bg-[#E37439]" : "bg-[#E3E6EA]")} />
      ))}
    </span>
  );
}

/** Tabla de materiales con la misma estructura que la del administrador. */
function Lista({ materiales, pronostico, abrir }: { materiales: Material[]; pronostico: Record<string, MaterialForecast>; abrir: (id: string) => void }) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="min-w-[280px]">Material / Producto</TableHead>
            <TableHead className="min-w-[160px]">Etapa actual</TableHead>
            <TableHead className="whitespace-nowrap">Fecha requerida</TableHead>
            <TableHead className="whitespace-nowrap">Fecha estimada de entrega</TableHead>
            <TableHead>Acción requerida</TableHead>
            <TableHead className="text-right">
              <span className="sr-only">Abrir</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {materiales.map((m) => {
            const sem = semaforo(m);
            const toca = teToca(m);
            const mom = MOMENTOS.find((x) => x.id === momento(m))!;
            return (
              <TableRow key={m.id} onClick={() => abrir(m.id)} className="group cursor-pointer hover:bg-muted/30">
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E37439]/8 text-[#E37439] transition-colors group-hover:bg-[#E37439] group-hover:text-white">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-bold leading-none text-[#0E1E2A]">{m.name}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="rounded border px-1 font-mono text-[10px] text-[#7A8590]">{m.folio != null ? `#${m.folio}` : "—"}</span>
                        <span className="truncate text-xs text-[#7A8590]">
                          {m.product_name ?? "—"}
                          {m.indication_name ? ` · ${m.indication_name}` : ""}
                        </span>
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="space-y-1.5">
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#4E5964]">
                      <span className="h-2 w-2 rounded-full" style={{ background: mom.color }} />
                      {mom.nombre}
                    </span>
                    <Pasos material={m} />
                  </div>
                </TableCell>
                <TableCell>
                  <span className="flex flex-col gap-1 text-xs text-[#4E5964]">
                    {fechaCorta(m.fecha_requerida_cliente)}
                    <span className={cn("w-fit rounded-full px-1.5 py-0.5 text-[10px] font-semibold", TONO_CLASE[sem.tono])}>{sem.label}</span>
                  </span>
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-1 text-xs text-[#4E5964]">
                    <CalendarClock className="h-3 w-3 text-[#9AA4B2]" />
                    {fechaCorta(cuandoLlega(m, pronostico[m.id]))}
                  </span>
                </TableCell>
                <TableCell>
                  <span className={cn("text-xs", toca ? "font-semibold text-[#E37439]" : "text-[#9AA4B2]")}>{toca || "Ninguna por ahora"}</span>
                </TableCell>
                <TableCell className="text-right">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4E5964] group-hover:text-[#0E1E2A]">
                    Detalles <ChevronRight className="h-4 w-4" />
                  </span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function Tablero({ materiales, abrir }: { materiales: Material[]; abrir: (id: string) => void }) {
  return (
    <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
      {MOMENTOS.map((col) => {
        const items = materiales.filter((m) => momento(m) === col.id);
        return (
          <div key={col.id} className="flex w-64 shrink-0 flex-col rounded-2xl bg-[#F3F4F6] p-2.5">
            <div className="mb-2 flex items-center justify-between px-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#0E1E2A]">
                <span className="h-2 w-2 rounded-full" style={{ background: col.color }} />
                {col.nombre}
              </span>
              <span className="text-xs tabular-nums text-[#7A8590]">{items.length}</span>
            </div>
            <div className="flex flex-col gap-2">
              {items.length === 0 && <p className="px-1.5 py-4 text-center text-[11px] text-[#9AA4B2]">Sin materiales</p>}
              {items.map((m, i) => {
                const sem = semaforo(m);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => abrir(m.id)}
                    style={{ animationDelay: `${i * 30}ms` }}
                    className={cn(
                      "ssam-subir rounded-xl border bg-white p-3 text-left shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E37439]",
                      col.id === "revisar" ? "border-[#E37439]/40" : "border-transparent",
                    )}
                  >
                    <p className="text-[13px] font-semibold leading-snug text-[#0E1E2A]">{m.name}</p>
                    <p className="mt-1 truncate text-[11px] text-[#7A8590]">
                      {m.product_name ?? "—"}
                      {m.indication_name ? ` · ${m.indication_name}` : ""}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-semibold", TONO_CLASE[sem.tono])}>{sem.label}</span>
                      {m.folio != null && <span className="font-mono text-[10px] text-[#9AA4B2]">#{m.folio}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default ClientPortal;

// Tres bloques del inicio del cliente (7 dic 2026): lo esencial a primera vista.
function TresBloques({
  materiales,
  porRevisar,
  pronostico,
  abrir,
}: {
  materiales: Material[];
  porRevisar: Material[];
  pronostico: Record<string, MaterialForecast>;
  abrir: (id: string) => void;
}) {
  const enCamino = materiales
    .filter((m) => { const x = momento(m); return x === "desarrollo" || x === "aprobado" || x === "producir"; })
    .map((m) => ({ m, f: cuandoLlega(m, pronostico[m.id]) }))
    .sort((a, b) => (a.f ?? "9999").localeCompare(b.f ?? "9999"));
  const entregados = materiales
    .filter((m) => momento(m) === "entregado")
    .sort((a, b) => (fechaEntrega(b) ?? "").localeCompare(fechaEntrega(a) ?? ""));
  const recientes = entregados.filter((m) => { const f = fechaEntrega(m); return f && Date.now() - new Date(f).getTime() < 14 * 86400000; }).length;
  const pasos = MOMENTOS.length - 1;

  const Bloque = ({ color, titulo, numero, sub, children, pie }: { color: string; titulo: string; numero: number; sub: string; children: React.ReactNode; pie?: React.ReactNode }) => (
    <section aria-label={titulo} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E3E6EA] bg-white shadow-sm">
      <div className="flex items-end justify-between gap-3 px-5 pb-3 pt-4" style={{ background: `linear-gradient(180deg, ${color}17, transparent)`, boxShadow: `inset 0 4px 0 ${color}` }}>
        <div className="min-w-0">
          <h2 className="text-sm font-bold" style={{ color }}>{titulo}</h2>
          <p className="truncate text-[11px] text-[#7A8590]">{sub}</p>
        </div>
        <span className="text-[40px] font-bold leading-none tabular-nums text-[#0E1E2A]">{numero}</span>
      </div>
      <ul className="flex-1 divide-y divide-[#EEF0F2] px-2 pb-2">{children}</ul>
      {pie && <div className="border-t border-[#EEF0F2] px-5 py-2.5">{pie}</div>}
    </section>
  );
  const Vacio = ({ t }: { t: string }) => <li className="px-3 py-6 text-center text-xs text-[#9AA4B2]">{t}</li>;
  const Fila = ({ m, children }: { m: Material; children: React.ReactNode }) => (
    <li>
      <button type="button" onClick={() => abrir(m.id)} className="w-full rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#F6F7F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E37439]">
        <span className="block truncate text-sm font-semibold text-[#0E1E2A]">{m.name}</span>
        {children}
      </button>
    </li>
  );
  const verTodos = (to: string, t: string) => <Link to={to} className="text-xs font-semibold text-[#E37439] hover:underline">{t} →</Link>;

  return (
    <div className="grid gap-4 lg:grid-cols-3" data-tour="tres-bloques">
      <Bloque color="#D64545" titulo="Pendiente de revisión" numero={porRevisar.length} sub={porRevisar.length ? "Esperan su aprobación" : "Nada pendiente de su lado"}>
        {porRevisar.length === 0 && <Vacio t="Le avisaremos cuando haya una pieza para revisar." />}
        {porRevisar.slice(0, 4).map((m) => {
          const e = estadoPlazo(m);
          return (
            <Fila key={m.id} m={m}>
              <span className="mt-1 flex items-center justify-between gap-2">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", e ? TONO_PLAZO[e.tono] : "bg-[#F3F4F6] text-[#4E5964]")}>{e?.corto ?? "Por revisar"}</span>
                <span className="shrink-0 whitespace-nowrap text-xs font-bold text-[#E37439]">Revisar →</span>
              </span>
            </Fila>
          );
        })}
      </Bloque>

      <Bloque color="#E37439" titulo="En desarrollo por Spark225" numero={enCamino.length} sub="Avance y fecha estimada" pie={enCamino.length > 4 ? verTodos("/portal/vigentes", `Ver los ${enCamino.length}`) : undefined}>
        {enCamino.length === 0 && <Vacio t="Sin materiales en proceso." />}
        {enCamino.slice(0, 4).map(({ m, f }) => {
          const i = momentoIndice(m);
          const d = f ? diasHasta(f) : null;
          return (
            <Fila key={m.id} m={m}>
              <span className="mt-1.5 flex gap-0.5" aria-label={`Etapa ${i + 1} de ${pasos + 1}`}>
                {MOMENTOS.map((x, k) => <span key={x.id} className="h-1.5 flex-1 rounded-full" style={{ background: k <= i ? x.color : "#EEF0F2" }} />)}
              </span>
              <span className="mt-1 flex justify-between text-[11px] text-[#7A8590]">
                <span className="truncate">{MOMENTOS[i]?.nombre}</span>
                <span className="shrink-0 whitespace-nowrap font-semibold text-[#0E1E2A]">{f ? (d != null && d < 0 ? "Fecha en revisión" : `Llega ${formatDate(f)}`) : "Fecha por confirmar"}</span>
              </span>
            </Fila>
          );
        })}
      </Bloque>

      <Bloque color="#2E9E5B" titulo="Ya entregados" numero={entregados.length} sub={recientes ? `${recientes} en las últimas dos semanas` : "Listos para descargar"} pie={entregados.length > 4 ? verTodos("/portal/entregados", "Ver el histórico") : undefined}>
        {entregados.length === 0 && <Vacio t="Aún no hay entregas." />}
        {entregados.slice(0, 4).map((m) => (
          <Fila key={m.id} m={m}>
            <span className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#7A8590]">
              <span className="truncate">Entregado {fechaCorta(fechaEntrega(m))}</span>
              <span className="shrink-0 whitespace-nowrap font-bold text-[#1E7D47]">Descargar →</span>
            </span>
          </Fila>
        ))}
      </Bloque>
    </div>
  );
}
