// Panel de administrador › Configuración (Bloque 6).
// Tipos de pieza con su flujo (qué etapas, quién revisa cada una y cómo decide
// el cliente) y checklists editables (cliente, médico, diseño, paquete final).
// Cada cambio pide motivo y queda en la bitácora.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, ArrowUp, ArrowDown, Pencil, Trash2, Shapes, ListChecks } from "lucide-react";
import { usePoderes } from "@/lib/poderes";
import { usePulso } from "@/lib/pulso";
import {
  cargarTipos, guardarTipo, sembrarTipos, revisorDe, ETAPAS_FLUJO, REVISORES,
  cargarChecklists, guardarPunto, LISTAS, type TipoPieza, type Revisor, type PuntoChecklist,
} from "@/lib/configAdmin";
import { CHECKLIST_CLIENTE } from "@/lib/cliente";
import { DialogoMotivo, Campo, campoClase } from "@/components/poderes/Dialogo";
import { cn } from "@/lib/utils";

export default function ConfigAdmin() {
  const [vista, setVista] = useState<"tipos" | "checklists">("tipos");
  return (
    <section aria-label="Configuración">
      <div role="tablist" className="mb-4 flex w-fit rounded-xl bg-muted p-1">
        {([["tipos", Shapes, "Tipos de pieza y flujo"], ["checklists", ListChecks, "Checklists"]] as const).map(([v, I, t]) => (
          <button key={v} role="tab" aria-selected={vista === v} onClick={() => setVista(v)} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold", vista === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
            <I className="h-4 w-4" /> {t}
          </button>
        ))}
      </div>
      {vista === "tipos" ? <Tipos /> : <Checklists />}
    </section>
  );
}

function Tipos() {
  const { registrar } = usePoderes();
  const pulso = usePulso();
  const [d, setD] = useState<{ tipos: TipoPieza[]; desdeBase: boolean } | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [edit, setEdit] = useState<TipoPieza | null>(null);
  const [guardar, setGuardar] = useState(false);
  const [sembrar, setSembrar] = useState(false);
  useEffect(() => { cargarTipos().then(setD); }, [pulso]);
  const sel = d?.tipos.find((t) => t.id === selId) ?? d?.tipos[0] ?? null;
  useEffect(() => { setEdit(sel ? JSON.parse(JSON.stringify(sel)) : null); }, [sel?.id, d]);
  if (!d) return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  const cambiado = !!edit && !!sel && JSON.stringify(edit) !== JSON.stringify(sel);
  const nuevo = () => {
    const t: TipoPieza = { id: `nuevo-${Date.now()}`, nombre: "", dato_extra: null, ejemplo: null, etapas: ETAPAS_FLUJO.map((e) => e.id), revisores: {}, regla_cliente: "uno", orden: (d.tipos.at(-1)?.orden ?? 0) + 10, activo: true };
    setD({ ...d, tipos: [...d.tipos, t] });
    setSelId(t.id);
  };

  return (
    <>
      {d.desdeBase && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#F5C245]/60 bg-[#F5C245]/10 px-4 py-3 text-sm">
          <span className="min-w-0 flex-1">Son los tipos de siempre (escritos en el código). Guárdalos en la configuración para poder editarlos.</span>
          <button type="button" onClick={() => setSembrar(true)} className="h-9 rounded-lg bg-[#0E1E2A] px-3 text-sm font-semibold text-white dark:bg-white dark:text-[#0E1E2A]">Pasar a configuración</button>
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-[220px_minmax(0,1fr)] [&>*]:min-w-0">
        <div>
          <ul className="flex gap-1 overflow-x-auto xl:flex-col">
            {d.tipos.map((t) => (
              <li key={t.id} className="shrink-0">
                <button type="button" onClick={() => setSelId(t.id)} aria-current={sel?.id === t.id ? "true" : undefined} className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm", sel?.id === t.id ? "bg-[#0E1E2A] font-semibold text-white dark:bg-white/10" : "hover:bg-muted", !t.activo && "text-muted-foreground line-through")}>
                  <span className="flex-1 truncate">{t.nombre || "Nuevo tipo"}</span>
                  <span className={cn("text-[11px] tabular-nums", sel?.id === t.id ? "text-white/60" : "text-muted-foreground")}>{t.etapas.length}</span>
                </button>
              </li>
            ))}
          </ul>
          {!d.desdeBase && (
            <button type="button" onClick={nuevo} className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#E37439] hover:bg-[#E37439]/10"><Plus className="h-4 w-4" /> Nuevo tipo</button>
          )}
        </div>

        {edit && (
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo etiqueta="Nombre"><input value={edit.nombre} disabled={d.desdeBase} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })} className={campoClase} /></Campo>
              <Campo etiqueta="Dato extra que pide al cliente"><input value={edit.dato_extra ?? ""} disabled={d.desdeBase} onChange={(e) => setEdit({ ...edit, dato_extra: e.target.value || null })} placeholder="Ej. Medidas" className={campoClase} /></Campo>
              <Campo etiqueta="Ejemplo"><input value={edit.ejemplo ?? ""} disabled={d.desdeBase} onChange={(e) => setEdit({ ...edit, ejemplo: e.target.value || null })} placeholder="Ej. 300×250" className={campoClase} /></Campo>
            </div>

            <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-muted-foreground">Flujo · qué etapas y quién revisa</h3>
            <ol className="relative space-y-1 before:absolute before:bottom-3 before:left-[11px] before:top-3 before:w-px before:bg-border">
              {ETAPAS_FLUJO.map((e) => {
                const on = edit.etapas.includes(e.id);
                return (
                  <li key={e.id} className="relative flex items-center gap-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`${on ? "Quitar" : "Incluir"} ${e.nombre}`}
                      disabled={d.desdeBase}
                      onClick={() => setEdit({ ...edit, etapas: on ? edit.etapas.filter((x) => x !== e.id) : ETAPAS_FLUJO.map((x) => x.id).filter((x) => x === e.id || edit.etapas.includes(x)) })}
                      className={cn("z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold", on ? "border-[#E37439] bg-[#E37439] text-white" : "border-border bg-card text-muted-foreground")}
                    >
                      {on ? edit.etapas.indexOf(e.id) + 1 : ""}
                    </button>
                    <span className={cn("min-w-0 flex-1 truncate text-sm", on ? "font-medium text-foreground" : "text-muted-foreground line-through")}>{e.nombre}</span>
                    {on && (
                      <select value={revisorDe(edit, e.id)} disabled={d.desdeBase} onChange={(ev) => setEdit({ ...edit, revisores: { ...edit.revisores, [e.id]: ev.target.value as Revisor } })} aria-label={`Quién revisa ${e.nombre}`} className="h-8 rounded-lg border border-border bg-background px-2 text-xs">
                        {(Object.keys(REVISORES) as Revisor[]).map((r) => <option key={r} value={r}>{REVISORES[r]}</option>)}
                      </select>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-4">
              <div>
                <p className="mb-1 text-xs font-semibold text-muted-foreground">Si hay varios contactos que aprueban</p>
                <div className="flex rounded-xl bg-muted p-1">
                  {([["uno", "Basta uno"], ["todos", "Deben aprobar todos"]] as const).map(([v, t]) => (
                    <button key={v} type="button" disabled={d.desdeBase} onClick={() => setEdit({ ...edit, regla_cliente: v })} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", edit.regla_cliente === v ? "bg-card shadow-sm" : "text-muted-foreground")}>{t}</button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-[#E37439]" checked={edit.activo} disabled={d.desdeBase} onChange={(e) => setEdit({ ...edit, activo: e.target.checked })} /> Se puede pedir
              </label>
              <button type="button" disabled={!cambiado || !edit.nombre.trim() || edit.etapas.length === 0} onClick={() => setGuardar(true)} className="ml-auto h-10 rounded-xl bg-[#E37439] px-4 text-sm font-semibold text-white hover:bg-[#C45B24] disabled:opacity-40">Guardar</button>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">Hoy el flujo define la primera etapa al aceptar una solicitud y queda como referencia de quién revisa. Saltar etapas al avanzar se conecta con las reglas de etapa de la base (pendiente).</p>
          </div>
        )}
      </div>
      {guardar && edit && (
        <DialogoMotivo titulo={`Guardar «${edit.nombre}»`} boton="Guardar" onCerrar={() => setGuardar(false)}
          onConfirmar={async (m) => { const e = await guardarTipo(edit, sel && !sel.id.startsWith("nuevo-") ? sel : null, m, registrar); if (!e) toast.success("Tipo de pieza guardado"); return e; }} />
      )}
      {sembrar && (
        <DialogoMotivo titulo="Pasar los tipos a la configuración" detalle={`Se guardan los ${d.tipos.length} tipos actuales para poder editarlos aquí.`} boton="Pasar" motivoOpcional onCerrar={() => setSembrar(false)}
          onConfirmar={async () => { const e = await sembrarTipos(registrar); if (!e) toast.success("Listo: ya puedes editar los tipos"); return e; }} />
      )}
    </>
  );
}

function Checklists() {
  const { registrar } = usePoderes();
  const pulso = usePulso();
  const [d, setD] = useState<Awaited<ReturnType<typeof cargarChecklists>> | null>(null);
  const [tipo, setTipo] = useState(LISTAS[0].tipo);
  const [editar, setEditar] = useState<{ p: Partial<PuntoChecklist> & { tipo: string }; antes: PuntoChecklist | null; quitar?: boolean } | null>(null);
  useEffect(() => { cargarChecklists().then(setD); }, [pulso]);
  if (!d) return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  const lista = d.puntos.filter((p) => p.tipo === tipo && p.activo !== false);
  const info = LISTAS.find((l) => l.tipo === tipo)!;
  const sinConfigurar = tipo === "aprobacion_cliente" && !lista.length;
  const mover = async (i: number, dir: -1 | 1) => {
    const a = lista[i], b = lista[i + dir];
    if (!a || !b) return;
    const e1 = await guardarPunto({ ...a, orden: b.orden }, a, "Reordenar", registrar);
    const e2 = e1 ?? (await guardarPunto({ ...b, orden: a.orden }, b, "Reordenar", registrar));
    if (e2) toast.error(e2);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {LISTAS.map((l) => (
          <button key={l.tipo} type="button" onClick={() => setTipo(l.tipo)} aria-pressed={tipo === l.tipo} className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", tipo === l.tipo ? "border-[#0E1E2A] bg-[#0E1E2A] text-white dark:border-white dark:bg-white dark:text-[#0E1E2A]" : "border-border text-foreground hover:border-foreground/40")}>
            {l.nombre}
          </button>
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <p className="min-w-0 flex-1 text-sm"><b>{info.nombre}</b> <span className="text-muted-foreground">· lo confirma: {info.quien}</span></p>
          <button type="button" onClick={() => setEditar({ p: { tipo, item: "", detalle: "", orden: (lista.at(-1)?.orden ?? 0) + 10 }, antes: null })} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#E37439] hover:bg-[#E37439]/10"><Plus className="h-4 w-4" /> Agregar</button>
        </div>
        {sinConfigurar ? (
          <div className="px-4 py-4 text-sm">
            <p className="text-muted-foreground">Sin puntos propios: el cliente ve los de siempre.</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-foreground/80">{CHECKLIST_CLIENTE.map((t) => <li key={t}>{t}</li>)}</ol>
            <button type="button" onClick={async () => { for (const [i, t] of CHECKLIST_CLIENTE.entries()) { const e = await guardarPunto({ tipo, item: t, detalle: null, orden: (i + 1) * 10 }, null, "Se pasan los puntos de siempre a la configuración", registrar); if (e) return toast.error(e); } toast.success("Ya puedes editarlos"); }} className="mt-3 h-9 rounded-lg bg-[#0E1E2A] px-3 text-sm font-semibold text-white dark:bg-white dark:text-[#0E1E2A]">Usarlos como base</button>
          </div>
        ) : !lista.length ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">Esta lista no tiene puntos.</p>
        ) : (
          <ol className="divide-y divide-border">
            {lista.map((p, i) => (
              <li key={p.id} className="flex items-start gap-3 px-4 py-3">
                <span className="mt-0.5 w-5 shrink-0 text-right text-xs font-bold tabular-nums text-muted-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{p.item}</p>
                  {p.detalle && <p className="text-xs text-muted-foreground">{p.detalle}</p>}
                  {p.formatos?.length ? <p className="mt-0.5 text-[11px] text-muted-foreground">Solo: {p.formatos.join(", ")}</p> : null}
                </div>
                <span className="flex shrink-0 items-center">
                  <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)} className="rounded p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label="Bajar" disabled={i === lista.length - 1} onClick={() => mover(i, 1)} className="rounded p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label="Editar" onClick={() => setEditar({ p: { ...p }, antes: p })} className="rounded p-1.5 text-muted-foreground hover:bg-muted"><Pencil className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label="Quitar" onClick={() => setEditar({ p: { ...p, activo: false }, antes: p, quitar: true })} className="rounded p-1.5 text-muted-foreground hover:bg-[#C43D3D]/10 hover:text-[#B23A3A]"><Trash2 className="h-3.5 w-3.5" /></button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      {editar && (
        <DialogoPunto editar={editar} onCerrar={() => setEditar(null)}
          onGuardar={async (p, m) => { const e = await guardarPunto(p, editar.antes, m, registrar); if (!e) toast.success(editar.quitar ? "Punto quitado" : "Checklist actualizado"); return e; }} />
      )}
    </>
  );
}

function DialogoPunto({ editar, onCerrar, onGuardar }: { editar: { p: Partial<PuntoChecklist> & { tipo: string }; antes: PuntoChecklist | null; quitar?: boolean }; onCerrar: () => void; onGuardar: (p: Partial<PuntoChecklist> & { tipo: string }, motivo: string) => Promise<string | null> }) {
  const [p, setP] = useState(editar.p);
  if (editar.quitar)
    return <DialogoMotivo titulo="Quitar punto" detalle={editar.p.item} boton="Quitar" peligro onCerrar={onCerrar} onConfirmar={(m) => onGuardar(p, m)} />;
  return (
    <DialogoMotivo titulo={editar.antes ? "Editar punto" : "Agregar punto"} boton="Guardar" listo={(p.item ?? "").trim().length >= 3} onCerrar={onCerrar} onConfirmar={(m) => onGuardar({ ...p, item: p.item!.trim(), detalle: p.detalle?.trim() || null }, m)}>
      <Campo etiqueta="Punto"><input value={p.item ?? ""} onChange={(e) => setP({ ...p, item: e.target.value })} className={campoClase} autoFocus /></Campo>
      <Campo etiqueta="Detalle (opcional)"><textarea value={p.detalle ?? ""} onChange={(e) => setP({ ...p, detalle: e.target.value })} rows={2} className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" /></Campo>
    </DialogoMotivo>
  );
}
