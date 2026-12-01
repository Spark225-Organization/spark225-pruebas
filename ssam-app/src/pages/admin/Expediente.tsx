// Expediente de un material (Bloque 6): todo lo que pasó, en orden, para
// auditoría COFEPRIS. Quién subió cada versión, quién la abrió y cuándo, qué
// decidió el cliente (con su checklist), correcciones, reaperturas y bitácora.
// «Descargar PDF» usa la impresión del navegador (guardar como PDF).
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { expediente } from "@/lib/configAdmin";
import { usePoderes, ACCIONES } from "@/lib/poderes";
import { statusLabel, type MaterialStatus } from "@/lib/statusModel";
import { nombreMotivo } from "@/lib/portalModelo";

type Datos = Awaited<ReturnType<typeof expediente>>;
type Evento = { at: string; tipo: string; quien: string; que: string; detalle?: string };
const fh = (s: string) => new Date(s).toLocaleString("es-MX", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function Expediente() {
  const { id } = useParams();
  const { registrar } = usePoderes();
  const [d, setD] = useState<Datos | null>(null);
  useEffect(() => { if (id) expediente(id).then(setD); }, [id]);

  const eventos = useMemo(() => {
    if (!d?.material) return [] as Evento[];
    const quien = (pid?: string | null) => d.personas.find((p) => p.id === pid)?.nombre ?? "—";
    const version = (vid?: string | null) => {
      const v = d.versiones.find((x) => x.id === vid);
      const a = v && d.archivos.find((x) => x.id === v.file_id);
      return v ? `${a?.nombre ?? "Archivo"} v${v.version_number}` : "sin versión";
    };
    const ev: Evento[] = [];
    d.historial.forEach((h) => ev.push({ at: h.inicio, tipo: "Etapa", quien: "SSAM", que: statusLabel(h.status as MaterialStatus) }));
    d.versiones.forEach((v) => ev.push({ at: v.fecha_carga ?? v.created_at, tipo: "Versión", quien: quien(v.subido_por), que: `Subió ${version(v.id)}`, detalle: v.visibilidad === "interno" ? "Interna (no visible al cliente)" : "Visible al cliente" }));
    d.aperturas.forEach((a) => ev.push({ at: a.at, tipo: "Apertura", quien: quien(a.por), que: `Abrió ${version(a.version_id)}` }));
    d.decisiones.forEach((a) => {
      const det = d.detalle.find((x) => x.material_id === a.material_id && Math.abs(new Date(x.at).getTime() - new Date(a.created_at).getTime()) < 120000);
      ev.push({
        at: a.created_at, tipo: "Decisión", quien: quien(a.approver_id),
        que: `${["aprobado", "approved"].includes(a.decision) ? (det?.cambios_menores ? "Aprobó con cambios menores" : "Aprobó") : `Pidió cambios · ${nombreMotivo(a.motivo)}`} · ${version(a.version_id)}`,
        detalle: [a.comentario, det ? `Checklist confirmado: ${(det.checklist ?? []).length} puntos` : ""].filter(Boolean).join(" · ") || undefined,
      });
    });
    d.correcciones.forEach((c) => ev.push({ at: c.at, tipo: "Reapertura", quien: quien(c.por), que: `Reabrió la decisión: vuelve a ${statusLabel(c.status_despues as MaterialStatus)}`, detalle: c.motivo }));
    d.comentarios.filter((c) => c.visibilidad !== "interno").forEach((c) => ev.push({ at: c.created_at, tipo: c.requiere_cambio ? "Corrección" : "Mensaje", quien: quien(c.autor_id), que: c.texto, detalle: c.requiere_cambio ? (c.estado === "resuelto" ? "Atendida" : "Abierta") : undefined }));
    d.calificaciones.forEach((c) => ev.push({ at: c.at, tipo: "Calificación", quien: quien(c.por), que: `${c.general} de 5`, detalle: c.comentario ?? undefined }));
    d.bitacora.forEach((b) => ev.push({ at: b.at, tipo: "Bitácora", quien: b.actor_nombre ?? "—", que: `${ACCIONES[b.accion] ?? b.accion}${b.objeto ? ` · ${b.objeto}` : ""}`, detalle: b.motivo ?? undefined }));
    return ev.filter((e) => e.at).sort((a, b) => a.at.localeCompare(b.at));
  }, [d]);

  if (!d) return <div className="h-60 animate-pulse rounded-xl bg-muted" />;
  const m = d.material;
  if (!m) return <p className="text-sm text-muted-foreground">No se encontró el material.</p>;
  const cliente = d.clientes.find((c) => c.id === m.cliente_id)?.nombre ?? "—";
  const imprimir = async () => {
    await registrar({ accion: "exportar_expediente", objeto: `#${m.folio} · ${m.titulo}`, material_id: m.id, cliente_id: m.cliente_id });
    window.print();
  };

  return (
    <div className="expediente mx-auto max-w-4xl">
      <style>{`@media print { aside, header, nav, [role=status], .no-imprimir { display: none !important; } main { padding: 0 !important; overflow: visible !important; } .expediente { max-width: none; } body, html, #root, main, .flex.h-screen { height: auto !important; overflow: visible !important; display: block !important; } }`}</style>
      <div className="no-imprimir mb-4 flex items-center justify-between gap-2">
        <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Panel</Link>
        <button type="button" onClick={imprimir} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0E1E2A] px-4 text-sm font-semibold text-white dark:bg-white dark:text-[#0E1E2A]"><Printer className="h-4 w-4" /> Descargar PDF</button>
      </div>
      <article className="rounded-2xl border border-border bg-card p-6 print:border-0 print:p-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Expediente · Spark225 SSAM</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">#{m.folio} · {m.titulo}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
          {[
            ["Cliente", cliente],
            ["Etapa actual", statusLabel(m.status as MaterialStatus)],
            ["Responsable", d.personas.find((p) => p.id === m.responsable_principal_id)?.nombre ?? "—"],
            ["Generado", fh(new Date().toISOString())],
            ["Código interno", m.codigo_aprobacion_interna ?? "—"],
            ["Aviso regulatorio", m.codigo_regulatorio ?? "—"],
            ["Versiones", String(d.versiones.length)],
            ["Decisiones del cliente", String(d.decisiones.length)],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0"><dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</dt><dd className="truncate font-medium">{v}</dd></div>
          ))}
        </dl>
        <h2 className="mb-2 mt-6 text-sm font-bold">Historia completa · {eventos.length} registros</h2>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border text-muted-foreground"><tr><th className="py-1.5 pr-3 font-semibold">Fecha y hora</th><th className="py-1.5 pr-3 font-semibold">Tipo</th><th className="py-1.5 pr-3 font-semibold">Quién</th><th className="py-1.5 font-semibold">Qué</th></tr></thead>
          <tbody className="divide-y divide-border">
            {eventos.map((e, i) => (
              <tr key={i} className="align-top print:break-inside-avoid">
                <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums text-muted-foreground">{fh(e.at)}</td>
                <td className="py-1.5 pr-3 font-semibold">{e.tipo}</td>
                <td className="py-1.5 pr-3">{e.quien}</td>
                <td className="py-1.5">{e.que}{e.detalle && <span className="block text-muted-foreground">{e.detalle}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-6 text-[11px] text-muted-foreground">Las decisiones del cliente no se borran: una reapertura se suma al historial. La bitácora no se edita ni se borra desde el SSAM.</p>
      </article>
    </div>
  );
}
