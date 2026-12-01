// Modo programador del SSAM (Bloque 1: cimientos). El editor llega por partes:
// textos y reglas (Bloque 7), menú, tema y marca (8), bloques y páginas (9).
// Todo se guardará como configuración en la base, nunca en el código.
import { Type, SlidersHorizontal, PanelsTopLeft, LayoutGrid } from "lucide-react";
import { Bitacora } from "@/components/poderes/Bitacora";

const PARTES = [
  { icono: Type, nombre: "Textos", detalle: "Avisos y correos al cliente, con variables", bloque: 7 },
  { icono: SlidersHorizontal, nombre: "Reglas", detalle: "Plazos, recordatorios, atorados, riesgo, calificación", bloque: 7 },
  { icono: PanelsTopLeft, nombre: "Menú, tema y marca", detalle: "Interno y portal del cliente", bloque: 8 },
  { icono: LayoutGrid, nombre: "Bloques y páginas", detalle: "Inicio, ficha y páginas nuevas", bloque: 9 },
];

export default function PanelProgramador() {
  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#E37439]">Modo programador</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Editor del SSAM</h1>
        <p className="mt-1 text-sm text-muted-foreground">Borrador → vista previa → Publicar. Cada publicación queda como versión.</p>
      </header>
      <ol className="mb-8 divide-y divide-border rounded-xl border border-border bg-card">
        {PARTES.map((p) => (
          <li key={p.nombre} className="flex items-center gap-3 px-4 py-3">
            <p.icono className="h-4 w-4 shrink-0 text-[#E37439]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">{p.nombre}</p>
              <p className="truncate text-xs text-muted-foreground">{p.detalle}</p>
            </div>
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Bloque {p.bloque}</span>
          </li>
        ))}
      </ol>
      <Bitacora titulo="Actividad del modo programador" soloAcciones={["entrar_modo", "salir_modo"]} />
    </div>
  );
}
