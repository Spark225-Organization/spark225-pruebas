// Lo que ve el cliente en «Mi proyecto»: resultados, en qué se trabaja y comentarios.
// La usa también el equipo como vista previa.
import { useState } from "react";
import { CalendarCheck, Wallet, Clock3, HandHelping } from "lucide-react";
import { DEMO } from "@/lib/demo/demoState";
import { ComentariosProyecto } from "@/components/portal/ComentariosProyecto";
import {
  ESTADOS_TRABAJO, esParcial, fechaLarga, mesAnterior, nombreMes, origenesDe, pesos, soloMes,
  type Proyecto, type Resultado,
} from "@/lib/proyectoCliente";

const tarjeta = "rounded-2xl border border-[#E3E6EA] bg-white p-5 shadow-sm";

function Cifra({ titulo, Ico, valor, previo, formato, contra, pendiente }: {
  titulo: string; Ico: typeof Clock3; valor: number | null; previo: number | null | undefined; formato: (n: number) => string; contra: string | null; pendiente: string;
}) {
  const dif = valor != null && previo != null && contra ? valor - previo : null;
  return (
    <div className={tarjeta}>
      <p className="flex items-center gap-2 text-sm font-semibold text-[#4E5964]"><Ico className="h-4 w-4 text-[#E37439]" /> {titulo}</p>
      {valor == null ? (
        <>
          <p className="mt-2 text-2xl font-bold text-[#7A8590]">Pendiente</p>
          <p className="mt-1 text-sm text-[#66717C]">{pendiente}</p>
        </>
      ) : (
        <>
          <p className="mt-2 text-3xl font-bold tabular-nums xl:text-4xl tracking-tight text-[#0E1E2A]">{formato(valor)}</p>
          {dif != null && <p className="mt-1 text-sm text-[#66717C]">{dif === 0 ? `Igual que en ${contra}` : `${formato(Math.abs(dif))} ${dif > 0 ? "más" : "menos"} que en ${contra}`}</p>}
        </>
      )}
    </div>
  );
}

function Resultados({ resultados }: { resultados: Resultado[] }) {
  const [sel, setSel] = useState<string | null>(null);
  const r = resultados.find((x) => x.id === sel) ?? resultados[0];
  if (!r)
    return (
      <div className={tarjeta}>
        <p className="flex items-center gap-2 text-sm font-bold text-[#0E1E2A]"><Clock3 className="h-4 w-4 text-[#7A8590]" /> Sus resultados están pendientes</p>
        <p className="mt-1 text-sm text-[#66717C]">Aquí verá sus citas agendadas, sus ventas y de dónde llegaron, en cuanto haya datos que mostrar.</p>
      </div>
    );
  const parcial = esParcial(r);
  const ant = parcial ? null : mesAnterior(r, resultados);
  const origenes = origenesDe(r);
  const max = Math.max(1, ...origenes.map((o) => o.citas));
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[#66717C]">Actualizado al {fechaLarga(r.actualizado_al)}{parcial && " · mes incompleto"}</p>
        <label className="text-sm text-[#66717C]">Mes{" "}
          <select value={r.id} onChange={(e) => setSel(e.target.value)} className="ml-1 h-10 rounded-xl border border-[#E3E6EA] bg-white px-3 text-sm font-semibold text-[#0E1E2A]">
            {resultados.map((x) => <option key={x.id} value={x.id}>{nombreMes(x.periodo)}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1.5fr] [&>*]:min-w-0">
        <Cifra titulo="Citas agendadas" Ico={CalendarCheck} valor={r.citas} previo={ant?.citas} formato={(n) => n.toLocaleString("es-MX")} contra={ant && soloMes(ant.periodo)} pendiente="Aún no tenemos de dónde tomar este dato." />
        <Cifra titulo="Ventas" Ico={Wallet} valor={r.ventas} previo={ant?.ventas} formato={pesos} contra={ant && soloMes(ant.periodo)} pendiente="Aún no tenemos de dónde tomar este dato." />
        <div className={tarjeta}>
          <p className="text-sm font-semibold text-[#4E5964]">De dónde llegaron sus citas</p>
          {origenes.length ? (
            <ul className="mt-3 space-y-2.5">
              {origenes.map((o) => (
                <li key={o.origen} className="grid grid-cols-[minmax(0,9.5rem)_1fr_2rem] items-center gap-3 text-sm">
                  <span className="truncate text-[#0E1E2A]">{o.origen}</span>
                  <span className="h-2 rounded-full bg-[#F1F2F4]" aria-hidden="true"><span className="block h-2 rounded-full" style={{ width: `${(o.citas / max) * 100}%`, background: o.origen === "Sin identificar" ? "#B8C0C8" : "#E37439" }} /></span>
                  <span className="text-right font-semibold tabular-nums text-[#0E1E2A]">{o.citas}</span>
                </li>
              ))}
            </ul>
          ) : (
            <><p className="mt-2 text-2xl font-bold text-[#7A8590]">Pendiente</p><p className="mt-1 text-sm text-[#66717C]">Aún no podemos identificar el origen.</p></>
          )}
        </div>
      </div>
      {r.nota && <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm text-[#4E5964]"><b className="text-[#0E1E2A]">Lo que vemos este mes:</b> {r.nota}</p>}
    </div>
  );
}

export function VistaProyecto({ clienteId, unidadId, proyecto }: { clienteId: string; unidadId: string | null; proyecto: Proyecto }) {
  const necesita = proyecto.trabajos.filter((t) => t.necesitamos && t.estado !== "listo");
  return (
    <div className="space-y-10">
      <section id="resultados" aria-labelledby="t-resultados" className="scroll-mt-6">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h2 id="t-resultados" className="text-xl font-bold text-[#0E1E2A]">Sus resultados</h2>
          {DEMO && <span className="rounded-full bg-[#F5C245]/25 px-2.5 py-0.5 text-xs font-semibold text-[#6B4E00]">Datos de ejemplo</span>}
        </div>
        <Resultados resultados={proyecto.resultados} />
      </section>

      <section id="avances" aria-labelledby="t-avances" className="scroll-mt-6">
        <h2 id="t-avances" className="mb-3 text-xl font-bold text-[#0E1E2A]">En qué estamos trabajando</h2>
        {necesita.length > 0 && (
          <div className="mb-4 rounded-2xl border border-[#E37439]/40 bg-[#FFF7F2] p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-[#0E1E2A]"><HandHelping className="h-4 w-4 text-[#E37439]" /> Necesitamos de usted</p>
            <ul className="mt-2 space-y-1 text-sm text-[#4E5964]">{necesita.map((t) => <li key={t.id}><b className="text-[#0E1E2A]">{t.titulo}:</b> {t.necesitamos}</li>)}</ul>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-3 [&>*]:min-w-0">
          {ESTADOS_TRABAJO.map((e) => {
            const xs = proyecto.trabajos.filter((t) => t.estado === e.id).sort((a, b) => (e.id === "listo" ? -1 : 1) * (a.fecha ?? "9999").localeCompare(b.fecha ?? "9999")).slice(0, e.id === "listo" ? 6 : 20);
            return (
              <div key={e.id} className={tarjeta}>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#0E1E2A]"><span className="h-2.5 w-2.5 rounded-full" style={{ background: e.color }} aria-hidden="true" /> {e.nombre}</h3>
                <p className="text-xs text-[#66717C]">{e.ayuda}</p>
                {xs.length ? (
                  <ul className="mt-2 divide-y divide-[#EEF0F2]">
                    {xs.map((t) => (
                      <li key={t.id} className="py-3 last:pb-0">
                        <p className="text-sm font-semibold text-[#0E1E2A]">{t.titulo}</p>
                        {t.detalle && <p className="mt-0.5 text-sm text-[#4E5964]">{t.detalle}</p>}
                        {t.fecha && <p className="mt-1 text-xs text-[#66717C]">{e.id === "listo" ? "Terminado el" : "Fecha estimada:"} {fechaLarga(t.fecha)}</p>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-3 text-sm text-[#66717C]">{e.vacio}</p>}
              </div>
            );
          })}
        </div>
      </section>

      <section id="comentarios" aria-labelledby="t-comentarios" className="scroll-mt-6">
        <h2 id="t-comentarios" className="mb-3 text-xl font-bold text-[#0E1E2A]">Comentarios</h2>
        <ComentariosProyecto clienteId={clienteId} unidadId={unidadId} comentarios={proyecto.comentarios} />
      </section>
    </div>
  );
}
