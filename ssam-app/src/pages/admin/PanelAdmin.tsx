// Panel de administrador del SSAM. Bloque 1: bitácora. Bloque 2: personas y
// accesos y la revisión mensual. Bloque 3: materiales (atorados, en grupo,
// decisiones y papelera), solicitudes, anuncio y mantenimiento.
import { lazy, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ScrollText, Users, Layers, Inbox, Settings2, HeartPulse, CalendarCheck, Megaphone, UserRoundCheck, ChartNoAxesColumn } from "lucide-react";
import { toast } from "sonner";
import { Bitacora } from "@/components/poderes/Bitacora";
import { supabase } from "@/lib/supabase";
import { usePoderes } from "@/lib/poderes";
import { usePulso } from "@/lib/pulso";
import { grupoDe, type Perfil } from "@/lib/personas";
import { cn } from "@/lib/utils";

const PersonasAccesos = lazy(() => import("./PersonasAccesos"));
const AsignacionRapida = lazy(() => import("./AsignacionRapida"));
const MaterialesAdmin = lazy(() => import("./MaterialesAdmin"));
const SolicitudesAdmin = lazy(() => import("./SolicitudesAdmin"));
const AvisosAdmin = lazy(() => import("./AvisosAdmin"));
const ConfigAdmin = lazy(() => import("./ConfigAdmin"));
const SaludAdmin = lazy(() => import("./SaludAdmin"));
const ProyectosAdmin = lazy(() => import("./ProyectosAdmin"));
const DIAS_REVISION = 30;

/** Recordatorio mensual: revisar quién tiene acceso y poderes (queda en la bitácora). */
function RevisionAccesos({ irA }: { irA: (s: string) => void }) {
  const { registrar } = usePoderes();
  const pulso = usePulso();
  const [estado, setEstado] = useState<{ ultima: string | null; poderes: number; suspendidos: number; pendientes: number; contactos: number } | null>(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const [a, p] = await Promise.all([
        (supabase.from("auditoria") as any).select("*").eq("accion", "revision_accesos"),
        supabase.from("profiles").select("*"),
      ]);
      const per = (p.data ?? []) as Perfil[];
      const ultima = ((a.data ?? []) as { at?: string; created_at?: string }[]).map((x) => x.at ?? x.created_at ?? "").sort().pop() ?? null;
      if (vivo)
        setEstado({
          ultima,
          poderes: per.filter((x) => x.poderes?.length).length,
          suspendidos: per.filter((x) => x.suspendido).length,
          pendientes: per.filter((x) => grupoDe(x) === "pendientes").length,
          contactos: per.filter((x) => grupoDe(x) === "clientes").length,
        });
    })();
    return () => { vivo = false; };
  }, [pulso]);
  if (!estado) return null;
  const dias = estado.ultima ? Math.floor((Date.now() - new Date(estado.ultima).getTime()) / 86400000) : null;
  if (dias !== null && dias < DIAS_REVISION) return null;
  const marcar = async () => {
    const e = await registrar({ accion: "revision_accesos", despues: { poderes: estado.poderes, suspendidos: estado.suspendidos, pendientes: estado.pendientes, contactos: estado.contactos } });
    if (e) toast.error(e);
    else toast.success("Revisión registrada. El próximo aviso sale en 30 días.");
  };
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#F5C245]/60 bg-[#F5C245]/10 px-4 py-3">
      <CalendarCheck className="h-5 w-5 shrink-0 text-[#B5840A]" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-foreground">Revisión mensual de accesos{dias !== null ? ` · hace ${dias} días` : ""}</p>
        <p className="text-xs text-muted-foreground">
          {estado.poderes} con poderes · {estado.contactos} contactos de cliente · {estado.suspendidos} suspendidos ·{" "}
          {estado.pendientes ? <button type="button" onClick={() => irA("personas")} className="font-semibold text-[#E37439] hover:underline">{estado.pendientes} pendientes</button> : "0 pendientes"}
        </p>
      </div>
      <button type="button" onClick={() => irA("personas")} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-[#F5C245]/25">Revisar</button>
      <button type="button" onClick={marcar} className="rounded-lg bg-[#0E1E2A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#1B2D3C] dark:bg-white dark:text-[#0E1E2A]">Marcar como revisado</button>
    </div>
  );
}

const SECCIONES = [
  { id: "asignar", nombre: "Asignación rápida", icono: UserRoundCheck, bloque: null },
  { id: "personas", nombre: "Personas y accesos", icono: Users, bloque: null },
  { id: "proyectos", nombre: "Proyecto del cliente", icono: ChartNoAxesColumn, bloque: null },
  { id: "bitacora", nombre: "Bitácora", icono: ScrollText, bloque: null },
  { id: "materiales", nombre: "Materiales y papelera", icono: Layers, bloque: null },
  { id: "solicitudes", nombre: "Solicitudes", icono: Inbox, bloque: null },
  { id: "avisos", nombre: "Anuncio y mantenimiento", icono: Megaphone, bloque: null },
  { id: "configuracion", nombre: "Configuración", icono: Settings2, bloque: null },
  { id: "salud", nombre: "Salud", icono: HeartPulse, bloque: null },
] as const;

export default function PanelAdmin() {
  const [sec, setSec] = useState<string>("personas");
  // ?alta=1 (botón «Registrar cliente» del encabezado) abre Personas y accesos.
  const [params] = useSearchParams();
  const alta = params.get("alta");
  // ?asignar=1 (enlace para Dirección) abre el cuestionario de asignación.
  const asignar = params.get("asignar");
  useEffect(() => { if (alta) setSec("personas"); }, [alta]);
  useEffect(() => { if (asignar) setSec("asignar"); }, [asignar]);
  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#E37439]">Modo administrador</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Panel de administrador</h1>
      </header>
      <RevisionAccesos irA={setSec} />
      <div className="grid gap-6 md:grid-cols-[210px_1fr]">
        <nav aria-label="Secciones del panel" className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:flex-col md:overflow-visible md:px-0">
          {SECCIONES.map((s) => {
            const lista = s.bloque === null;
            const on = sec === s.id;
            return (
              <button
                key={s.id}
                type="button"
                disabled={!lista}
                onClick={() => setSec(s.id)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                  on ? "bg-[#0E1E2A] font-semibold text-white dark:bg-white/10" : lista ? "text-foreground hover:bg-muted" : "cursor-not-allowed text-muted-foreground",
                )}
              >
                <s.icono className={cn("h-4 w-4 shrink-0", on && "text-[#F5C245]")} />
                <span className="flex-1 whitespace-nowrap">{s.nombre}</span>
                {!lista && <span className="rounded-full bg-muted px-1.5 text-[10px] font-semibold tabular-nums text-muted-foreground">B{s.bloque}</span>}
              </button>
            );
          })}
        </nav>
        <div className="min-w-0">
          {sec === "bitacora" && <Bitacora />}
          <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
            {sec === "asignar" && <AsignacionRapida />}
            {sec === "personas" && <PersonasAccesos />}
            {sec === "proyectos" && <ProyectosAdmin />}
            {sec === "materiales" && <MaterialesAdmin />}
            {sec === "solicitudes" && <SolicitudesAdmin />}
            {sec === "avisos" && <AvisosAdmin />}
            {sec === "configuracion" && <ConfigAdmin />}
            {sec === "salud" && <SaludAdmin irA={setSec} />}
          </Suspense>
        </div>
      </div>
    </div>
  );
}
