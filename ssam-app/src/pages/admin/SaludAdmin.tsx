// Panel de administrador › Salud (Bloque 6): lo que necesita atención primero
// y luego el estado de la operación, archivos, personas y avisos.
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Mail } from "lucide-react";
import { usePulso } from "@/lib/pulso";
import { salud, type Salud } from "@/lib/configAdmin";
import { cn } from "@/lib/utils";

const mb = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(1)} MB`);

export default function SaludAdmin({ irA }: { irA: (s: string) => void }) {
  const pulso = usePulso();
  const [d, setD] = useState<{ s: Salud | null; error: string | null } | null>(null);
  useEffect(() => { salud().then(setD); }, [pulso]);
  if (!d) return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  if (!d.s) return <p className="rounded-xl bg-[#D64545]/10 px-4 py-3 text-sm text-[#B23A3A]">{d.error ?? "No se pudo leer la salud."}</p>;
  const s = d.s;
  const atender = [
    s.sin_responsable > 0 && { t: `${s.sin_responsable} ${s.sin_responsable === 1 ? "material activo sin responsable" : "materiales activos sin responsable"}`, ir: "materiales" },
    s.responsable_suspendido > 0 && { t: `${s.responsable_suspendido} con responsable suspendido`, ir: "personas" },
    s.pendientes + s.invitaciones > 0 && { t: `${s.pendientes} ${s.pendientes === 1 ? "persona espera" : "personas esperan"} acceso · ${s.invitaciones} invitaciones sin aceptar`, ir: "personas" },
    s.solicitudes_nuevas > 0 && { t: `${s.solicitudes_nuevas} ${s.solicitudes_nuevas === 1 ? "solicitud nueva" : "solicitudes nuevas"} de clientes`, ir: "solicitudes" },
    s.vencidos > 0 && { t: `${s.vencidos} materiales con fecha comprometida vencida`, ir: "materiales" },
  ].filter(Boolean) as { t: string; ir: string }[];

  const Grupo = ({ titulo, filas }: { titulo: string; filas: [string, string | number, boolean?][] }) => (
    <div>
      <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">{titulo}</h3>
      <dl className="divide-y divide-border rounded-xl border border-border bg-card">
        {filas.map(([k, v, alerta]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 px-4 py-2.5">
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className={cn("text-sm font-semibold tabular-nums", alerta ? "text-[#B23A3A]" : "text-foreground")}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );

  return (
    <section aria-label="Salud" className="space-y-6">
      <div className={cn("rounded-2xl border p-5", atender.length ? "border-[#E37439]/40 bg-[#E37439]/[0.05]" : "border-[#2E9E5B]/30 bg-[#2E9E5B]/[0.05]")}>
        <p className="flex items-center gap-2 text-lg font-bold text-foreground">
          {atender.length ? <AlertTriangle className="h-5 w-5 text-[#E37439]" /> : <CheckCircle2 className="h-5 w-5 text-[#2E9E5B]" />}
          {atender.length ? `${atender.length} ${atender.length === 1 ? "cosa que atender" : "cosas que atender"}` : "Todo en orden"}
        </p>
        {atender.length > 0 && (
          <ul className="mt-2 space-y-1">
            {atender.map((a) => (
              <li key={a.t}><button type="button" onClick={() => irA(a.ir)} className="text-left text-sm text-foreground underline-offset-2 hover:text-[#E37439] hover:underline">{a.t}</button></li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Grupo titulo="Operación" filas={[["Materiales activos", s.materiales_activos], ["Con fecha vencida", s.vencidos, s.vencidos > 0], ["Sin responsable", s.sin_responsable, s.sin_responsable > 0], ["Solicitudes nuevas", s.solicitudes_nuevas]]} />
        <Grupo titulo="Archivos" filas={[["Versiones guardadas", s.versiones], ["Espacio usado", mb(s.bytes)], ["En la papelera", s.en_papelera]]} />
        <Grupo titulo="Personas" filas={[["Con acceso", s.personas_activas], ["Suspendidas", s.suspendidas], ["Esperan acceso", s.pendientes, s.pendientes > 0], ["Invitaciones sin aceptar", s.invitaciones]]} />
        <div>
          <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">Avisos</h3>
          <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" /> Correo: <b>{s.correo === "sin_configurar" ? "sin configurar" : s.correo}</b></p>
            <p className="mt-1 text-xs text-muted-foreground">Los avisos llegan dentro del SSAM. Los correos enviados y fallidos se verán aquí cuando se defina el remitente.</p>
            <p className="mt-3 text-xs text-muted-foreground">Última acción con poderes: {s.ultima_actividad ? new Date(s.ultima_actividad).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
