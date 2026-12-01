// Bitácora de acciones con poderes (Bloque 1). Solo la leen quienes tienen
// poderes (lo exige la base); nadie la edita ni la borra. Filtros y CSV.
import { useEffect, useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { usePulso } from "@/lib/pulso";
import { ACCIONES, MODOS, usePoderes, type Poder } from "@/lib/poderes";
import { cn } from "@/lib/utils";

export type FilaBitacora = {
  id: string;
  at?: string;
  created_at?: string;
  actor_id: string;
  actor_nombre?: string | null;
  accion: string;
  objeto?: string | null;
  objeto_id?: string | null;
  material_id?: string | null;
  cliente_id?: string | null;
  antes?: unknown;
  despues?: unknown;
  motivo?: string | null;
};

const cuando = (f: FilaBitacora) => f.at ?? f.created_at ?? "";
const fechaHora = (s: string) =>
  s ? new Date(s).toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
const que = (f: FilaBitacora) => {
  const base = ACCIONES[f.accion] ?? f.accion.replace(/_/g, " ");
  const obj = f.objeto && (f.objeto in MODOS ? MODOS[f.objeto as Poder].nombre.toLowerCase().replace("modo ", "") : f.objeto);
  if (!obj) return base;
  return /( a| de| como|Reasignó|papelera|Restauró|siempre|Archivó|solicitud|sobre|anuncio|pieza|checklist)$/.test(base) ? `${base} ${obj}` : `${base} · ${obj}`;
};
const json = (v: unknown) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));

export function Bitacora({ soloAcciones, titulo = "Bitácora" }: { soloAcciones?: string[]; titulo?: string }) {
  const { registrar } = usePoderes();
  const pulso = usePulso();
  const [filas, setFilas] = useState<FilaBitacora[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [persona, setPersona] = useState("");
  const [accion, setAccion] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data, error } = await (supabase.from("auditoria") as any).select("*").order("at", { ascending: false }).limit(1000);
      if (!vivo) return;
      setError(error ? String(error.message ?? error) : null);
      setFilas(((data ?? []) as FilaBitacora[]).sort((a, b) => cuando(b).localeCompare(cuando(a))));
    })();
    return () => { vivo = false; };
  }, [pulso]);

  const base = useMemo(() => (filas ?? []).filter((f) => !soloAcciones || soloAcciones.includes(f.accion)), [filas, soloAcciones]);
  const personas = useMemo(() => [...new Map(base.map((f) => [f.actor_id, f.actor_nombre ?? f.actor_id])).entries()], [base]);
  const acciones = useMemo(() => [...new Set(base.map((f) => f.accion))], [base]);
  const vista = base.filter(
    (f) =>
      (!persona || f.actor_id === persona) &&
      (!accion || f.accion === accion) &&
      (!desde || cuando(f).slice(0, 10) >= desde) &&
      (!hasta || cuando(f).slice(0, 10) <= hasta) &&
      (!texto || [f.actor_nombre, que(f), f.motivo, json(f.antes), json(f.despues)].join(" ").toLowerCase().includes(texto.toLowerCase())),
  );

  const exportar = async () => {
    const cab = ["fecha", "persona", "accion", "objeto", "objeto_id", "material_id", "cliente_id", "antes", "despues", "motivo"];
    const celda = (v: unknown) => `"${json(v).replace(/"/g, '""')}"`;
    const csv = [cab.join(","), ...vista.map((f) => [cuando(f), f.actor_nombre, f.accion, f.objeto, f.objeto_id, f.material_id, f.cliente_id, f.antes, f.despues, f.motivo].map(celda).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `bitacora-ssam-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    const e = await registrar({ accion: "exportar_bitacora", despues: { filas: vista.length } });
    if (e) toast.error(e);
  };

  const campo = "h-9 rounded-lg border border-border bg-background px-2.5 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20";
  return (
    <section aria-label={titulo}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-base font-bold text-foreground">
          {titulo} <span className="font-normal tabular-nums text-muted-foreground">· {vista.length}</span>
        </h2>
        <label className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar" aria-label="Buscar en la bitácora" className={cn(campo, "w-40 pl-8 sm:w-52")} />
        </label>
        <select value={persona} onChange={(e) => setPersona(e.target.value)} aria-label="Persona" className={campo}>
          <option value="">Todas las personas</option>
          {personas.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
        <select value={accion} onChange={(e) => setAccion(e.target.value)} aria-label="Acción" className={campo}>
          <option value="">Todas las acciones</option>
          {acciones.map((a) => <option key={a} value={a}>{ACCIONES[a] ?? a}</option>)}
        </select>
        <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} aria-label="Desde" title="Desde" className={campo} />
        <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} aria-label="Hasta" title="Hasta" className={campo} />
        <button type="button" onClick={exportar} disabled={!vista.length} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold text-foreground hover:border-[#E37439] hover:text-[#E37439] disabled:opacity-40">
          <Download className="h-4 w-4" /> CSV
        </button>
      </div>

      {error && <p className="rounded-xl bg-[#D64545]/10 px-4 py-3 text-sm text-[#B23A3A]">{error}</p>}
      {filas === null ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-11 animate-pulse rounded-lg bg-muted" />)}</div>
      ) : !vista.length ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Sin registros con estos filtros.</p>
      ) : (
        <ol className="divide-y divide-border rounded-xl border border-border bg-card">
          {vista.slice(0, 300).map((f) => (
            <li key={f.id} className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 px-4 py-2.5 text-sm xl:grid-cols-[110px_150px_1fr]">
              <time className="tabular-nums text-xs text-muted-foreground xl:text-sm">{fechaHora(cuando(f))}</time>
              <span className="truncate font-semibold text-foreground">{f.actor_nombre ?? "—"}</span>
              <span className="col-span-2 text-foreground xl:col-span-1">
                {que(f)}
                {f.motivo && <span className="text-muted-foreground"> — {f.motivo}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">Nadie puede editar ni borrar estos registros.</p>
    </section>
  );
}
