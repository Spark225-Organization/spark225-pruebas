// Composición de pantallas y bloques propios (Bloque 9). Cada pantalla pasa sus
// secciones del código; el modo programador decide el orden, qué se oculta, para
// qué roles y dónde van los bloques propios. Las listas y contadores consultan
// con la sesión de quien mira: la base (RLS) decide qué puede ver, así que un
// bloque nunca muestra materiales de otro cliente.
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { useConfigActiva } from "@/lib/config";
import { composicionDe, bloqueDe, embebidoPermitido, type Bloque, type FiltroMateriales } from "@/lib/configBase";
import { useAuth } from "@/lib/auth";
import { usePulso } from "@/lib/pulso";
import { supabase } from "@/lib/supabase";
import { momento } from "@/lib/portalModelo";
import { formatDate } from "@/lib/statusModel";
import { cn } from "@/lib/utils";

export function Composicion({ pagina, secciones, className }: { pagina: string; secciones: Record<string, ReactNode>; className?: string }) {
  useConfigActiva();
  const { user } = useAuth();
  const rol = user?.role;
  return (
    <div className={className}>
      {composicionDe(pagina).map((e) => {
        if (e.oculto) return null;
        if (e.roles?.length && rol && rol !== "client" && !e.roles.includes(rol as any)) return null;
        if (e.id.startsWith("b-")) {
          const b = bloqueDe(e.id);
          return b ? <BloqueVista key={e.id} bloque={b} /> : null;
        }
        return <Fragment key={e.id}>{secciones[e.id] ?? null}</Fragment>;
      })}
    </div>
  );
}

const marco = "rounded-2xl border border-[#E3E6EA] bg-white p-5 dark:border-border dark:bg-card";

export function BloqueVista({ bloque: b }: { bloque: Bloque }) {
  if (b.tipo === "texto")
    return (
      <section className={marco} aria-label={b.titulo || "Texto"}>
        {b.titulo && <h2 className="mb-1.5 text-sm font-bold text-[#0E1E2A] dark:text-foreground">{b.titulo}</h2>}
        <p className="whitespace-pre-line text-sm leading-relaxed text-[#4E5964] dark:text-muted-foreground">{b.texto}</p>
      </section>
    );
  if (b.tipo === "enlaces")
    return (
      <section className={marco} aria-label={b.titulo || "Enlaces"}>
        {b.titulo && <h2 className="mb-2 text-sm font-bold text-[#0E1E2A] dark:text-foreground">{b.titulo}</h2>}
        <ul className="flex flex-wrap gap-2">
          {(b.enlaces ?? []).map((e) => (
            <li key={e.url}>
              <a href={e.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E6EA] px-3 py-1.5 text-sm font-medium text-[#0E1E2A] hover:border-[#E37439] hover:text-[#E37439] dark:border-border dark:text-foreground">
                {e.etiqueta} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    );
  if (b.tipo === "embebido")
    return (
      <section className={cn(marco, "p-0")} aria-label={b.titulo || "Contenido embebido"}>
        {b.titulo && <h2 className="px-5 pb-2 pt-4 text-sm font-bold text-[#0E1E2A] dark:text-foreground">{b.titulo}</h2>}
        {embebidoPermitido(b.url) ? (
          <iframe src={b.url} title={b.titulo || "Contenido embebido"} style={{ height: b.alto ?? 420 }} className="w-full rounded-b-2xl border-0" sandbox="allow-scripts allow-same-origin allow-popups allow-presentation" referrerPolicy="no-referrer" loading="lazy" />
        ) : (
          <p className="px-5 pb-4 text-sm text-muted-foreground">Dirección no permitida para embeber.</p>
        )}
      </section>
    );
  return <BloqueMateriales bloque={b} />;
}

type MaterialMin = { id: string; folio: number | null; titulo: string; status: string; responsable_principal_id: string | null; fecha_comprometida: string | null; paquete_final_entregado_at?: string | null; codigos_registrados_at?: string | null };
const hoyISO = () => new Date().toISOString().slice(0, 10);
function cumple(m: MaterialMin, f: FiltroMateriales, yo?: string) {
  if (f.soloMios && m.responsable_principal_id !== yo) return false;
  if (["implementado", "archivado"].includes(m.status) && f.grupo !== "entregado") return false;
  const mo = momento(m as any);
  if (f.grupo === "revisar") return mo === "revisar";
  if (f.grupo === "desarrollo") return mo === "desarrollo";
  if (f.grupo === "aprobado") return mo === "aprobado" || mo === "producir";
  if (f.grupo === "entregado") return mo === "entregado";
  if (f.grupo === "vencidos") return !!m.fecha_comprometida && m.fecha_comprometida < hoyISO() && mo !== "entregado";
  return true;
}
const NOMBRE_GRUPO: Record<FiltroMateriales["grupo"], string> = { todos: "activos", revisar: "por revisar", desarrollo: "en desarrollo", aprobado: "aprobados", entregado: "entregados", vencidos: "vencidos" };

/** Abre un material: en el portal del cliente, su ficha; para el equipo, el detalle. */
export const EVENTO_ABRIR = "ssam-abrir-material";

function BloqueMateriales({ bloque: b }: { bloque: Bloque }) {
  const { user } = useAuth();
  const pulso = usePulso();
  const [ms, setMs] = useState<MaterialMin[] | null>(null);
  const f = b.filtro ?? { grupo: "todos" };
  const cliente = user?.role === "client";
  useEffect(() => {
    let vivo = true;
    (supabase.from("materials") as any)
      .select("id, folio, titulo, status, responsable_principal_id, fecha_comprometida, paquete_final_entregado_at, codigos_registrados_at")
      .then(({ data }: any) => vivo && setMs(((data ?? []) as MaterialMin[]).filter((m) => cumple(m, { ...f, soloMios: !cliente && f.soloMios }, user?.id))));
    return () => { vivo = false; };
  }, [pulso, JSON.stringify(f), user?.id]);
  if (!ms) return <div className={cn(marco, "h-24 animate-pulse")} />;
  if (b.tipo === "contador")
    return (
      <section className={cn(marco, "flex items-end gap-3")} aria-label={b.titulo || "Contador"}>
        <span className="text-4xl font-bold leading-none tabular-nums text-[#0E1E2A] dark:text-foreground">{ms.length}</span>
        <span className="pb-0.5 text-sm text-[#4E5964] dark:text-muted-foreground">{b.titulo || `materiales ${NOMBRE_GRUPO[f.grupo]}`}</span>
      </section>
    );
  const lista = [...ms].sort((a, z) => (a.fecha_comprometida ?? "9").localeCompare(z.fecha_comprometida ?? "9")).slice(0, f.max ?? 5);
  return (
    <section className={marco} aria-label={b.titulo || "Lista de materiales"}>
      <h2 className="mb-2 text-sm font-bold text-[#0E1E2A] dark:text-foreground">{b.titulo || `Materiales ${NOMBRE_GRUPO[f.grupo]}`} <span className="font-normal tabular-nums text-muted-foreground">· {ms.length}</span></h2>
      {!lista.length ? (
        <p className="text-sm text-muted-foreground">Nada por ahora.</p>
      ) : (
        <ul className="divide-y divide-[#EEF0F2] dark:divide-border">
          {lista.map((m) => {
            const texto = (
              <>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#0E1E2A] dark:text-foreground">{m.folio ? `#${m.folio} · ` : ""}{m.titulo}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatDate(m.fecha_comprometida)}</span>
              </>
            );
            return (
              <li key={m.id}>
                {cliente ? (
                  <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(EVENTO_ABRIR, { detail: m.id }))} className="flex w-full items-center gap-3 py-2 text-left hover:text-[#E37439]">{texto}</button>
                ) : (
                  <Link to={`/materials/${m.id}`} className="flex items-center gap-3 py-2 hover:text-[#E37439]">{texto}</Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
