// Modo programador · Textos y reglas (Bloque 7). Se edita un borrador que se
// guarda solo y se ve en vivo en tu propio SSAM mientras estés en modo
// programador. «Publicar» con nota lo vuelve real para todos y crea una versión;
// cualquier versión se puede llevar al borrador. Vista previa como otro rol o
// como un cliente (en la demo). Menú, tema y bloques llegan en los Bloques 8 y 9.
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { SlidersHorizontal, Type, History, RotateCcw, Eye, X, Search, Upload, PanelsTopLeft, LayoutGrid } from "lucide-react";
import { EditorMenuTema } from "./EditorMenuTema";
import { EditorBloques } from "./EditorBloques";
import { esHex, esUrlSegura, embebidoPermitido } from "@/lib/configBase";
import {
  useConfig, normalizar, validarReglas, variablesInvalidas, REGLAS_BASE, REGLAS_INFO, DICCIONARIO,
  type DatosConfig, type Reglas, type FilaConfig,
} from "@/lib/config";
import { DEMO, DEMO_INTERNOS, DEMO_LABORATORIOS } from "@/lib/demo/demoState";
import { DialogoMotivo } from "@/components/poderes/Dialogo";
import { cn } from "@/lib/utils";

type Pestana = "reglas" | "textos" | "menu" | "bloques" | "versiones";
/** Campos a medio escribir (color o dirección inválidos): no se guardan hasta que estén bien. */
const temaInvalido = (d: DatosConfig) =>
  !esHex(d.tema.acento) || !esHex(d.tema.menuFondo) || (!!d.tema.logo && !esUrlSegura(d.tema.logo)) ||
  Object.values(d.marcaCliente).some((m) => !!m.logo && !esUrlSegura(m.logo)) ||
  Object.values(d.bloques).some((b) => b.tipo === "embebido" && !!b.url && !embebidoPermitido(b.url));
const fh = (s?: string) => (s ? new Date(s).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

export default function PanelProgramador() {
  const { borrador, publicado: publicadoFila, versiones, pendiente, guardarBorrador, publicar, descartar, llevarAlBorrador, marcas } = useConfig();
  // Lo publicado completo incluye las marcas de cada laboratorio, que se guardan aparte.
  const publicado = publicadoFila ? { ...publicadoFila, datos: { ...publicadoFila.datos, marcaCliente: marcas } } : null;
  const [pestana, setPestana] = useState<Pestana>("reglas");
  const [d, setD] = useState<DatosConfig>(() => normalizar(borrador?.datos ?? publicado?.datos));
  const [dlg, setDlg] = useState<"publicar" | "descartar" | { version: FilaConfig } | null>(null);
  const [vista, setVista] = useState<{ nombre: string; name: string; ruta: string } | null>(null);
  const tocado = useRef(false);

  // Si llega otro borrador (otra pestaña, descartar, llevar versión), se toma… salvo mientras escribes.
  useEffect(() => {
    if (!tocado.current) setD(normalizar(borrador?.datos ?? publicado?.datos));
  }, [JSON.stringify(borrador?.datos), JSON.stringify(publicado?.datos)]);
  // Guardado automático del borrador (se ve en vivo en tu SSAM).
  useEffect(() => {
    if (!tocado.current || temaInvalido(d)) return;
    const t = setTimeout(async () => {
      const e = await guardarBorrador(d);
      tocado.current = false;
      if (e) toast.error(e);
    }, 600);
    return () => clearTimeout(t);
  }, [d, guardarBorrador]);
  const cambiar = (nd: DatosConfig) => { tocado.current = true; setD(nd); };

  const errores = validarReglas(d.reglas);
  const conError = temaInvalido(d) || Object.keys(errores).length > 0 || Object.entries(d.textos).some(([k, v]) => variablesInvalidas(k, v).length > 0);
  const cambios = useMemo(() => {
    const p = normalizar(publicado?.datos);
    const r = (Object.keys(d.reglas) as (keyof Reglas)[]).filter((k) => String(d.reglas[k]) !== String(p.reglas[k])).length;
    const t = Object.keys(DICCIONARIO).filter((k) => (d.textos[k] ?? "") !== (p.textos[k] ?? "")).length;
    const otros = (["menu", "enlacesCliente", "tema", "marcaCliente", "composicion", "bloques", "paginas"] as const).filter((k) => JSON.stringify(normalizar(d)[k]) !== JSON.stringify(p[k])).length;
    return r + t + otros;
  }, [d, publicado]);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-4 flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#E37439]">Modo programador</p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Editor del SSAM</h1>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", cambios ? "bg-[#F5C245]/25 text-[#8A6200]" : "bg-muted text-muted-foreground")}>
          {cambios ? `Borrador · ${cambios} ${cambios === 1 ? "cambio" : "cambios"} sin publicar` : "Igual a lo publicado"}
        </span>
        <button type="button" disabled={!pendiente && !cambios} onClick={() => setDlg("descartar")} className="h-10 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted disabled:opacity-40">Descartar</button>
        <button type="button" disabled={!cambios || conError} onClick={() => setDlg("publicar")} title={conError ? "Corrige los valores marcados" : undefined} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#E37439] px-4 text-sm font-semibold text-white transition-transform hover:bg-[#C45B24] active:scale-[0.97] disabled:opacity-40">
          <Upload className="h-4 w-4" /> Publicar
        </button>
      </header>

      <VistaPrevia onAbrir={setVista} />

      <div role="tablist" className="mb-4 mt-5 flex w-fit max-w-full overflow-x-auto rounded-xl bg-muted p-1">
        {([["reglas", SlidersHorizontal, "Reglas"], ["textos", Type, "Textos"], ["menu", PanelsTopLeft, "Menú y tema"], ["bloques", LayoutGrid, "Bloques y páginas"], ["versiones", History, "Versiones"]] as const).map(([v, I, t]) => (
          <button key={v} role="tab" aria-selected={pestana === v} onClick={() => setPestana(v)} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold", pestana === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
            <I className="h-4 w-4" /> {t}
            {v === "versiones" && <span className="text-xs font-normal tabular-nums">{versiones.length}</span>}
          </button>
        ))}
      </div>

      {pestana === "reglas" && <EditorReglas reglas={d.reglas} errores={errores} onCambio={(r) => cambiar({ ...d, reglas: r })} />}
      {pestana === "menu" && <EditorMenuTema d={d} cambiar={cambiar} />}
      {pestana === "bloques" && <EditorBloques d={d} cambiar={cambiar} />}
      {pestana === "textos" && <EditorTextos textos={d.textos} onCambio={(t) => cambiar({ ...d, textos: t })} />}
      {pestana === "versiones" && (
        !versiones.length ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Aún no se ha publicado ninguna versión: el SSAM usa los textos y reglas de siempre.</p>
        ) : (
          <ol className="divide-y divide-border rounded-xl border border-border bg-card">
            {versiones.map((v, i) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{v.nota || "Sin nota"} {i === 0 && <span className="ml-1 rounded bg-[#2E9E5B]/12 px-1.5 py-0.5 text-[11px] font-semibold text-[#1E7D47]">publicada</span>}</span>
                  <span className="block text-xs text-muted-foreground">{fh(v.at)}</span>
                </span>
                <button type="button" onClick={() => setDlg({ version: v })} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted"><RotateCcw className="h-4 w-4" /> Llevar al borrador</button>
              </li>
            ))}
          </ol>
        )
      )}

      {vista && <MarcoVista vista={vista} datos={d} onCerrar={() => setVista(null)} />}

      {dlg === "publicar" && (
        <DialogoMotivo titulo="Publicar cambios" detalle={`${cambios} ${cambios === 1 ? "cambio" : "cambios"}. Todo el SSAM los verá y queda una versión para volver atrás.`} boton="Publicar"
          onCerrar={() => setDlg(null)}
          onConfirmar={async (nota) => { await guardarBorrador(d); const e = await publicar(nota, d); if (!e) toast.success("Publicado"); return e; }} />
      )}
      {dlg === "descartar" && (
        <DialogoMotivo titulo="Descartar el borrador" detalle="El borrador vuelve a ser igual a lo publicado." boton="Descartar" peligro motivoOpcional onCerrar={() => setDlg(null)}
          onConfirmar={async () => { tocado.current = false; const e = await descartar(); if (!e) toast.success("Borrador descartado"); return e; }} />
      )}
      {dlg && typeof dlg === "object" && (
        <DialogoMotivo titulo="Llevar esta versión al borrador" detalle={`«${dlg.version.nota || "Sin nota"}» · ${fh(dlg.version.at)}. Revísala en vista previa; se vuelve real al publicar.`} boton="Llevar al borrador" motivoOpcional onCerrar={() => setDlg(null)}
          onConfirmar={async () => { tocado.current = false; const e = await llevarAlBorrador(dlg.version); if (!e) { toast.success("Versión en el borrador"); setPestana("reglas"); } return e; }} />
      )}
    </div>
  );
}

function EditorReglas({ reglas, errores, onCambio }: { reglas: Reglas; errores: Partial<Record<keyof Reglas, string>>; onCambio: (r: Reglas) => void }) {
  return (
    <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
      {(Object.keys(REGLAS_INFO) as (keyof Reglas)[]).map((k) => {
        const i = REGLAS_INFO[k];
        const v = reglas[k];
        const base = REGLAS_BASE[k];
        const distinto = String(v) !== String(base);
        const err = errores[k];
        return (
          <li key={k} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
            <div className="min-w-[14rem] flex-1">
              <p className="text-sm font-semibold text-foreground">{i.nombre}</p>
              <p className="text-xs text-muted-foreground">{i.ayuda}</p>
            </div>
            <div className="flex items-center gap-2">
              {i.tipo === "si_no" ? (
                <button type="button" role="switch" aria-checked={!!v} aria-label={i.nombre} onClick={() => onCambio({ ...reglas, [k]: !v })} className={cn("relative h-6 w-11 rounded-full transition-colors", v ? "bg-[#E37439]" : "bg-muted-foreground/30")}>
                  <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform", v ? "translate-x-5" : "translate-x-0.5")} />
                </button>
              ) : (
                <label className="flex items-center gap-2">
                  <input
                    value={String(v)}
                    inputMode={i.tipo === "numero" ? "numeric" : "text"}
                    aria-label={i.nombre}
                    aria-invalid={!!err}
                    onChange={(e) => onCambio({ ...reglas, [k]: i.tipo === "numero" ? (e.target.value === "" ? "" : Number(e.target.value.replace(/\D/g, ""))) : e.target.value } as Reglas)}
                    className={cn("h-10 rounded-xl border bg-background px-3 text-sm tabular-nums outline-none focus:ring-2", i.tipo === "numero" ? "w-20 text-right" : "w-36", err ? "border-[#C43D3D] focus:ring-[#C43D3D]/20" : "border-border focus:border-[#E37439] focus:ring-[#E37439]/20")}
                  />
                  {i.unidad && <span className="text-xs text-muted-foreground">{i.unidad}</span>}
                </label>
              )}
              {distinto && (
                <button type="button" onClick={() => onCambio({ ...reglas, [k]: base })} title={`Volver al de siempre (${String(base === true ? "sí" : base === false ? "no" : base)})`} aria-label="Volver al valor de siempre" className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"><RotateCcw className="h-3.5 w-3.5" /></button>
              )}
            </div>
            {err && <p className="w-full text-right text-xs font-semibold text-[#B23A3A]">{err}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function EditorTextos({ textos, onCambio }: { textos: Record<string, string>; onCambio: (t: Record<string, string>) => void }) {
  const [q, setQ] = useState("");
  const claves = Object.keys(DICCIONARIO).filter((k) => !q || `${DICCIONARIO[k].donde} ${textos[k] ?? DICCIONARIO[k].base}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <label className="relative mb-3 block w-64 max-w-full">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar texto" aria-label="Buscar texto" className="h-9 w-full rounded-lg border border-border bg-background pl-8 pr-2 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
      </label>
      <ul className="space-y-3">
        {claves.map((k) => {
          const def = DICCIONARIO[k];
          const valor = textos[k] ?? def.base;
          const malas = variablesInvalidas(k, valor);
          const propio = textos[k] !== undefined && textos[k] !== def.base;
          return (
            <li key={k} className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <p className="mr-auto text-sm font-semibold text-foreground">{def.donde}</p>
                {def.vars.map((v) => (
                  <button key={v} type="button" onClick={() => onCambio({ ...textos, [k]: `${valor}{${v}}` })} title="Agregar al final" className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground/80 hover:bg-[#E37439]/15">{`{${v}}`}</button>
                ))}
                {propio && <button type="button" onClick={() => { const n = { ...textos }; delete n[k]; onCambio(n); }} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted"><RotateCcw className="h-3 w-3" /> El de siempre</button>}
              </div>
              <textarea value={valor} onChange={(e) => onCambio({ ...textos, [k]: e.target.value })} rows={valor.length > 80 ? 3 : 1} aria-label={def.donde} className={cn("w-full resize-y rounded-xl border bg-background p-3 text-sm outline-none focus:ring-2", malas.length ? "border-[#C43D3D] focus:ring-[#C43D3D]/20" : "border-border focus:border-[#E37439] focus:ring-[#E37439]/20")} />
              {malas.length > 0 && <p className="mt-1 text-xs font-semibold text-[#B23A3A]">Esta variable no existe aquí: {malas.map((m) => `{${m}}`).join(", ")}</p>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Botones de vista previa: tu vista (ya en vivo), otro rol interno o un cliente (solo demo). */
function VistaPrevia({ onAbrir }: { onAbrir: (v: { nombre: string; name: string; ruta: string }) => void }) {
  const base = import.meta.env.BASE_URL || "/";
  const chip = "inline-flex h-8 items-center rounded-full border border-border px-3 text-xs font-semibold text-foreground hover:border-[#E37439] hover:text-[#E37439] disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-card px-4 py-3">
      <Eye className="mr-1 h-4 w-4 text-muted-foreground" />
      <span className="mr-2 text-xs text-muted-foreground">Vista previa:</span>
      <span className="inline-flex h-8 items-center rounded-full bg-[#0E1E2A] px-3 text-xs font-semibold text-white dark:bg-white dark:text-[#0E1E2A]">Tu SSAM · en vivo</span>
      {DEMO_INTERNOS.slice(0, 3).map((i) => (
        <button key={i.perfil} type="button" disabled={!DEMO} onClick={() => onAbrir({ nombre: `${i.nombre} · ${i.rol}`, name: `ssam-vista|interno|${i.perfil}`, ruta: `${base}por-entregar` })} className={chip}>{i.rol}</button>
      ))}
      {DEMO_LABORATORIOS.map((l) => (
        <button key={l.empresa} type="button" disabled={!DEMO} onClick={() => onAbrir({ nombre: `Cliente · ${l.nombre}`, name: `ssam-vista|client|${l.empresa}`, ruta: `${base}portal` })} className={chip}>{l.nombre}</button>
      ))}
      {!DEMO && <span className="w-full text-[11px] text-muted-foreground">Ver como otro rol o cliente se habilita en la base real con la prueba del Bloque 10.</span>}
    </div>
  );
}

/** El SSAM como otra persona, en un marco de solo lectura que recibe el borrador. */
function MarcoVista({ vista, datos, onCerrar }: { vista: { nombre: string; name: string; ruta: string }; datos: DatosConfig; onCerrar: () => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const enviar = () => ref.current?.contentWindow?.postMessage({ tipo: "ssam-borrador", datos }, window.location.origin);
  useEffect(() => {
    const oir = (e: MessageEvent) => { if (e.origin === window.location.origin && e.data?.tipo === "ssam-vista-lista") enviar(); };
    window.addEventListener("message", oir);
    return () => window.removeEventListener("message", oir);
  });
  useEffect(() => { enviar(); }, [JSON.stringify(datos)]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCerrar]);
  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#0E1E2A]/60 p-3 sm:p-6" role="dialog" aria-label={`Vista previa: ${vista.nombre}`}>
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 rounded-t-2xl bg-[#0E1E2A] px-4 py-2.5 text-sm text-white">
        <Eye className="h-4 w-4 text-[#F5C245]" />
        <span className="min-w-0 flex-1 truncate"><b>{vista.nombre}</b> · con el borrador · solo lectura</span>
        <button type="button" onClick={onCerrar} aria-label="Cerrar vista previa" className="rounded-full p-1.5 hover:bg-white/10"><X className="h-4 w-4" /></button>
      </div>
      <iframe ref={ref} name={vista.name} src={vista.ruta} title={`Vista previa: ${vista.nombre}`} className="mx-auto w-full max-w-6xl flex-1 rounded-b-2xl bg-white" />
    </div>
  );
}
