// Panel de administrador › Proyecto del cliente: lo que Spark225 escribe y publica en
// «Mi proyecto». Nada le aparece al cliente hasta marcar «Publicado».
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { usePulso } from "@/lib/pulso";
import { DialogoMotivo, Campo, campoClase } from "@/components/poderes/Dialogo";
import { ComentariosProyecto } from "@/components/portal/ComentariosProyecto";
import {
  borrarTrabajo, cargarAccesos, cargarProyecto, ESTADOS_TRABAJO, fechaLarga, guardarResultado, guardarTrabajo, nombreMes, ORIGENES, pesos, ponerAcceso,
  type Proyecto, type Resultado, type Trabajo,
} from "@/lib/proyectoCliente";
import { cn } from "@/lib/utils";

type EdT = Omit<Trabajo, "id" | "created_at"> & { id?: string };
type EdR = { id?: string; mes: string; citas: string; ventas: string; origenes: Record<string, string>; nota: string; corte: string; publicado: boolean };
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const num = (s: string) => (s.trim() === "" ? null : Number(s));
const caja = "rounded-xl border border-border bg-card";
const Estado = ({ si }: { si: boolean }) => <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", si ? "bg-[#2E9E5B]/12 text-[#1E7D47] dark:text-[#7FD3A0]" : "bg-muted text-muted-foreground")}>{si ? "Publicado" : "Borrador"}</span>;

export default function ProyectosAdmin() {
  const pulso = usePulso();
  const [clientes, setClientes] = useState<{ id: string; nombre: string }[]>([]);
  const [unidades, setUnidades] = useState<{ id: string; nombre: string; cliente_id: string }[]>([]);
  const [cid, setCid] = useState("");
  const [uid, setUid] = useState<string | null>(null);
  const [p, setP] = useState<{ data: Proyecto | null; error: string | null } | null>(null);
  const [gente, setGente] = useState<Awaited<ReturnType<typeof cargarAccesos>>>([]);
  const [edT, setEdT] = useState<EdT | null>(null);
  const [edR, setEdR] = useState<EdR | null>(null);
  // Clientes y áreas cuyo último comentario es del cliente: nada más le avisa al equipo.
  const [sinResp, setSinResp] = useState<Set<string>>(new Set());
  const [borrar, setBorrar] = useState<Trabajo | null>(null);

  useEffect(() => {
    supabase.from("clients").select("id, nombre").order("nombre").then(({ data }) => { const xs = (data ?? []) as any[]; setClientes(xs); setCid((c) => c || xs[0]?.id || ""); });
    supabase.from("business_units").select("id, nombre, cliente_id").order("nombre").then(({ data }) => setUnidades((data ?? []) as any));
  }, []);
  const leer = useCallback(async () => {
    if (!cid) return;
    const [r, g] = await Promise.all([cargarProyecto(cid), cargarAccesos(cid)]);
    setP(r); setGente(g);
    // Sin contenido en «General», abre el área que sí lo tiene.
    const xs = r.data ? [...r.data.comentarios, ...r.data.trabajos, ...r.data.resultados] : [];
    setUid((u) => u ?? (xs.some((x) => !x.unidad_id) ? "" : xs[0]?.unidad_id ?? ""));
    const { data } = await supabase.from("proyecto_comentarios").select("cliente_id, unidad_id, created_at, profiles!proyecto_comentarios_autor_id_fkey(nombre, cliente_id)").order("created_at", { ascending: true });
    const ultimo = new Map<string, boolean>();
    for (const c of (data ?? []) as any[]) ultimo.set(`${c.cliente_id}/${c.unidad_id ?? ""}`, !!c.profiles?.cliente_id);
    setSinResp(new Set([...ultimo].filter(([, deCliente]) => deCliente).map(([k]) => k)));
  }, [cid]);
  useEffect(() => { void leer(); }, [leer, pulso]);

  const de = <T extends { unidad_id: string | null }>(xs: T[] = []) => xs.filter((x) => (x.unidad_id ?? "") === (uid ?? ""));
  const trabajos = de(p?.data?.trabajos);
  const resultados = de(p?.data?.resultados);
  const base = { cliente_id: cid, unidad_id: uid || null };

  const abrirR = (r?: Resultado) => setEdR(r
    ? { id: r.id, mes: r.periodo.slice(0, 7), citas: r.citas?.toString() ?? "", ventas: r.ventas?.toString() ?? "", origenes: Object.fromEntries((r.origenes ?? []).map((o) => [o.origen, String(o.citas)])), nota: r.nota ?? "", corte: r.actualizado_al.slice(0, 10), publicado: r.publicado }
    : { mes: hoy().slice(0, 7), citas: "", ventas: "", origenes: {}, nota: "", corte: hoy(), publicado: false });
  const suma = edR ? ORIGENES.reduce((s, o) => s + (num(edR.origenes[o] ?? "") ?? 0), 0) : 0;
  const errorR = !edR ? null
    : !edR.mes || !edR.corte ? "Faltan el mes y la fecha de corte."
    : edR.corte < `${edR.mes}-01` ? "La fecha de corte es anterior al mes."
    : [edR.citas, ...Object.values(edR.origenes)].some((x) => { const n = num(x); return n != null && (!Number.isInteger(n) || n < 0); }) ? "Las citas van en números enteros."
    : (num(edR.ventas) ?? 0) < 0 ? "Las ventas no pueden ser negativas."
    : suma > 0 && num(edR.citas) == null ? "Escribe el total de citas para poder mostrar el origen."
    : suma > (num(edR.citas) ?? 0) ? `Los orígenes suman ${suma}: más que el total de citas.`
    : !edR.id && resultados.some((r) => r.periodo.slice(0, 7) === edR.mes) ? "Ese mes ya existe: edítalo en la lista." : null;

  const guardarR = async () => {
    if (!edR || errorR) return errorR;
    const e = await guardarResultado({
      ...(edR.id ? { id: edR.id } : {}), ...base, periodo: `${edR.mes}-01`, citas: num(edR.citas), ventas: num(edR.ventas),
      origenes: ORIGENES.map((o) => ({ origen: o, citas: num(edR.origenes[o] ?? "") ?? 0 })).filter((o) => o.citas > 0), nota: edR.nota.trim() || null, actualizado_al: edR.corte, publicado: edR.publicado,
    });
    if (!e) toast.success(edR.publicado ? "Publicado para el cliente" : "Guardado como borrador");
    return e;
  };
  const guardarT = async () => {
    if (!edT) return null;
    const { titulo, detalle, estado, fecha, necesitamos, publicado, id } = edT;
    const e = await guardarTrabajo({ ...(id ? { id } : {}), ...base, titulo: titulo.trim(), detalle: detalle?.trim() || null, estado, fecha: fecha || null, necesitamos: necesitamos?.trim() || null, publicado });
    if (!e) toast.success(publicado ? "Publicado para el cliente" : "Guardado como borrador");
    return e;
  };

  return (
    <section aria-label="Proyecto del cliente" className="space-y-8">
      <div>
        <h2 className="text-base font-bold">Proyecto del cliente</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Lo que el cliente ve en «Mi proyecto». Escríbelo en sus palabras: sin tareas internas ni porcentajes de avance. Solo totales, nunca nombres ni datos de pacientes.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <select value={cid} onChange={(e) => { setCid(e.target.value); setUid(null); setP(null); }} aria-label="Cliente" className={cn(campoClase, "w-auto")}>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}{[...sinResp].some((k) => k.startsWith(`${c.id}/`)) ? " · comentario sin responder" : ""}</option>)}</select>
          <select value={uid ?? ""} onChange={(e) => setUid(e.target.value)} aria-label="Área" className={cn(campoClase, "w-auto")}><option value="">General (todo el cliente){sinResp.has(`${cid}/`) ? " · sin responder" : ""}</option>{unidades.filter((u) => u.cliente_id === cid).map((u) => <option key={u.id} value={u.id}>{u.nombre}{sinResp.has(`${cid}/${u.id}`) ? " · sin responder" : ""}</option>)}</select>
        </div>
      </div>
      {!p ? <div className="h-40 animate-pulse rounded-xl bg-muted" /> : !p.data ? (
        <div className="rounded-xl border border-[#F5C245]/60 bg-[#F5C245]/10 p-4"><p className="text-sm font-bold">Esta sección todavía no está activa en la base</p><p className="mt-1 text-sm text-muted-foreground">Falta correr el SQL 24. Mientras tanto, ningún cliente ve «Mi proyecto».</p></div>
      ) : (
        <>
          <div>
            <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-bold">Resultados por mes</h3><button type="button" onClick={() => abrirR()} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#C45B24] hover:bg-[#E37439]/10"><Plus className="h-4 w-4" /> Agregar mes</button></div>
            <ul className={cn(caja, "divide-y divide-border")}>
              {!resultados.length && <li className="px-4 py-5 text-sm text-muted-foreground">Sin resultados. El cliente verá «Sus resultados están pendientes».</li>}
              {resultados.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold first-letter:uppercase">{nombreMes(r.periodo)}</p><p className="text-xs text-muted-foreground">Citas: {r.citas ?? "pendiente"} · Ventas: {r.ventas == null ? "pendiente" : pesos(r.ventas)} · corte al {fechaLarga(r.actualizado_al)}</p></div>
                  <Estado si={r.publicado} /><button type="button" onClick={() => abrirR(r)} aria-label={`Editar ${nombreMes(r.periodo)}`} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><Pencil className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-bold">En qué estamos trabajando</h3><button type="button" onClick={() => setEdT({ ...base, titulo: "", detalle: "", estado: "en_curso", fecha: null, necesitamos: "", publicado: false })} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#C45B24] hover:bg-[#E37439]/10"><Plus className="h-4 w-4" /> Agregar</button></div>
            <ul className={cn(caja, "divide-y divide-border")}>
              {!trabajos.length && <li className="px-4 py-5 text-sm text-muted-foreground">Aún no hay nada escrito para este cliente.</li>}
              {ESTADOS_TRABAJO.flatMap((e) => trabajos.filter((t) => t.estado === e.id).map((t) => (
                <li key={t.id} className="flex items-center gap-2 px-4 py-3">
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{t.titulo}</p><p className="text-xs text-muted-foreground">{e.nombre}{t.fecha ? ` · ${fechaLarga(t.fecha)}` : ""}</p></div>
                  <Estado si={t.publicado} />
                  <button type="button" onClick={() => setEdT(t)} aria-label={`Editar ${t.titulo}`} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><Pencil className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setBorrar(t)} aria-label={`Borrar ${t.titulo}`} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
                </li>
              )))}
            </ul>
          </div>
          <div><h3 className="mb-3 text-sm font-bold">Comentarios</h3><ComentariosProyecto key={`${cid}${uid ?? ""}`} clienteId={cid} unidadId={uid || null} comentarios={de(p.data.comentarios)} /></div>
          <div>
            <h3 className="text-sm font-bold">Quién lo ve</h3>
            <p className="mb-2 text-xs text-muted-foreground">Apagado al inicio: quien aprueba materiales no siempre debe ver ventas.</p>
            <ul className={cn(caja, "divide-y divide-border")}>
              {!gente.length && <li className="px-4 py-5 text-sm text-muted-foreground">Este cliente aún no tiene cuentas.</li>}
              {gente.map((g) => (
                <li key={g.id}><label className="flex cursor-pointer items-center gap-3 px-4 py-3">
                  <input type="checkbox" checked={g.ve} onChange={async (e) => { const er = await ponerAcceso(g.id, e.target.checked); if (er) toast.error(er); else void leer(); }} className="h-5 w-5 accent-[#E37439]" />
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{g.nombre}</span><span className="block truncate text-xs text-muted-foreground">{g.email}</span></span>
                </label></li>
              ))}
            </ul>
          </div>
        </>
      )}

      {edR && (
        <DialogoMotivo titulo={edR.id ? "Editar resultados" : "Agregar resultados"} detalle="Deja vacío lo que aún no tenga fuente: el cliente verá «Pendiente», nunca un cero." boton="Guardar" sinMotivo amplio listo={!errorR} onCerrar={() => setEdR(null)} onConfirmar={guardarR}>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Mes"><input type="month" value={edR.mes} disabled={!!edR.id} onChange={(e) => setEdR({ ...edR, mes: e.target.value })} className={campoClase} /></Campo>
            <Campo etiqueta="Datos al día"><input type="date" value={edR.corte} onChange={(e) => setEdR({ ...edR, corte: e.target.value })} className={campoClase} /></Campo>
            <Campo etiqueta="Citas agendadas"><input type="number" min={0} value={edR.citas} onChange={(e) => setEdR({ ...edR, citas: e.target.value })} placeholder="Pendiente" className={campoClase} /></Campo>
            <Campo etiqueta="Ventas (pesos)"><input type="number" min={0} value={edR.ventas} onChange={(e) => setEdR({ ...edR, ventas: e.target.value })} placeholder="Pendiente" className={campoClase} /></Campo>
          </div>
          <fieldset><legend className="mb-2 text-xs font-semibold text-muted-foreground">De dónde llegaron las citas</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{ORIGENES.map((o) => <label key={o} className="text-xs text-muted-foreground">{o}<input type="number" min={0} value={edR.origenes[o] ?? ""} onChange={(e) => setEdR({ ...edR, origenes: { ...edR.origenes, [o]: e.target.value } })} className={cn(campoClase, "mt-1")} /></label>)}</div>
          </fieldset>
          <Campo etiqueta="Lo que vemos este mes (opcional)"><textarea rows={2} value={edR.nota} onChange={(e) => setEdR({ ...edR, nota: e.target.value })} className={cn(campoClase, "h-auto py-2")} /></Campo>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={edR.publicado} onChange={(e) => setEdR({ ...edR, publicado: e.target.checked })} className="h-5 w-5 accent-[#E37439]" /> Publicado: el cliente lo ve</label>
          {errorR && <p role="alert" className="text-sm text-[#B23A3A] dark:text-[#F09A9A]">{errorR}</p>}
        </DialogoMotivo>
      )}
      {edT && (
        <DialogoMotivo titulo={edT.id ? "Editar avance" : "Agregar avance"} detalle="Escríbelo como se lo dirías al cliente." boton="Guardar" sinMotivo amplio listo={edT.titulo.trim().length >= 3} onCerrar={() => setEdT(null)} onConfirmar={guardarT}>
          <Campo etiqueta="Qué es"><input value={edT.titulo} maxLength={120} onChange={(e) => setEdT({ ...edT, titulo: e.target.value })} placeholder="Ej. Anuncios nuevos para enero" className={campoClase} /></Campo>
          <Campo etiqueta="Para qué le sirve (opcional)"><textarea rows={2} value={edT.detalle ?? ""} onChange={(e) => setEdT({ ...edT, detalle: e.target.value })} className={cn(campoClase, "h-auto py-2")} /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Dónde va"><select value={edT.estado} onChange={(e) => setEdT({ ...edT, estado: e.target.value as EdT["estado"] })} className={campoClase}>{ESTADOS_TRABAJO.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></Campo>
            <Campo etiqueta="Fecha (opcional)"><input type="date" value={edT.fecha ?? ""} onChange={(e) => setEdT({ ...edT, fecha: e.target.value })} className={campoClase} /></Campo>
          </div>
          <Campo etiqueta="Qué necesitamos del cliente (opcional)"><input value={edT.necesitamos ?? ""} onChange={(e) => setEdT({ ...edT, necesitamos: e.target.value })} className={campoClase} /></Campo>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={edT.publicado} onChange={(e) => setEdT({ ...edT, publicado: e.target.checked })} className="h-5 w-5 accent-[#E37439]" /> Publicado: el cliente lo ve</label>
        </DialogoMotivo>
      )}
      {borrar && <DialogoMotivo titulo="Borrar avance" detalle={`«${borrar.titulo}» se borra y no se puede recuperar.`} boton="Borrar" peligro sinMotivo onCerrar={() => setBorrar(null)} onConfirmar={() => borrarTrabajo(borrar.id)} />}
    </section>
  );
}
