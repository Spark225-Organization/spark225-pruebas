// Panel de administrador › Materiales (Bloque 3): lo atorado primero (cuántos
// días, en qué etapa y de quién depende), acciones en grupo con motivo,
// decisiones del cliente que se pueden reabrir sin borrar la original, y la
// papelera (restaurar o borrar para siempre).
import { useConfigActiva } from "@/lib/config";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Search, Trash2, RotateCcw, UserRound, CalendarDays, Layers, Archive, History, X, Hourglass, FileText } from "lucide-react";
import { usePoderes } from "@/lib/poderes";
import { usePulso } from "@/lib/pulso";
import { MATERIAL_STATUSES, statusLabel, DEPENDE_DE_META, type MaterialStatus } from "@/lib/statusModel";
import {
  cargarMateriales, masivo, papelera, restaurar, borrarParaSiempre, decisiones, reabrirDecision, diasAtorado,
  type MaterialFila, type EnPapelera, type Decision, type Persona,
} from "@/lib/operacionAdmin";
import { DialogoMotivo, Campo, campoClase } from "@/components/poderes/Dialogo";
import { cn } from "@/lib/utils";

type Datos = Awaited<ReturnType<typeof cargarMateriales>>;
type Masiva = "responsable" | "fecha" | "etapa" | "archivar" | "papelera";
const etapa = (s: string) => statusLabel(s as MaterialStatus);
const corto = (n: string | null) => (n ?? "").replace(/\s*\(.*\)\s*$/, "");
const fechaCorta = (f: string | null) => (f ? new Date(`${f.slice(0, 10)}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "—");

export default function MaterialesAdmin() {
  const [vista, setVista] = useState<"activos" | "papelera">("activos");
  return (
    <section aria-label="Materiales">
      <div role="tablist" className="mb-4 flex w-fit rounded-xl bg-muted p-1">
        {(["activos", "papelera"] as const).map((v) => (
          <button key={v} role="tab" aria-selected={vista === v} onClick={() => setVista(v)} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold", vista === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
            {v === "activos" ? <Layers className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />} {v === "activos" ? "Materiales" : "Papelera"}
          </button>
        ))}
      </div>
      {vista === "activos" ? <Activos /> : <Papelera />}
    </section>
  );
}

function Activos() {
  useConfigActiva();
  const { registrar } = usePoderes();
  const pulso = usePulso();
  const [d, setD] = useState<Datos | null>(null);
  const [q, setQ] = useState("");
  const [cli, setCli] = useState("");
  const [resp, setResp] = useState("");
  const [soloAtorados, setSoloAtorados] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [accion, setAccion] = useState<Masiva | null>(null);
  const [verDecisiones, setVerDecisiones] = useState<MaterialFila | null>(null);

  useEffect(() => {
    let vivo = true;
    cargarMateriales().then((x) => vivo && setD(x));
    return () => { vivo = false; };
  }, [pulso]);

  const lab = useMemo(() => new Map((d?.clientes ?? []).map((c) => [c.id, c.nombre])), [d]);
  const gente = useMemo(() => new Map((d?.personas ?? []).map((p) => [p.id, p])), [d]);
  if (!d) return <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />)}</div>;

  const activos = d.materiales.filter((m) => m.activo);
  const atorados = activos.filter((m) => m.diasEtapa >= diasAtorado()).sort((a, b) => b.diasEtapa - a.diasEtapa);
  const lista = activos.filter(
    (m) => (!soloAtorados || m.diasEtapa >= diasAtorado()) && (!cli || m.cliente_id === cli) && (!resp || m.responsable_principal_id === resp) && (!q || `${m.folio} ${m.titulo}`.toLowerCase().includes(q.toLowerCase())),
  );
  const elegidos = lista.filter((m) => sel.has(m.id));
  const todos = lista.length > 0 && elegidos.length === lista.length;
  const internos = d.personas.filter((p) => p.rol && !p.cliente_id && !p.suspendido);
  const alternar = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const resultado = (r: { hechos: number; fallos: string[] }) => {
    if (r.fallos.length) {
      toast.error(`${r.hechos} listos · ${r.fallos.length} no se pudieron`, { description: r.fallos.slice(0, 3).join(" · ") });
      return r.hechos ? null : r.fallos[0];
    }
    toast.success(`${r.hechos} ${r.hechos === 1 ? "material actualizado" : "materiales actualizados"}`);
    setSel(new Set());
    return null;
  };

  return (
    <>
      {/* Atorados: lo primero que se ve */}
      <div className="mb-6">
        <h2 className="mb-2 flex items-baseline gap-2 text-base font-bold text-foreground">
          <Hourglass className="h-4 w-4 self-center text-[#E37439]" /> Atorados
          <span className="text-sm font-normal text-muted-foreground">{atorados.length ? `${atorados.length} con ${diasAtorado()}+ días en la misma etapa` : `nada lleva ${diasAtorado()}+ días en su etapa`}</span>
        </h2>
        {atorados.length > 0 && (
          <ol className="grid gap-px overflow-hidden rounded-xl border border-border bg-border 2xl:grid-cols-2">
            {atorados.slice(0, 6).map((m) => {
              const dep = DEPENDE_DE_META[m.depende];
              return (
                <li key={m.id} className="flex items-center gap-3 bg-card px-4 py-3">
                  <span className="w-10 shrink-0 text-right">
                    <span className={cn("block text-2xl font-bold leading-none tabular-nums", m.diasEtapa >= diasAtorado() * 2 ? "text-[#C43D3D]" : "text-foreground")}>{m.diasEtapa}</span>
                    <span className="block text-[10px] text-muted-foreground">días</span>
                  </span>
                  <Link to={`/materials/${m.id}`} className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground hover:text-[#E37439]">{m.folio ? `#${m.folio} · ` : ""}{m.titulo}</span>
                    <span className="block truncate text-xs text-muted-foreground">{etapa(m.status)} · {corto(gente.get(m.responsable_principal_id ?? "")?.nombre ?? null) || "sin responsable"}</span>
                  </Link>
                  <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold", dep.classes)}>{dep.label}</span>
                </li>
              );
            })}
          </ol>
        )}
        {atorados.length > 6 && (
          <button type="button" onClick={() => setSoloAtorados(true)} className="mt-2 text-sm font-semibold text-[#E37439] hover:underline">
            Ver los {atorados.length} en la tabla
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-base font-bold text-foreground">Activos <span className="font-normal tabular-nums text-muted-foreground">· {lista.length}</span></h2>
        <label className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Folio o título" aria-label="Buscar material" className="h-9 w-40 rounded-lg border border-border bg-background pl-8 pr-2 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
        </label>
        <select value={cli} onChange={(e) => setCli(e.target.value)} aria-label="Cliente" className="h-9 rounded-lg border border-border bg-background px-2.5 text-sm">
          <option value="">Todos los clientes</option>
          {d.clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <button type="button" aria-pressed={soloAtorados} onClick={() => setSoloAtorados((v) => !v)} className={cn("h-9 rounded-lg border px-3 text-sm font-semibold", soloAtorados ? "border-[#E37439] bg-[#E37439]/10 text-[#C45B24]" : "border-border text-muted-foreground hover:text-foreground")}>
          Solo atorados
        </button>
        <select value={resp} onChange={(e) => setResp(e.target.value)} aria-label="Responsable" className="h-9 rounded-lg border border-border bg-background px-2.5 text-sm">
          <option value="">Todos los responsables</option>
          {internos.map((p) => <option key={p.id} value={p.id}>{corto(p.nombre)}</option>)}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="w-10 px-3 py-2"><input type="checkbox" aria-label="Elegir todos" className="h-4 w-4 accent-[#E37439]" checked={todos} onChange={() => setSel(todos ? new Set() : new Set(lista.map((m) => m.id)))} /></th>
              <th className="py-2 pr-3 font-semibold">Material</th>
              <th className="py-2 pr-3 font-semibold">Etapa</th>
              <th className="py-2 pr-3 font-semibold">Responsable</th>
              <th className="py-2 pr-3 text-right font-semibold">Días</th>
              <th className="py-2 pr-3 font-semibold">Compromiso</th>
              <th className="w-20 py-2 pr-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {lista.map((m) => (
              <tr key={m.id} className={cn("hover:bg-muted/50", sel.has(m.id) && "bg-[#E37439]/[0.06]")}>
                <td className="px-3 py-2"><input type="checkbox" aria-label={`Elegir #${m.folio}`} className="h-4 w-4 accent-[#E37439]" checked={sel.has(m.id)} onChange={() => alternar(m.id)} /></td>
                <td className="max-w-[260px] py-2 pr-3">
                  <Link to={`/materials/${m.id}`} className="block truncate font-semibold text-foreground hover:text-[#E37439]">{m.folio ? `#${m.folio} · ` : ""}{m.titulo}</Link>
                  <span className="block truncate text-xs text-muted-foreground">{lab.get(m.cliente_id ?? "") ?? "—"}</span>
                </td>
                <td className="py-2 pr-3 text-xs">{etapa(m.status)}</td>
                <td className="py-2 pr-3 text-xs">{corto(gente.get(m.responsable_principal_id ?? "")?.nombre ?? null) || <span className="text-[#C43D3D]">sin responsable</span>}</td>
                <td className={cn("py-2 pr-3 text-right tabular-nums", m.diasEtapa >= diasAtorado() && "font-semibold text-[#E37439]")}>{m.diasEtapa}</td>
                <td className="py-2 pr-3 text-xs tabular-nums">{fechaCorta(m.fecha_comprometida)}</td>
                <td className="whitespace-nowrap py-2 pr-3">
                  <Link to={`/admin/expediente/${m.id}`} aria-label={`Expediente de #${m.folio}`} title="Expediente (PDF)" className="inline-flex rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><FileText className="h-4 w-4" /></Link>
                  <button type="button" onClick={() => setVerDecisiones(m)} aria-label={`Decisiones de #${m.folio}`} title="Decisiones del cliente" className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><History className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!lista.length && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Sin materiales con estos filtros.</p>}
      </div>

      {/* Barra de acciones en grupo */}
      {elegidos.length > 0 && (
        <div className="sticky bottom-20 z-30 mt-3 flex flex-wrap items-center gap-1 rounded-2xl bg-[#0E1E2A] p-2 pl-4 text-white shadow-2xl md:bottom-4">
          <span className="mr-2 text-sm font-semibold tabular-nums">{elegidos.length} elegidos</span>
          {([
            ["responsable", UserRound, "Responsable"],
            ["fecha", CalendarDays, "Fecha"],
            ["etapa", Layers, "Etapa"],
            ["archivar", Archive, "Archivar"],
            ["papelera", Trash2, "Papelera"],
          ] as [Masiva, typeof UserRound, string][]).map(([k, I, t]) => (
            <button key={k} type="button" onClick={() => setAccion(k)} className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold hover:bg-white/10", k === "papelera" && "text-[#F5A3A3]")}>
              <I className="h-4 w-4" /> {t}
            </button>
          ))}
          <button type="button" onClick={() => setSel(new Set())} aria-label="Quitar selección" className="ml-auto rounded-lg p-2 text-white/70 hover:bg-white/10"><X className="h-4 w-4" /></button>
        </div>
      )}

      {accion && <DialogoMasivo accion={accion} materiales={elegidos} internos={internos} onCerrar={() => setAccion(null)} onHecho={resultado} registrar={registrar} />}
      {verDecisiones && <DialogoDecisiones m={verDecisiones} onCerrar={() => setVerDecisiones(null)} />}
    </>
  );
}

function DialogoMasivo({ accion, materiales, internos, onCerrar, onHecho, registrar }: {
  accion: Masiva; materiales: MaterialFila[]; internos: Persona[]; onCerrar: () => void;
  onHecho: (r: { hechos: number; fallos: string[] }) => string | null; registrar: ReturnType<typeof usePoderes>["registrar"];
}) {
  const [a, setA] = useState("");
  const [fecha, setFecha] = useState("");
  const [st, setSt] = useState("");
  const n = materiales.length;
  const titulos: Record<Masiva, string> = { responsable: "Cambiar responsable", fecha: "Mover la fecha comprometida", etapa: "Cambiar etapa", archivar: "Archivar", papelera: "Mandar a la papelera" };
  const listo = accion === "responsable" ? !!a : accion === "fecha" ? !!fecha : accion === "etapa" ? !!st : true;
  const confirmar = async (motivo: string) => {
    if (accion === "responsable") return onHecho(await masivo.responsable(materiales, internos.find((x) => x.id === a)!, motivo, registrar));
    if (accion === "fecha") return onHecho(await masivo.fecha(materiales, fecha, motivo, registrar));
    if (accion === "etapa") return onHecho(await masivo.etapa(materiales, st, motivo, registrar));
    if (accion === "archivar") return onHecho(await masivo.etapa(materiales, "archivado", motivo, registrar));
    return onHecho(await masivo.papelera(materiales, motivo));
  };
  return (
    <DialogoMotivo
      titulo={`${titulos[accion]} · ${n} ${n === 1 ? "material" : "materiales"}`}
      detalle={accion === "papelera" ? "Dejan de verse en todo el SSAM. Se pueden restaurar desde la papelera." : accion === "etapa" ? "Las reglas de etapa (candados) siguen aplicando a cada material." : accion === "archivar" ? "Pasan a Archivado; el historial se conserva." : undefined}
      boton={accion === "papelera" ? "Mandar a la papelera" : "Aplicar"}
      peligro={accion === "papelera"}
      listo={listo}
      onCerrar={onCerrar}
      onConfirmar={confirmar}
    >
      {accion === "responsable" && (
        <Campo etiqueta="Nuevo responsable">
          <select value={a} onChange={(e) => setA(e.target.value)} className={campoClase}>
            <option value="">Elige a quién</option>
            {internos.map((p) => <option key={p.id} value={p.id}>{corto(p.nombre)}</option>)}
          </select>
        </Campo>
      )}
      {accion === "fecha" && <Campo etiqueta="Nueva fecha comprometida"><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={campoClase} /></Campo>}
      {accion === "etapa" && (
        <Campo etiqueta="Nueva etapa">
          <select value={st} onChange={(e) => setSt(e.target.value)} className={campoClase}>
            <option value="">Elige la etapa</option>
            {MATERIAL_STATUSES.filter((s) => s !== "archivado").map((s) => <option key={s} value={s}>{etapa(s)}</option>)}
          </select>
        </Campo>
      )}
    </DialogoMotivo>
  );
}

function DialogoDecisiones({ m, onCerrar }: { m: MaterialFila; onCerrar: () => void }) {
  const [d, setD] = useState<Awaited<ReturnType<typeof decisiones>> | null>(null);
  const [reabrir, setReabrir] = useState<Decision | null>(null);
  const pulso = usePulso();
  useEffect(() => { decisiones(m.id).then(setD); }, [m.id, pulso]);
  if (reabrir)
    return (
      <DialogoMotivo
        titulo="Reabrir la revisión del cliente"
        detalle={`#${m.folio} vuelve a «${etapa(reabrir.stage)}» y el cliente decide de nuevo. La decisión original se conserva.`}
        boton="Reabrir"
        onCerrar={() => setReabrir(null)}
        onConfirmar={async (motivo) => {
          const e = await reabrirDecision(reabrir, motivo);
          if (!e) { toast.success("Revisión reabierta"); onCerrar(); }
          return e;
        }}
      />
    );
  return (
    <DialogoMotivo titulo={`Decisiones del cliente · #${m.folio}`} detalle={m.titulo} boton="Cerrar" sinMotivo onCerrar={onCerrar} onConfirmar={async () => null}>
      {!d ? (
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
      ) : !d.decisiones.length ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">El cliente aún no ha decidido sobre este material.</p>
      ) : (
        <ol className="max-h-72 space-y-2 overflow-y-auto">
          {d.decisiones.map((x, i) => {
            const corr = d.correcciones.filter((c) => c.approval_id === x.id);
            const aprobado = x.decision === "aprobado" || x.decision === "approved";
            return (
              <li key={x.id} className="rounded-xl border border-border px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-semibold", aprobado ? "bg-[#2E9E5B]/12 text-[#1E7D47]" : "bg-[#E37439]/12 text-[#C45B24]")}>{aprobado ? "Aprobó" : "Pidió cambios"}</span>
                  <span className="text-xs text-muted-foreground">{etapa(x.stage)} · {new Date(x.created_at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</span>
                  {/* Solo la decisión más reciente se puede reabrir: las anteriores ya fueron superadas. */}
                  {i === 0 && <button type="button" onClick={() => setReabrir(x)} className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#E37439] hover:bg-[#E37439]/10"><RotateCcw className="h-3.5 w-3.5" /> Reabrir</button>}
                </div>
                {x.comentario && <p className="mt-1 text-xs text-foreground/80">{x.comentario}</p>}
                {corr.map((c, i) => <p key={i} className="mt-1 text-[11px] text-muted-foreground">Reabierta: {c.motivo}</p>)}
              </li>
            );
          })}
        </ol>
      )}
    </DialogoMotivo>
  );
}

function Papelera() {
  const pulso = usePulso();
  const [d, setD] = useState<{ lista: EnPapelera[]; error: string | null } | null>(null);
  const [acc, setAcc] = useState<{ x: EnPapelera; tipo: "restaurar" | "borrar" } | null>(null);
  useEffect(() => { papelera().then(setD); }, [pulso]);
  if (!d) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;
  return (
    <>
      {d.error && <p className="mb-3 rounded-xl bg-[#D64545]/10 px-4 py-3 text-sm text-[#B23A3A]">{d.error}</p>}
      {!d.lista.length ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">La papelera está vacía.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {d.lista.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Trash2 className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-[14rem] flex-1">
                <p className="truncate text-sm font-semibold">{x.nombre}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {x.tipo === "material" ? "Material" : "Versión"}{x.cliente ? ` · ${x.cliente}` : ""} · {corto(x.eliminado_por)} · {new Date(x.eliminado_at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}
                  {x.motivo ? ` · ${x.motivo}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => setAcc({ x, tipo: "restaurar" })} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted"><RotateCcw className="h-4 w-4" /> Restaurar</button>
              <button
                type="button"
                onClick={() => setAcc({ x, tipo: "borrar" })}
                disabled={x.con_decision}
                title={x.con_decision ? "Tiene una decisión del cliente: por auditoría no se borra" : undefined}
                className="rounded-lg px-3 py-1.5 text-sm font-semibold text-[#B23A3A] hover:bg-[#C43D3D]/10 disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent"
              >
                {x.con_decision ? "Con decisión del cliente" : "Borrar para siempre"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {acc && (
        <DialogoMotivo
          titulo={acc.tipo === "restaurar" ? `Restaurar ${acc.x.nombre}` : `Borrar para siempre ${acc.x.nombre}`}
          detalle={acc.tipo === "borrar" ? "No se puede deshacer: se borran el registro y sus archivos. Queda la constancia en la bitácora." : "Vuelve a verse donde estaba."}
          boton={acc.tipo === "restaurar" ? "Restaurar" : "Borrar para siempre"}
          peligro={acc.tipo === "borrar"}
          onCerrar={() => setAcc(null)}
          onConfirmar={async (motivo) => {
            const e = acc.tipo === "restaurar" ? await restaurar(acc.x, motivo) : await borrarParaSiempre(acc.x, motivo);
            if (!e) toast.success(acc.tipo === "restaurar" ? "Restaurado" : "Borrado para siempre");
            return e;
          }}
        />
      )}
    </>
  );
}
