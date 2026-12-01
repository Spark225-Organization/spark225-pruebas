// Página hecha en el modo programador (Bloque 9), en /p/<slug>. Las de «equipo»
// solo las ven internos; las de «clientes», los clientes (y el equipo, para revisar).
// Sus bloques consultan con la sesión de quien mira (RLS), igual que en el resto del SSAM.
import { useParams, Link } from "react-router-dom";
import { useConfigActiva } from "@/lib/config";
import { paginasPropias, bloqueDe } from "@/lib/configBase";
import { useAuth } from "@/lib/auth";
import { BloqueVista } from "@/components/Composicion";

export default function PaginaPropia() {
  useConfigActiva();
  const { slug } = useParams();
  const { user } = useAuth();
  const p = paginasPropias().find((x) => x.slug === slug);
  const cliente = user?.role === "client";
  if (!p || (cliente && p.audiencia !== "clientes"))
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-3 text-center">
        <h1 className="text-xl font-bold text-foreground">Esta página no existe</h1>
        <Link to={cliente ? "/portal" : "/"} className="text-sm font-semibold text-[#E37439] hover:underline">Volver al inicio</Link>
      </div>
    );
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <h1 className="text-3xl font-bold tracking-tight text-[#0E1E2A] dark:text-foreground">{p.titulo}</h1>
      {p.bloques.map((id) => {
        const b = bloqueDe(id);
        return b ? <BloqueVista key={id} bloque={b} /> : null;
      })}
      {!p.bloques.length && <p className="text-sm text-muted-foreground">Esta página aún no tiene contenido.</p>}
    </div>
  );
}
