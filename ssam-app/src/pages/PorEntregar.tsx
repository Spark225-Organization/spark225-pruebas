// «Por entregar» (Bloque 5): lo que le toca a cada interno, sea cual sea su rol.
// Lo suyo por urgencia (vencido, esta semana, después) con qué sigue; lo que
// espera al cliente; las correcciones del cliente que siguen abiertas; y las
// calificaciones que recibieron sus materiales. Subir y enviar sin salir de aquí.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Upload, Star, ListChecks } from "lucide-react";
import { useOperacion } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import { usePulso } from "@/lib/pulso";
import { supabase } from "@/lib/supabase";
import type { Material } from "@/lib/api-types";
import { statusLabel, dependeDe, formatDate, type MaterialStatus } from "@/lib/statusModel";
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

  const mios = useMemo(
    () => data.materials.filter((m) => !data.demoIds.has(m.id) && m.responsible_id === user?.id),
    [data.materials, data.demoIds, user?.id],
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
  const grupos: Grupo[] = [
    { id: "vencido", titulo: "Vencido", tono: "text-[#B23A3A]", materiales: conDias.filter((x) => x.d != null && x.d < 0).map((x) => x.m) },
    { id: "semana", titulo: "Esta semana", tono: "text-[#8A6200]", materiales: conDias.filter((x) => x.d != null && x.d >= 0 && x.d <= 7).map((x) => x.m) },
    { id: "despues", titulo: "Después", tono: "text-muted-foreground", materiales: conDias.filter((x) => x.d == null || x.d > 7).map((x) => x.m) },
  ];
  const vencidos = grupos[0].materiales.length;
  const semana = grupos[1].materiales.length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Por entregar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {meToca.length ? (
            <>
              {vencidos > 0 && <span className="font-semibold text-[#B23A3A]">{vencidos} {vencidos === 1 ? "vencido" : "vencidos"} · </span>}
              {semana > 0 && <span className="font-semibold text-foreground">{semana} esta semana · </span>}
              {meToca.length} contigo
            </>
          ) : (
            "Nada pendiente de tu lado."
          )}
          {abiertas.length > 0 && ` · ${abiertas.reduce((n, a) => n + a.abiertos.length, 0)} correcciones abiertas`}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] [&>*]:min-w-0">
        <Composicion
          pagina="interno.porEntregar"
          className="space-y-6"
          secciones={{
            lista: (
              <>
          {meToca.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No tienes materiales esperando trabajo tuyo.</p>
          ) : (
            grupos.filter((g) => g.materiales.length).map((g) => (
              <section key={g.id} aria-label={g.titulo}>
                <h2 className={cn("mb-2 text-xs font-bold uppercase tracking-wider", g.tono)}>{g.titulo} <span className="font-normal tabular-nums">· {g.materiales.length}</span></h2>
                <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                  {g.materiales.map((m) => {
                    const d = dias(m.fecha_comprometida);
                    const ab = abiertosDe(m.id);
                    return (
                      <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                        <div className="w-14 shrink-0 text-center">
                          <span className={cn("block text-xl font-bold leading-none tabular-nums", d != null && d < 0 ? "text-[#B23A3A]" : "text-foreground")}>{d == null ? "—" : Math.abs(d)}</span>
                          <span className="block text-[10px] text-muted-foreground">{d == null ? "sin fecha" : d < 0 ? "días tarde" : d === 0 ? "hoy" : "días"}</span>
                        </div>
                        <Link to={`/materials/${m.id}`} className="min-w-[12rem] flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground hover:text-[#E37439]">{m.folio != null ? `#${m.folio} · ` : ""}{m.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            <b className="font-semibold text-foreground/80">{SIGUE[m.status] ?? statusLabel(m.status as MaterialStatus)}</b>
                            {m.client_name ? ` · ${m.client_name}` : ""}
                            {m.fecha_comprometida ? ` · ${formatDate(m.fecha_comprometida)}` : ""}
                          </span>
                        </Link>
                        {ab > 0 && <span className="shrink-0 rounded-full bg-[#E37439]/12 px-2 py-0.5 text-[11px] font-semibold text-[#C45B24]">{ab} {ab === 1 ? "corrección" : "correcciones"}</span>}
                        {can("uploadFiles") && <span className="flex shrink-0 items-center gap-1">
                          <button type="button" onClick={() => setSubirPara(m)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:border-[#E37439] hover:text-[#E37439]">
                            <Upload className="h-3.5 w-3.5" /> Subir versión
                          </button>
                          <EnviarAlCliente material={m} onDone={data.reload} compacto />
                        </span>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
              </>
            ),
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
