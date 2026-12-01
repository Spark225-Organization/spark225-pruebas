// Panel de administrador del SSAM (Bloque 1: cimientos). Por ahora tiene la
// bitácora; las demás secciones llegan en los bloques siguientes del plan.
import { useState } from "react";
import { ScrollText, Users, Layers, Inbox, Settings2, HeartPulse } from "lucide-react";
import { Bitacora } from "@/components/poderes/Bitacora";
import { cn } from "@/lib/utils";

const SECCIONES = [
  { id: "bitacora", nombre: "Bitácora", icono: ScrollText, bloque: null },
  { id: "personas", nombre: "Personas y accesos", icono: Users, bloque: 2 },
  { id: "materiales", nombre: "Materiales y papelera", icono: Layers, bloque: 3 },
  { id: "solicitudes", nombre: "Solicitudes", icono: Inbox, bloque: 3 },
  { id: "configuracion", nombre: "Configuración", icono: Settings2, bloque: 6 },
  { id: "salud", nombre: "Salud", icono: HeartPulse, bloque: 6 },
] as const;

export default function PanelAdmin() {
  const [sec, setSec] = useState<string>("bitacora");
  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#E37439]">Modo administrador</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Panel de administrador</h1>
      </header>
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
        <div className="min-w-0">{sec === "bitacora" && <Bitacora />}</div>
      </div>
    </div>
  );
}
