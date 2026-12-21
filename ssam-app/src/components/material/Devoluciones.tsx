// Control 3 (retrabajos, dic 2026): cada devolución lleva su motivo.
// - «Devolver con motivo»: el equipo regresa el material desde una revisión.
// - Las devoluciones del cliente se clasifican aquí (origen = cliente).
// Origen, tipo (prevenible / criterio / alcance), causas, severidad y piezas hermanas.
// Así el tablero mide aparte el retrabajo prevenible y los cambios del cliente.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Undo2, ClipboardList } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { mutateDevolver } from "@/data/operacion";
import { versionVigente } from "@/lib/versionExacta";
import { DialogoMotivo } from "@/components/poderes/Dialogo";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import type { Material } from "@/lib/api-types";
import { cn } from "@/lib/utils";

export const ORIGENES = [
  ["medical", "Medical Spark"],
  ["produccion", "Revisión de producción"],
  ["direccion", "Dirección"],
  ["cliente", "Cliente"],
  ["regulatorio", "CRC / regulatorio"],
] as const;
export const TIPOS = [
  ["prevenible", "Error que pudimos detectar", "Contradice la fuente o el criterio vigente que ya teníamos."],
  ["criterio", "Cambio de criterio", "El cliente o el revisor cambió lo que pide."],
  ["alcance", "Cambio de alcance o insumo nuevo", "Llegó información o una petición nueva."],
] as const;
export const CAUSAS = [
  ["contenido_clinico", "Contenido clínico"],
  ["referencias", "Referencias"],
  ["terminologia", "Terminología"],
  ["legibilidad", "Legibilidad y jerarquía"],
  ["grafico", "Gráfico o algoritmo"],
  ["marca_regulatorio", "Marca o regulatorio"],
  ["paquete", "Paquete de entrega"],
] as const;
const nombre = (lista: readonly (readonly string[])[], id: string) => lista.find((x) => x[0] === id)?.[1] ?? id;

/** Desde qué etapas se devuelve, a dónde regresa y quién suele devolver. */
const DEVOLVER: Record<string, { a: string; origen: string }> = {
  revision_direccion: { a: "desarrollo_medico", origen: "direccion" },
  revision_direccion_grafico: { a: "desarrollo_grafico", origen: "direccion" },
  validacion_medica_final: { a: "desarrollo_grafico", origen: "medical" },
  sometimiento_final: { a: "desarrollo_grafico", origen: "regulatorio" },
  crc: { a: "desarrollo_grafico", origen: "regulatorio" },
};
export const puedeDevolver = (status: string) => status in DEVOLVER;

/** Causa → catálogo motivo_devolucion de la base (para el historial de etapas). */
function motivoBase(tipo: string, causas: string[]) {
  if (tipo === "alcance") return "solicitud_fuera_plan";
  const c = causas[0];
  return c === "referencias" ? "referencias_incorrectas" : c === "contenido_clinico" ? "contenido_no_sustentado" : c === "terminologia" ? "ortografia_redaccion" : c === "legibilidad" || c === "grafico" ? "error_diseno" : "otro";
}

// Grupo con título (div, no label: adentro hay varios botones).
function Grupo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={etiqueta}>
      <span className="mb-1 block text-xs font-semibold text-muted-foreground">{etiqueta}</span>
      {children}
    </div>
  );
}

type Devolucion = { id: string; at: string; etapa: string; origen: string; tipo: string; causas: string[]; severidad: string; detalle: string | null; approval_id: string | null; hermanas: string[] };

function Fichas({ opciones, valor, onCambio, multiple = false }: { opciones: readonly (readonly string[])[]; valor: string[]; onCambio: (v: string[]) => void; multiple?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {opciones.map(([id, n]) => {
        const on = valor.includes(id);
        return (
          <button key={id} type="button" aria-pressed={on} onClick={() => onCambio(multiple ? (on ? valor.filter((x) => x !== id) : [...valor, id]) : [id])}
            className={cn("h-8 rounded-full border px-3 text-xs font-semibold transition-colors active:scale-[0.97]", on ? "border-[#E37439] bg-[#E37439] text-white" : "border-border bg-background text-foreground/80 hover:border-foreground/30")}>
            {n}
          </button>
        );
      })}
    </div>
  );
}

/** Formulario de la devolución (interna o del cliente). */
function DialogoDevolucion({ material, materiales, origenInicial, approvalId, mueve, onCerrar, onListo }: {
  material: Material; materiales: Material[]; origenInicial: string; approvalId?: string | null; mueve: boolean; onCerrar: () => void; onListo: () => void;
}) {
  const [origen, setOrigen] = useState(origenInicial);
  const [tipo, setTipo] = useState<string>("");
  const [causas, setCausas] = useState<string[]>([]);
  const [severidad, setSeveridad] = useState("menor");
  const [hermanas, setHermanas] = useState<string[]>([]);
  const destino = DEVOLVER[material.status]?.a;
  const productoId = (material as any).product_id ?? (material as any).producto_id;
  const posibles = useMemo(
    () => materiales.filter((m) => m.id !== material.id && ((m as any).product_id ?? (m as any).producto_id) === productoId && !["archivado", "implementado"].includes(m.status)),
    [materiales, material.id, productoId],
  );
  return (
    <DialogoMotivo
      titulo={mueve ? "Devolver con motivo" : "Clasificar la devolución del cliente"}
      detalle={mueve ? "El material regresa a desarrollo. El motivo sirve para medir el retrabajo que pudimos evitar." : "El cliente pidió cambios. Clasifícalos para medir el retrabajo."}
      boton={mueve ? "Devolver" : "Guardar"}
      amplio
      listo={!!tipo && causas.length > 0}
      onCerrar={onCerrar}
      onConfirmar={async (detalle) => {
        const v = await versionVigente(material.id);
        if (mueve && destino) {
          const r = await mutateDevolver(material.id, destino, motivoBase(tipo, causas), detalle);
          if (r.error) return r.error;
        }
        const { error } = await (supabase.from("devoluciones") as any).insert({
          material_id: material.id,
          version_id: v?.id ?? null,
          approval_id: approvalId ?? null,
          etapa: material.status,
          regresa_a: mueve ? destino : null,
          origen, tipo, causas, severidad, detalle,
          hermanas: tipo === "criterio" ? hermanas : [],
        });
        if (error) {
          if (mueve) toast.warning("El material regresó, pero el motivo no se guardó: falta activar las devoluciones en la base (SQL 23).");
          else return /devoluciones/.test(error.message) ? "Falta activar las devoluciones en la base (SQL 23)." : error.message;
        } else toast.success(mueve ? "Material devuelto con su motivo." : "Devolución clasificada.");
        onListo();
        return null;
      }}
    >
      <Grupo etiqueta="¿Quién lo devuelve?"><Fichas opciones={ORIGENES} valor={[origen]} onCambio={(v) => setOrigen(v[0])} /></Grupo>
      <div>
        <span className="mb-1 block text-xs font-semibold text-muted-foreground">¿Qué tipo de cambio es?</span>
        <div className="grid gap-1.5">
          {TIPOS.map(([id, n, d]) => (
            <button key={id} type="button" role="radio" aria-checked={tipo === id} onClick={() => setTipo(id)}
              className={cn("rounded-xl border px-3 py-2 text-left transition-colors", tipo === id ? "border-[#E37439] bg-[#E37439]/[0.07]" : "border-border hover:border-foreground/30")}>
              <span className="block text-sm font-semibold">{n}</span>
              <span className="block text-[11px] text-muted-foreground">{d}</span>
            </button>
          ))}
        </div>
      </div>
      <Grupo etiqueta="Causa (una o varias)"><Fichas opciones={CAUSAS} valor={causas} onCambio={setCausas} multiple /></Grupo>
      <Grupo etiqueta="Severidad"><Fichas opciones={[["menor", "Menor"], ["critica", "Crítica: cambia el significado"]]} valor={[severidad]} onCambio={(v) => setSeveridad(v[0])} /></Grupo>
      {tipo === "criterio" && (
        <Grupo etiqueta="Piezas hermanas que hay que revalidar">
          {posibles.length ? (
            <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
              {posibles.map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-[#E37439]" checked={hermanas.includes(m.id)} onChange={(e) => setHermanas(e.target.checked ? [...hermanas, m.id] : hermanas.filter((x) => x !== m.id))} />
                  <span className="truncate">{m.folio ? `#${m.folio} · ` : ""}{m.name}</span>
                </label>
              ))}
            </div>
          ) : <p className="text-xs text-muted-foreground">No hay otras piezas activas del mismo producto.</p>}
        </Grupo>
      )}
    </DialogoMotivo>
  );
}

/** Botón «Devolver con motivo» (equipo, en etapas de revisión). */
export function DevolverMaterial({ material, materiales, onDone }: { material: Material; materiales: Material[]; onDone: () => void }) {
  const [abierto, setAbierto] = useState(false);
  if (!puedeDevolver(material.status)) return null;
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted">
        <Undo2 className="h-4 w-4" /> Devolver con motivo
      </button>
      {abierto && <DialogoDevolucion material={material} materiales={materiales} origenInicial={DEVOLVER[material.status].origen} mueve onCerrar={() => setAbierto(false)} onListo={onDone} />}
    </>
  );
}

/** Tarjeta: devoluciones del material y devoluciones del cliente sin clasificar. */
export function DevolucionesCard({ material, materiales, recarga }: { material: Material; materiales: Material[]; recarga?: string }) {
  const [lista, setLista] = useState<Devolucion[] | null>(null);
  const [sinClasificar, setSinClasificar] = useState<{ id: string; created_at: string; comentario: string | null }[]>([]);
  const [clasificando, setClasificando] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const [falta, setFalta] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const [d, a] = await Promise.all([
        (supabase.from("devoluciones") as any).select("*").eq("material_id", material.id),
        (supabase.from("approvals") as any).select("id, decision, created_at, comentario").eq("material_id", material.id),
      ]);
      if (!vivo) return;
      if (d.error) {
        setFalta(true);
        setLista([]);
        return;
      }
      const devs = ((d.data ?? []) as Devolucion[]).sort((x, y) => y.at.localeCompare(x.at));
      setLista(devs);
      const ya = new Set(devs.map((x) => x.approval_id).filter(Boolean));
      setSinClasificar(((a.data ?? []) as any[]).filter((x) => ["changes_requested", "cambios", "rejected"].includes(x.decision) && !ya.has(x.id)));
    })();
    return () => {
      vivo = false;
    };
  }, [material.id, n, recarga]);

  if (falta || !lista || (!lista.length && !sinClasificar.length)) return null;
  const titulo = (id: string) => materiales.find((m) => m.id === id);
  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg"><ClipboardList className="h-4 w-4 text-[#E37439]" /> Devoluciones</CardTitle>
        <CardDescription>Cada regreso con su motivo, para medir el retrabajo que pudimos evitar.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {sinClasificar.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#D99A12]/40 bg-[#FFFAEE] p-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[#7A4B00]">El cliente pidió cambios el {new Date(a.created_at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</p>
              {a.comentario && <p className="truncate text-xs text-[#7A4B00]/80">«{a.comentario}»</p>}
            </div>
            <button type="button" onClick={() => setClasificando(a.id)} className="rounded-lg bg-[#0E1E2A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1B2D3C]">Clasificar</button>
          </div>
        ))}
        {lista.map((d) => (
          <div key={d.id} className="rounded-xl border border-border p-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className={cn("rounded-md px-1.5 py-0.5 font-semibold", d.tipo === "prevenible" ? "bg-[#C8102E]/10 text-[#A30D25]" : "bg-muted text-muted-foreground")}>{nombre(TIPOS, d.tipo)}</span>
              {d.severidad === "critica" && <span className="rounded-md bg-[#C8102E] px-1.5 py-0.5 font-semibold text-white">Crítica</span>}
              <span className="text-muted-foreground">{nombre(ORIGENES, d.origen)} · {new Date(d.at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</span>
            </div>
            <p className="mt-1 text-sm font-semibold">{d.causas.map((c) => nombre(CAUSAS, c)).join(", ")}</p>
            {d.detalle && <p className="text-sm text-muted-foreground">{d.detalle}</p>}
            {d.hermanas?.length > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">Revalidar: {d.hermanas.map((h) => { const m = titulo(h); return m ? (m.folio ? `#${m.folio}` : m.name) : "pieza"; }).join(", ")}</p>
            )}
          </div>
        ))}
      </CardContent>
      {clasificando && (
        <DialogoDevolucion material={material} materiales={materiales} origenInicial="cliente" approvalId={clasificando} mueve={false} onCerrar={() => setClasificando(null)} onListo={() => setN((x) => x + 1)} />
      )}
    </Card>
  );
}

/** Resumen del retrabajo para reportes: prevenible contra cambios del cliente. */
export function useResumenRetrabajo() {
  const [datos, setDatos] = useState<Devolucion[] | null>(null);
  useEffect(() => {
    (supabase.from("devoluciones") as any).select("*").then(({ data, error }: any) => setDatos(error ? [] : data ?? []));
  }, []);
  return datos;
}

export function ResumenRetrabajo() {
  const d = useResumenRetrabajo();
  if (!d) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;
  const por = (k: string) => d.filter((x) => x.tipo === k).length;
  const causas = CAUSAS.map(([id, n]) => [n, d.filter((x) => x.causas?.includes(id)).length] as const).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...causas.map(([, c]) => c));
  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Retrabajo</CardTitle>
        <CardDescription>Devoluciones con motivo: lo que pudimos evitar, aparte de los cambios del cliente.</CardDescription>
      </CardHeader>
      <CardContent>
        {!d.length ? (
          <p className="text-sm text-muted-foreground">Aún no hay devoluciones registradas con motivo.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
            <div className="space-y-3">
              <div>
                <p className="text-3xl font-bold tabular-nums text-[#A30D25]">{por("prevenible")}</p>
                <p className="text-xs font-semibold text-muted-foreground">prevenibles</p>
              </div>
              <p className="text-sm tabular-nums text-muted-foreground">{por("criterio")} cambio de criterio · {por("alcance")} de alcance</p>
            </div>
            <div className="space-y-1.5">
              {causas.map(([n, c]) => (
                <div key={n} className="grid grid-cols-[150px_1fr_auto] items-center gap-2 text-sm">
                  <span className="truncate text-muted-foreground">{n}</span>
                  <span className="h-2 rounded-full bg-[#E37439]" style={{ width: `${(c / max) * 100}%` }} />
                  <span className="tabular-nums">{c}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

