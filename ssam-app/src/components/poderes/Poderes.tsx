// Interruptores de poderes, franja del modo activo y aviso para quien entra sin
// poder (Bloque 1). Misma lógica que el Portal de colaboradores.
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck, Wand2, X, ArrowRight, Lock } from "lucide-react";
import { MODOS, usePoderes, type Poder } from "@/lib/poderes";
import { cn } from "@/lib/utils";

const ICONO: Record<Poder, typeof ShieldCheck> = { administrador: ShieldCheck, programador: Wand2 };

/** Opciones visibles para entrar o salir de cada modo. Solo aparecen si tienes el poder. */
export function Interruptores({ tono = "oscuro", alElegir }: { tono?: "oscuro" | "claro"; alElegir?: () => void }) {
  const { tiene, modo, activar, salir } = usePoderes();
  const navigate = useNavigate();
  const lista = (["administrador", "programador"] as Poder[]).filter(tiene);
  if (!lista.length) return null;
  return (
    <div className="space-y-1" aria-label="Poderes">
      {lista.map((p) => {
        const Ico = ICONO[p];
        const on = modo === p;
        return (
          <button
            key={p}
            type="button"
            aria-pressed={on}
            onClick={async () => {
              alElegir?.();
              if (on) {
                await salir();
                navigate("/");
                return;
              }
              await activar(p);
              navigate(MODOS[p].ruta);
            }}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C245]",
              tono === "oscuro"
                ? on
                  ? "bg-[#F5C245] text-[#0E1E2A]"
                  : "text-[#D6DAE0] hover:bg-[#142433] hover:text-white"
                : on
                  ? "bg-[#0E1E2A] text-white"
                  : "text-[#0E1E2A] hover:bg-[#F3F4F6]",
            )}
          >
            <Ico className={cn("h-4 w-4 shrink-0", !on && "text-[#F5C245]", !on && tono === "claro" && "text-[#E37439]")} />
            <span className="flex-1">{on ? `Salir del ${MODOS[p].nombre.toLowerCase()}` : MODOS[p].activar}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Franja arriba mientras un modo está activo, con «Salir». */
export function FranjaModo() {
  const { modo, salir } = usePoderes();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (!modo) return null;
  const m = MODOS[modo];
  const Ico = ICONO[modo];
  const admin = modo === "administrador";
  return (
    <div
      role="status"
      className={cn(
        "flex h-10 shrink-0 items-center gap-3 px-4 text-[13px] md:px-6",
        admin ? "bg-gradient-to-r from-[#F5C245] to-[#E47739] text-[#0E1E2A]" : "bg-[#0E1E2A] text-white",
      )}
    >
      <Ico className={cn("h-4 w-4 shrink-0", !admin && "text-[#F5C245]")} />
      <b className="shrink-0">{m.nombre}</b>
      <span className={cn("hidden truncate sm:inline", admin ? "text-[#0E1E2A]/75" : "text-white/65")}>{m.franja}</span>
      <span className="flex-1" />
      {!pathname.startsWith(m.ruta) && (
        <Link to={m.ruta} className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", admin ? "hover:bg-white/30" : "hover:bg-white/10")}>
          {admin ? "Panel" : "Editor"} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
      <button
        type="button"
        onClick={async () => {
          const ruta = MODOS[modo].ruta;
          await salir();
          if (pathname.startsWith(ruta)) navigate("/");
        }}
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold",
          admin ? "bg-[#0E1E2A] text-white hover:bg-[#1B2D3C]" : "bg-[#F5C245] text-[#0E1E2A] hover:bg-[#F7CF6A]",
        )}
      >
        <X className="h-3.5 w-3.5" /> Salir
      </button>
    </div>
  );
}

/** Lo que ve quien entra por la dirección a /admin o /programador sin el poder. */
export function SinPoder({ poder }: { poder: Poder }) {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-md flex-col items-center justify-center gap-3 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0E1E2A]/6 text-[#4E5964] dark:bg-white/10 dark:text-white/70">
        <Lock className="h-6 w-6" />
      </span>
      <h1 className="text-xl font-bold text-foreground">Esta sección necesita poder de {poder}</h1>
      <p className="text-sm text-muted-foreground">Tu rol de trabajo no cambia. Si crees que lo necesitas, pídelo a quien administra el SSAM.</p>
      <Link to="/" className="mt-2 rounded-xl bg-[#E37439] px-4 py-2 text-sm font-semibold text-white hover:bg-[#C45B24]">Volver al inicio</Link>
    </div>
  );
}
