// «Por entregar» (Bloque 5): lo que le toca a cada interno, sea cual sea su rol.
// Lo suyo por urgencia (vencido, esta semana, después) con qué sigue; lo que
// espera al cliente; las correcciones del cliente que siguen abiertas; y las
// calificaciones que recibieron sus materiales. Subir y enviar sin salir de aquí.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Upload, Star, ListChecks, PackageCheck, Users, User } from "lucide-react";
import { useOperacion } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import { usePulso } from "@/lib/pulso";
import { supabase } from "@/lib/supabase";
import type { Material } from "@/lib/api-types";
import { statusLabel, dependeDe, formatDate, STATUS_INDEX, type MaterialStatus } from "@/lib/statusModel";
import { mutateChangeStatus } from "@/data/operacion";
import { abrirAviso } from "@/lib/avisos";
import { toast } from "sonner";
import { listarPuntos, puntosVigentes, type Punto } from "@/lib/correcciones";
import { esRecordatorio } from "@/lib/plazos";
import { SubirVersion } from "@/components/material/SubirVersion";
import { EnviarAlCliente } from "@/components/material/EnviarAlCliente";
import { EsperandoCliente, type UltimoRecordatorio } from "@/components/material/EsperandoCliente";
import { Estrellas } from "@/components/portal/Calificar";
import { CRITERIOS, type Calificacion } from "@/lib/cliente";
import { Skeleton } from "@/components/ui/skeleton";
import { Composicion } from "@/components/Composicion";
import { cn } from "@/lib/utils";

const DIA = 86400000;
const TERMINALES = new Set(["implementado", "archivado"]);
/** Qué sigue en cada etapa, dicho como acción. */
const SIGUE: Record<string, string> = {
  ideacion: "Arrancar el material",
  desarrollo_medico: "Desarrollar el contenido",
  revision_direccion: "Revisión de dirección",
  desarrollo_grafico: "Diseñar",
  revision_direccion_grafico: "Revisión de dirección gráfica",
  validacion_medica_final: "Validación médica final",
  aprobado: "Preparar el paquete final",
  produccion: "Producción y entrega",
};
const dias = (f: string | null) => (f ? Math.round((new Date(`${f.slice(0, 10)}T12:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / DIA) : null);

type Grupo = { id: string; titulo: string; tono: string; materiales: Material[] };

export default function PorEntregar() {
  const data = useOperacion();
  const { user, can } = useAuth();
  const pulso = usePulso();
  const navigate = useNavigate();
  const [subirPara, setSubirPara] = useState<Material | null>(null);
  const [puntos, setPuntos] = useState<Punto[]>([]);
  const [recordatorios, setRecordatorios] = useState<UltimoRecordatorio>({});
  const [califs, setCalifs] = useState<Calificacion[] | null>(null);

  // Quien administra puede ver lo de todo el equipo (útil para presentar y para dirección).
  const puedeVerTodo = can("roles");
  const [todoEquipo, setTodoEquipo] = useState(false);
  const mios = useMemo(
    () => data.materials.filter((m) => !data.demoIds.has(m.id) && (todoEquipo || m.responsible_id === user?.id)),
    [data.materials, data.demoIds, user?.id, todoEquipo],
  );
  const ids = useMemo(() => mios.map((m) => m.id), [mios]);
  const clave = ids.join(",");

  useEffect(() => {
    let vivo = true;
    (async () => {
      const [ps, cs, cal] = await Promise.all([
        listarPuntos(ids),
        ids.length ? supabase.from("comments").select("material_id, texto, created_at").in("material_id", ids) : Promise.resolve({ data: [] as any[] }),
        ids.length ? (supabase.from("calificaciones") as any).select("*").in("material_id", ids) : Promise.resolve({ data: [] }),
      ]);
      if (!vivo) return;
      setPuntos(ps);
      const rec: UltimoRecordatorio = {};
      for (const c of (cs.data ?? []) as { material_id: string; texto: string; created_at: string }[]) {
        if (!esRecordatorio(c.texto)) continue;
        const r = rec[c.material_id];
        rec[c.material_id] = { fecha: !r || c.created_at > r.fecha ? c.created_at : r.fecha, veces: (r?.veces ?? 0) + 1 };
      }
      setRecordatorios(rec);
      setCalifs(((cal as any).error ? [] : (cal as any).data ?? []) as Calificacion[]);
    })();
    return () => { vivo = false; };
  }, [clave, pulso]);

  // Correcciones abiertas por material (de la ronda vigente).
  const abiertas = useMemo(() => {
    const por = new Map<string, Punto[]>();
    puntos.forEach((p) => por.set(p.material_id, [...(por.get(p.material_id) ?? []), p]));
    const out: { m: Material; abiertos: Punto[]; total: number }[] = [];
    for (const [mid, lista] of por) {
      const v = puntosVigentes(lista);
      const ab = v.filter((p) => p.estado !== "resuelto");
      const m = mios.find((x) => x.id === mid);
      if (m && ab.length) out.push({ m, abiertos: ab, total: v.length });
    }
    return out;
  }, [puntos, mios]);
  const abiertosDe = (id: string) => abiertas.find((a) => a.m.id === id)?.abiertos.length ?? 0;

  if (data.loading) return <div className="space-y-4"><Skeleton className="h-20 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>;

  const meToca = mios.filter((m) => !TERMINALES.has(m.status) && dependeDe(m.status) === "spark225");
  const conDias = meToca.map((m) => ({ m, d: dias(m.fecha_comprometida) })).sort((a, b) => (a.d ?? 999) - (b.d ?? 999));
  // Semana de lunes a domingo: lo que falta de esta, la próxima completa y después.
  const finSemana = (7 - new Date().getDay()) % 7;
  const grupos: Grupo[] = [
    { id: "vencido", titulo: "Vencidos", tono: "#D64545", materiales: conDias.filter((x) => x.d != null && x.d < 0).map((x) => x.m) },
    { id: "semana", titulo: "Esta semana", tono: "#E37439", materiales: conDias.filter((x) => x.d != null && x.d >= 0 && x.d <= finSemana).map((x) => x.m) },
    { id: "proxima", titulo: "Próxima semana", tono: "#C9961A", materiales: conDias.filter((x) => x.d != null && x.d > finSemana && x.d <= finSemana + 7).map((x) => x.m) },
    { id: "despues", titulo: "Después", tono: "#4E5964", materiales: conDias.filter((x) => x.d == null || x.d > finSemana + 7).map((x) => x.m) },
  ];
  const vencidos = grupos[0].materiales.length;
  const semana = grupos[1].materiales.length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Por entregar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {meToca.length ? (
            <>
              {vencidos > 0 && <span className="font-semibold text-[#B23A3A]">{vencidos} {vencidos === 1 ? "vencido" : "vencidos"} · </span>}
              {semana > 0 && <span className="font-semibold text-foreground">{semana} esta semana · </span>}
              {meToca.length} {todoEquipo ? "en el equipo" : "contigo"}
            </>
          ) : (
            "Nada pendiente de tu lado."
          )}
          {abiertas.length > 0 && ` · ${abiertas.reduce((n, a) => n + a.abiertos.length, 0)} correcciones abiertas`}
        </p>
        </div>
        {puedeVerTodo && (
          <div className="inline-flex rounded-xl border border-border bg-card p-1" role="radiogroup" aria-label="Qué materiales ver">
            {([[false, "Míos", User], [true, "Todo el equipo", Users]] as const).map(([v, t, Ico]) => (
              <button key={t} type="button" role="radio" aria-checked={todoEquipo === v} onClick={() => setTodoEquipo(v)} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", todoEquipo === v ? "bg-[#0E1E2A] text-white" : "text-muted-foreground hover:text-foreground")}>
                <Ico className="h-3.5 w-3.5" /> {t}
              </button>
            ))}
          </div>
        )}
      </header>

      <TableroSemanal grupos={grupos} total={meToca.length} abiertosDe={abiertosDe} puedeSubir={can("uploadFiles")} onSubir={setSubirPara} onDone={data.reload} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] [&>*]:min-w-0">
        <Composicion
          pagina="interno.porEntregar"
          className="space-y-6"
          secciones={{
            esperando: (
          <EsperandoCliente materiales={mios} recordatorios={recordatorios} abrir={(id) => navigate(`/materials/${id}`)} mostrarCliente />
            ),
          }}
        />

        <aside>
          <Composicion
            pagina="interno.porEntregar.lateral"
            className="space-y-6"
            secciones={{ correcciones: <Correcciones abiertas={abiertas} />, calificaciones: <MisCalificaciones califs={califs} materiales={mios} /> }}
          />
        </aside>
      </div>

      {subirPara && <SubirVersion material={subirPara} onCerrar={() => setSubirPara(null)} onListo={data.reload} />}
    </div>
  );
}

function Correcciones({ abiertas }: { abiertas: { m: Material; abiertos: Punto[]; total: number }[] }) {
  return (
    <section aria-label="Correcciones abiertas">
      <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-foreground"><ListChecks className="h-4 w-4 text-[#E37439]" /> Correcciones abiertas</h2>
      {!abiertas.length ? (
        <p className="text-sm text-muted-foreground">Ninguna: todo lo que pidió el cliente está atendido.</p>
      ) : (
        <ul className="space-y-2">
          {abiertas.map(({ m, abiertos, total }) => (
            <li key={m.id}>
              <Link to={`/materials/${m.id}`} className="block rounded-xl border border-border bg-card px-3 py-2.5 hover:border-[#E37439]/50">
                <span className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{m.folio != null ? `#${m.folio} · ` : ""}{m.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{total - abiertos.length}/{total}</span>
                </span>
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-[#2E9E5B]" style={{ width: `${((total - abiertos.length) / total) * 100}%` }} /></span>
                <span className="mt-1.5 block truncate text-xs text-muted-foreground">Sigue: {abiertos[0].texto}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MisCalificaciones({ califs, materiales }: { califs: Calificacion[] | null; materiales: Material[] }) {
  if (!califs) return null;
  const prom = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => typeof x === "number");
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const general = prom(califs.map((c) => c.general));
  const nombre = (id: string) => materiales.find((m) => m.id === id);
  const recientes = [...califs].sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "")).slice(0, 3);
  return (
    <section aria-label="Calificaciones recibidas">
      <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-foreground"><Star className="h-4 w-4 text-[#C9961A]" /> Calificaciones de tus materiales</h2>
      {!califs.length ? (
        <p className="text-sm text-muted-foreground">Aún no hay calificaciones de clientes.</p>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-end gap-3">
            <span className="text-4xl font-bold leading-none tabular-nums text-foreground">{general!.toFixed(1)}</span>
            <span className="pb-1">
              <Estrellas valor={Math.round(general!)} etiqueta="Promedio" />
              <span className="block text-xs text-muted-foreground">{califs.length} {califs.length === 1 ? "calificación" : "calificaciones"}</span>
            </span>
          </div>
          <dl className="mt-3 space-y-1">
            {CRITERIOS.map((c) => {
              const p = prom(califs.map((x) => (x as any)[c.id]));
              return (
                <div key={c.id} className="flex items-center gap-2 text-xs">
                  <dt className="w-32 shrink-0 text-muted-foreground">{c.nombre}</dt>
                  <dd className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-[#F5C245]" style={{ width: `${p ? (p / 5) * 100 : 0}%` }} /></dd>
                  <span className="w-7 text-right tabular-nums text-foreground">{p ? p.toFixed(1) : "—"}</span>
                </div>
              );
            })}
          </dl>
          <ul className="mt-3 space-y-2 border-t border-border pt-3">
            {recientes.map((c) => {
              const m = nombre(c.material_id);
              return (
                <li key={c.material_id + c.por} className="text-xs">
                  <span className="flex items-center gap-2">
                    <Estrellas valor={c.general} etiqueta="Calificación" />
                    {m && <Link to={`/materials/${m.id}`} className="min-w-0 truncate font-semibold text-foreground hover:text-[#E37439]">{m.folio != null ? `#${m.folio}` : m.name}</Link>}
                  </span>
                  {c.comentario && <span className="mt-0.5 block text-muted-foreground">«{c.comentario}»</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

// Tablero de entregas por semana: cuatro columnas grandes, cada material con
// los días que le quedan (en color), qué sigue, su avance y los botones para
// subir versión, enviar al cliente o entregar.
function TableroSemanal({
  grupos,
  total,
  abiertosDe,
  puedeSubir,
  onSubir,
  onDone,
}: {
  grupos: Grupo[];
  total: number;
  abiertosDe: (id: string) => number;
  puedeSubir: boolean;
  onSubir: (m: Material) => void;
  onDone: () => void;
}) {
  const [entregando, setEntregando] = useState<string | null>(null);
  // Entregar pide un segundo clic («¿Confirmar entrega?») para no hacerlo por error.
  const [confirmar, setConfirmar] = useState<string | null>(null);
  useEffect(() => {
    if (!confirmar) return;
    const t = window.setTimeout(() => setConfirmar(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirmar]);
  const entregar = async (m: Material) => {
    if (confirmar !== m.id) return setConfirmar(m.id);
    setConfirmar(null);
    setEntregando(m.id);
    const r = await mutateChangeStatus(m.id, "implementado");
    setEntregando(null);
    if (r.error) return toast.error(r.error);
    toast.success("Material entregado.");
    onDone();
    abrirAviso({ tipo: "entregado", material: { ...m, status: "implementado" } as Material });
  };
  return (
    <section aria-label="Entregas por semana" className="space-y-3">
      {/* Barra resumen: cuánto hay en cada columna */}
      {total > 0 && (
        <div className="flex h-3 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          {grupos.map((g) => (g.materiales.length ? <span key={g.id} style={{ width: `${(g.materiales.length / total) * 100}%`, background: g.tono }} /> : null))}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {grupos.map((g) => (
          <div key={g.id} className="flex min-w-0 flex-col rounded-2xl border border-border bg-card/60">
            <div className="flex items-baseline justify-between gap-2 border-b border-border px-4 py-3" style={{ boxShadow: `inset 0 3px 0 ${g.tono}` }}>
              <h2 className="text-sm font-bold" style={{ color: g.tono }}>{g.titulo}</h2>
              <span className="text-2xl font-bold leading-none tabular-nums text-foreground">{g.materiales.length}</span>
            </div>
            <ul className="flex-1 space-y-2 p-2">
              {g.materiales.length === 0 && <li className="px-2 py-6 text-center text-xs text-muted-foreground">{g.id === "vencido" ? "Nada vencido." : "Sin entregas."}</li>}
              {g.materiales.map((m) => {
                const d = dias(m.fecha_comprometida);
                const ab = abiertosDe(m.id);
                const avance = Math.round(((STATUS_INDEX[m.status as MaterialStatus] ?? 0) / 12) * 100);
                const listoParaEntregar = m.status === "produccion" || m.status === "aprobado";
                return (
                  <li key={m.id} className="rounded-xl border border-border bg-card p-3 shadow-sm">
                    <div className="flex items-start gap-3">
                      <div className="w-12 shrink-0 rounded-lg py-1 text-center" style={{ background: `${g.tono}14` }}>
                        <span className="block text-lg font-bold leading-none tabular-nums" style={{ color: g.tono }}>{d == null ? "—" : Math.abs(d)}</span>
                        <span className="block text-[9px] font-semibold uppercase text-muted-foreground">{d == null ? "sin fecha" : d < 0 ? "días tarde" : d === 0 ? "hoy" : d === 1 ? "día" : "días"}</span>
                      </div>
                      <Link to={`/materials/${m.id}`} className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm font-semibold leading-snug text-foreground hover:text-[#E37439]">{m.folio != null ? `#${m.folio} · ` : ""}{m.name}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{m.client_name ?? ""}{m.fecha_comprometida ? ` · ${formatDate(m.fecha_comprometida)}` : ""}</span>
                      </Link>
                    </div>
                    <p className="mt-2 text-xs"><span className="text-muted-foreground">Sigue: </span><b className="font-semibold text-foreground">{SIGUE[m.status] ?? statusLabel(m.status as MaterialStatus)}</b></p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" title={`Avance ${avance}%`}><span className="block h-full rounded-full" style={{ width: `${avance}%`, background: g.tono }} /></div>
                    {ab > 0 && <span className="mt-2 inline-block rounded-full bg-[#E37439]/12 px-2 py-0.5 text-[11px] font-semibold text-[#C45B24]">{ab} {ab === 1 ? "corrección" : "correcciones"}</span>}
                    {puedeSubir && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {listoParaEntregar ? (
                          <button type="button" disabled={entregando === m.id} onClick={() => entregar(m)} className={cn("inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold text-white disabled:opacity-50", confirmar === m.id ? "bg-[#1E7D47] ring-2 ring-[#2E9E5B]/40" : "bg-[#2E9E5B] hover:bg-[#238048]")}>
                            <PackageCheck className="h-3.5 w-3.5" /> {confirmar === m.id ? "¿Confirmar entrega?" : "Entregar"}
                          </button>
                        ) : (
                          <>
                            <button type="button" onClick={() => onSubir(m)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-semibold text-foreground hover:border-[#E37439] hover:text-[#E37439]">
                              <Upload className="h-3.5 w-3.5" /> Subir
                            </button>
                            <EnviarAlCliente material={m} onDone={onDone} compacto />
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
