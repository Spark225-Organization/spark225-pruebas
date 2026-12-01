// Panel de administrador › Solicitudes (Bloque 3): lo que piden los clientes.
// Aceptar crea el material con el brief; pedir más información o rechazar
// llevan un texto que verá el cliente (su lado llega en el Bloque 4).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Inbox, Check, MessageCircleQuestion, XCircle, ArrowUpRight } from "lucide-react";
import { usePoderes } from "@/lib/poderes";
import { usePulso } from "@/lib/pulso";
import { cargarSolicitudes, aceptarSolicitud, responderSolicitud, ESTADO_SOLICITUD, type Solicitud } from "@/lib/operacionAdmin";
import { DialogoMotivo, Campo, campoClase } from "@/components/poderes/Dialogo";
import { cargarTipos, primeraEtapa, ETAPAS_FLUJO } from "@/lib/configAdmin";
import { cn } from "@/lib/utils";

type Datos = Awaited<ReturnType<typeof cargarSolicitudes>>;
const corto = (n: string | null | undefined) => (n ?? "").replace(/\s*\(.*\)\s*$/, "");
const fecha = (f: string | null | undefined) => (f ? new Date(f.length === 10 ? `${f}T12:00:00` : f).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "—");
const TONO: Record<Solicitud["estado"], string> = {
  nueva: "bg-[#E37439]/12 text-[#C45B24]",
  necesita_info: "bg-[#F5C245]/25 text-[#8A6200]",
  aceptada: "bg-[#2E9E5B]/12 text-[#1E7D47]",
  rechazada: "bg-muted text-muted-foreground",
};

export default function SolicitudesAdmin() {
  const { registrar } = usePoderes();
  const pulso = usePulso();
  const [d, setD] = useState<Datos | null>(null);
  const [abiertas, setAbiertas] = useState(true);
  const [selId, setSelId] = useState<string | null>(null);
  const [acc, setAcc] = useState<"aceptar" | "info" | "rechazar" | null>(null);

  useEffect(() => {
    let vivo = true;
    cargarSolicitudes().then((x) => vivo && setD(x));
    return () => { vivo = false; };
  }, [pulso]);
  if (!d) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;

  const lab = new Map(d.clientes.map((c) => [c.id, c.nombre]));
  const gente = new Map(d.personas.map((p) => [p.id, p.nombre]));
  const lista = d.solicitudes.filter((s) => (abiertas ? s.estado === "nueva" || s.estado === "necesita_info" : s.estado === "aceptada" || s.estado === "rechazada"));
  const sel = d.solicitudes.find((s) => s.id === selId) ?? lista[0] ?? null;
  const nuevas = d.solicitudes.filter((s) => s.estado === "nueva").length;

  return (
    <section aria-label="Solicitudes de clientes">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" className="flex rounded-xl bg-muted p-1">
          {[true, false].map((v) => (
            <button key={String(v)} role="tab" aria-selected={abiertas === v} onClick={() => { setAbiertas(v); setSelId(null); }} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold", abiertas === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {v ? "Por atender" : "Atendidas"}
              {v && nuevas > 0 && <span className="rounded-full bg-[#E37439] px-1.5 text-xs tabular-nums text-white">{nuevas}</span>}
            </button>
          ))}
        </div>
      </div>
      {d.sinTabla && <p className="mb-3 rounded-xl bg-[#F5C245]/15 px-4 py-3 text-sm text-[#8A6200]">La base aún no tiene la tabla de solicitudes (SQL 11).</p>}

      {!lista.length ? (
        <p className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <Inbox className="h-6 w-6" /> {abiertas ? "No hay solicitudes por atender." : "Aún no se ha atendido ninguna."}
        </p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ul className="divide-y divide-border self-start rounded-xl border border-border bg-card">
            {lista.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => setSelId(s.id)} aria-current={sel?.id === s.id ? "true" : undefined} className={cn("flex w-full flex-col gap-0.5 px-4 py-3 text-left hover:bg-muted/60", sel?.id === s.id && "bg-[#E37439]/[0.07]")}>
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.titulo}</span>
                    <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold", TONO[s.estado])}>{ESTADO_SOLICITUD[s.estado]}</span>
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{lab.get(s.cliente_id)} · {s.tipo_pieza} · {fecha(s.at ?? s.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>

          {sel && (
            <article className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{lab.get(sel.cliente_id)} · {corto(gente.get(sel.solicitado_por ?? ""))}</p>
              <h3 className="mt-1 text-xl font-bold leading-tight tracking-tight">{sel.titulo}</h3>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
                <Dato t="Pieza" v={sel.tipo_pieza} />
                <Dato t="Producto" v={d.productos.find((p) => p.id === sel.producto_id)?.nombre ?? "—"} />
                <Dato t="Indicación" v={d.indicaciones.find((i) => i.id === sel.indicacion_id)?.nombre ?? "—"} />
                <Dato t="La necesita" v={fecha(sel.fecha_deseada)} />
                <Dato t="Pedida" v={fecha(sel.at ?? sel.created_at)} />
                <Dato t="Referencias" v={sel.referencias?.length ? `${sel.referencias.length} archivos` : "ninguna"} />
              </dl>
              <p className="mt-4 whitespace-pre-line rounded-xl bg-muted/60 p-4 text-sm leading-relaxed">{sel.brief}</p>
              {sel.respuesta && <p className="mt-3 text-sm"><span className="font-semibold">Respuesta de Spark225:</span> <span className="text-muted-foreground">{sel.respuesta}</span></p>}
              {sel.material_id && (
                <Link to={`/materials/${sel.material_id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#E37439] hover:underline">Abrir el material <ArrowUpRight className="h-4 w-4" /></Link>
              )}
              {(sel.estado === "nueva" || sel.estado === "necesita_info") && (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                  <button type="button" onClick={() => setAcc("aceptar")} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#E37439] px-4 text-sm font-semibold text-white hover:bg-[#C45B24]"><Check className="h-4 w-4" /> Aceptar y crear material</button>
                  <button type="button" onClick={() => setAcc("info")} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-foreground hover:bg-muted"><MessageCircleQuestion className="h-4 w-4" /> Pedir más información</button>
                  <button type="button" onClick={() => setAcc("rechazar")} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#B23A3A] hover:bg-[#C43D3D]/10"><XCircle className="h-4 w-4" /> Rechazar</button>
                </div>
              )}
            </article>
          )}
        </div>
      )}

      {sel && acc === "aceptar" && <DialogoAceptar s={sel} d={d} onCerrar={() => setAcc(null)} registrar={registrar} />}
      {sel && (acc === "info" || acc === "rechazar") && (
        <DialogoMotivo
          titulo={acc === "info" ? "Pedir más información" : "Rechazar la solicitud"}
          detalle={`Este texto lo verá ${corto(gente.get(sel.solicitado_por ?? "")) || "el cliente"} en su portal.`}
          boton={acc === "info" ? "Enviar pregunta" : "Rechazar"}
          peligro={acc === "rechazar"}
          onCerrar={() => setAcc(null)}
          onConfirmar={async (texto) => {
            const e = await responderSolicitud(sel, acc === "info" ? "necesita_info" : "rechazada", texto, registrar);
            if (!e) toast.success(acc === "info" ? "Pregunta enviada" : "Solicitud rechazada");
            return e;
          }}
        />
      )}
    </section>
  );
}

function Dato({ t, v }: { t: string; v: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t}</dt>
      <dd className="truncate font-medium">{v}</dd>
    </div>
  );
}

function DialogoAceptar({ s, d, onCerrar, registrar }: { s: Solicitud; d: Datos; onCerrar: () => void; registrar: ReturnType<typeof usePoderes>["registrar"] }) {
  const internos = d.personas.filter((p) => p.rol && !p.cliente_id && !p.suspendido);
  const [resp, setResp] = useState("");
  const [comp, setComp] = useState(s.fecha_deseada ?? "");
  // La primera etapa sale del flujo configurado para ese tipo de pieza (Bloque 6).
  const [etapa, setEtapa] = useState("ideacion");
  useEffect(() => { cargarTipos().then((r) => setEtapa(primeraEtapa(r.tipos.find((t) => t.nombre === s.tipo_pieza)))); }, [s.tipo_pieza]);
  return (
    <DialogoMotivo
      titulo="Aceptar y crear el material"
      detalle={`${s.tipo_pieza} · ${s.titulo}. Entra en ${ETAPAS_FLUJO.find((e) => e.id === etapa)?.nombre ?? "Ideación"}, visible para el cliente.`}
      boton="Crear material"
      motivoOpcional
      listo={!!resp && !!comp}
      onCerrar={onCerrar}
      onConfirmar={async (motivo) => {
        const e = await aceptarSolicitud(s, internos.find((x) => x.id === resp)!, comp, d.productos.find((p) => p.id === s.producto_id)?.unidad_id ?? null, motivo, registrar, etapa);
        if (!e) toast.success("Material creado desde la solicitud");
        return e;
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Responsable">
          <select value={resp} onChange={(e) => setResp(e.target.value)} className={campoClase}>
            <option value="">Elige a quién</option>
            {internos.map((p) => <option key={p.id} value={p.id}>{corto(p.nombre)}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Fecha comprometida"><input type="date" value={comp} onChange={(e) => setComp(e.target.value)} className={campoClase} /></Campo>
      </div>
    </DialogoMotivo>
  );
}
