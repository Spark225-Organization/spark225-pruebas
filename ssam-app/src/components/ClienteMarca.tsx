// Identidad del cliente activo: logotipo y nombre del laboratorio.
// Va en el encabezado del portal del cliente y en las vistas internas
// filtradas por cliente (?cliente=…), para saber de inmediato en qué cliente
// se está trabajando. El logotipo se carga en Catálogos › Clientes; si no hay,
// se usa el del co-branding del modo programador o las iniciales.
import { useOperacion } from "@/data/operacion";
import { marcaDe } from "@/lib/configBase";
import { cn } from "@/lib/utils";

export function logoDeCliente(c: { id: string; logo_url?: string | null } | null | undefined): string | null {
  if (!c) return null;
  if (c.logo_url) return c.logo_url;
  const m = marcaDe(c.id);
  return m?.activo && m.logo ? m.logo : null;
}

export function ClienteMarca({
  clientId,
  claro = false,
  compacto = false,
  className,
}: {
  clientId: string | null | undefined;
  /** Sobre fondo oscuro. */
  claro?: boolean;
  /** Solo logotipo (o iniciales) y nombre corto. */
  compacto?: boolean;
  className?: string;
}) {
  const data = useOperacion();
  const c = clientId ? data.clientById[clientId] : null;
  if (!c) return null;
  const logo = logoDeCliente(c);
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)} title={c.name}>
      {logo ? (
        <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-white", compacto ? "h-7 w-12 p-0.5" : "h-9 w-16 p-1", !claro && "ring-1 ring-[#E3E6EA]")}>
          <img src={logo} alt={`Logotipo de ${c.name}`} className="max-h-full max-w-full object-contain" />
        </span>
      ) : (
        <span className={cn("flex shrink-0 items-center justify-center rounded-md text-[11px] font-bold", compacto ? "h-7 w-7" : "h-9 w-9", claro ? "bg-white/15 text-white" : "bg-[#0E1E2A] text-white")}>
          {c.name.substring(0, 2).toUpperCase()}
        </span>
      )}
      <span className="min-w-0">
        {!compacto && <span className={cn("block text-[10px] font-semibold uppercase tracking-wider", claro ? "text-white/60" : "text-[#7A8590]")}>Cliente</span>}
        <span className={cn("block truncate text-sm font-bold leading-tight", claro ? "text-white" : "text-[#0E1E2A]")}>{c.name}</span>
      </span>
    </span>
  );
}
