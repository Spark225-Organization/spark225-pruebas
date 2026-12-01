// Modo programador › Bloques y páginas (Bloque 9). Ordena y oculta las secciones
// de cada pantalla, agrega bloques propios (texto, enlaces, embebido de dominios
// permitidos, lista y contador de materiales) y crea páginas nuevas. Todo va al
// mismo borrador: se ve en vivo y se publica con nota.
import { useState } from "react";
import { ArrowUp, ArrowDown, Eye, EyeOff, Trash2, Plus, ChevronDown, Type, Link2, MonitorPlay, List, Hash, FileText } from "lucide-react";
import {
  PAGINAS_COMPONIBLES, DOMINIOS_EMBEBIDO, embebidoPermitido, esUrlSegura,
  type DatosConfig, type Bloque, type Entrada, type RolMenu, type PaginaPropia,
} from "@/lib/configBase";
import { cn } from "@/lib/utils";

const TIPOS: { tipo: Bloque["tipo"]; nombre: string; Ico: typeof Type }[] = [
  { tipo: "texto", nombre: "Texto", Ico: Type },
  { tipo: "enlaces", nombre: "Enlaces", Ico: Link2 },
  { tipo: "embebido", nombre: "Embebido", Ico: MonitorPlay },
  { tipo: "lista", nombre: "Lista de materiales", Ico: List },
  { tipo: "contador", nombre: "Contador", Ico: Hash },
];
const ROLES: [RolMenu, string][] = [["admin", "Admin"], ["medical", "Médico"], ["creative", "Diseño"], ["veeva", "Veeva"]];
const GRUPOS: [string, string][] = [["todos", "Activos"], ["revisar", "Por revisar"], ["desarrollo", "En desarrollo"], ["aprobado", "Aprobados"], ["entregado", "Entregados"], ["vencidos", "Vencidos"]];
const campo = "h-9 w-full rounded-lg border border-border bg-background px-2.5 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20";
const nuevoBloque = (tipo: Bloque["tipo"]): Bloque =>
  tipo === "texto" ? { tipo, titulo: "", texto: "" }
  : tipo === "enlaces" ? { tipo, titulo: "", enlaces: [] }
  : tipo === "embebido" ? { tipo, titulo: "", url: "", alto: 420 }
  : { tipo, titulo: "", filtro: { grupo: "todos", soloMios: false, max: 5 } };

export function EditorBloques({ d, cambiar }: { d: DatosConfig; cambiar: (nd: DatosConfig) => void }) {
  const [sel, setSel] = useState<{ tipo: "pantalla" | "pagina"; id: string }>({ tipo: "pantalla", id: "portal.inicio" });
  const [abierto, setAbierto] = useState<string | null>(null);

  const setBloque = (id: string, b: Bloque) => cambiar({ ...d, bloques: { ...d.bloques, [id]: b } });
  const agregar = (tipo: Bloque["tipo"]) => {
    const id = `b-${Date.now().toString(36)}`;
    const bloques = { ...d.bloques, [id]: nuevoBloque(tipo) };
    if (sel.tipo === "pantalla") cambiar({ ...d, bloques, composicion: { ...d.composicion, [sel.id]: [{ id }, ...(d.composicion[sel.id] ?? [])] } });
    else cambiar({ ...d, bloques, paginas: d.paginas.map((p) => (p.slug === sel.id ? { ...p, bloques: [...p.bloques, id] } : p)) });
    setAbierto(id);
  };
  const quitarBloque = (id: string) => {
    const bloques = { ...d.bloques };
    delete bloques[id];
    cambiar({
      ...d,
      bloques,
      composicion: Object.fromEntries(Object.entries(d.composicion).map(([k, v]) => [k, v.filter((e) => e.id !== id)])),
      paginas: d.paginas.map((p) => ({ ...p, bloques: p.bloques.filter((b) => b !== id) })),
    });
  };
  const pagina = sel.tipo === "pagina" ? d.paginas.find((p) => p.slug === sel.id) : null;
  const setPagina = (x: Partial<PaginaPropia>) => {
    const nueva = { ...pagina!, ...x };
    cambiar({ ...d, paginas: d.paginas.map((p) => (p.slug === sel.id ? nueva : p)) });
    if (x.slug) setSel({ tipo: "pagina", id: x.slug });
  };
  const nuevaPagina = () => {
    let n = 1;
    while (d.paginas.some((p) => p.slug === `pagina-${n}`)) n++;
    const p: PaginaPropia = { slug: `pagina-${n}`, titulo: "Página nueva", audiencia: "clientes", bloques: [], enMenu: false };
    cambiar({ ...d, paginas: [...d.paginas, p] });
    setSel({ tipo: "pagina", id: p.slug });
  };

  // Entradas de lo seleccionado: secciones del código y bloques (pantalla) o solo bloques (página).
  const entradas: Entrada[] = sel.tipo === "pantalla" ? d.composicion[sel.id] ?? [] : (pagina?.bloques ?? []).map((id) => ({ id }));
  const setEntradas = (es: Entrada[]) => {
    if (sel.tipo === "pantalla") cambiar({ ...d, composicion: { ...d.composicion, [sel.id]: es } });
    else setPagina({ bloques: es.map((e) => e.id) });
  };
  const def = sel.tipo === "pantalla" ? PAGINAS_COMPONIBLES[sel.id] : null;
  const internos = sel.tipo === "pantalla" ? def?.audiencia === "equipo" : pagina?.audiencia === "equipo";

  return (
    <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)] [&>*]:min-w-0">
      <nav aria-label="Qué editar" className="space-y-4">
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">Pantallas</p>
          <ul className="space-y-0.5">
            {Object.entries(PAGINAS_COMPONIBLES).map(([id, p]) => (
              <li key={id}>
                <button type="button" onClick={() => { setSel({ tipo: "pantalla", id }); setAbierto(null); }} aria-current={sel.id === id ? "true" : undefined} className={cn("w-full rounded-lg px-3 py-2 text-left text-sm", sel.id === id ? "bg-[#0E1E2A] font-semibold text-white dark:bg-white/10" : "hover:bg-muted")}>
                  {p.nombre}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">Páginas propias</p>
          <ul className="space-y-0.5">
            {d.paginas.map((p) => (
              <li key={p.slug}>
                <button type="button" onClick={() => { setSel({ tipo: "pagina", id: p.slug }); setAbierto(null); }} aria-current={sel.id === p.slug ? "true" : undefined} className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm", sel.id === p.slug ? "bg-[#0E1E2A] font-semibold text-white dark:bg-white/10" : "hover:bg-muted")}>
                  <FileText className="h-3.5 w-3.5 shrink-0 opacity-60" /> <span className="truncate">{p.titulo}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={nuevaPagina} className="mt-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#E37439] hover:bg-[#E37439]/10"><Plus className="h-4 w-4" /> Nueva página</button>
        </div>
      </nav>

      <div className="space-y-4">
        {pagina && (
          <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted-foreground">Título</span><input value={pagina.titulo} onChange={(e) => setPagina({ titulo: e.target.value.slice(0, 60) })} className={campo} /></label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">Dirección · /p/…</span>
              <input value={pagina.slug} onChange={(e) => { const v = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 40); if (v.length >= 2 && !d.paginas.some((p) => p.slug === v && p !== pagina)) setPagina({ slug: v }); }} className={cn(campo, "font-mono")} />
            </label>
            <div>
              <p className="mb-1 text-xs font-semibold text-muted-foreground">Para</p>
              <div className="flex w-fit rounded-xl bg-muted p-1">
                {([["clientes", "Clientes"], ["equipo", "Equipo"]] as const).map(([v, t]) => (
                  <button key={v} type="button" onClick={() => setPagina({ audiencia: v })} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", pagina.audiencia === v ? "bg-card shadow-sm" : "text-muted-foreground")}>{t}</button>
                ))}
              </div>
            </div>
            <div className="flex items-end justify-between gap-2">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#E37439]" checked={pagina.enMenu} onChange={(e) => setPagina({ enMenu: e.target.checked })} /> En el menú</label>
              <button type="button" onClick={() => { cambiar({ ...d, paginas: d.paginas.filter((p) => p !== pagina) }); setSel({ tipo: "pantalla", id: "portal.inicio" }); }} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-[#B23A3A] hover:bg-[#C43D3D]/10"><Trash2 className="h-4 w-4" /> Quitar página</button>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-border bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
            <p className="mr-auto text-sm font-bold">{def?.nombre ?? pagina?.titulo}</p>
            <span className="text-xs text-muted-foreground">Agregar:</span>
            {TIPOS.map(({ tipo, nombre, Ico }) => (
              <button key={tipo} type="button" onClick={() => agregar(tipo)} title={nombre} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:border-[#E37439] hover:text-[#E37439]">
                <Ico className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{nombre}</span>
              </button>
            ))}
          </div>
          {!entradas.length ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Sin bloques. Agrega uno con los botones de arriba.</p>
          ) : (
            <ol className="divide-y divide-border">
              {entradas.map((e, i) => {
                const b = d.bloques[e.id];
                const seccion = def?.secciones.find((x) => x.id === e.id);
                const t = b && TIPOS.find((x) => x.tipo === b.tipo)!;
                const roles = e.roles?.length ? e.roles : ROLES.map(([r]) => r);
                const mover = (dir: -1 | 1) => { const n = [...entradas]; [n[i], n[i + dir]] = [n[i + dir], n[i]]; setEntradas(n); };
                return (
                  <li key={e.id} className={cn(e.oculto && "opacity-50")}>
                    <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                      {t ? <t.Ico className="h-4 w-4 shrink-0 text-[#E37439]" /> : <span className="h-4 w-4 shrink-0 rounded border-2 border-muted-foreground/40" />}
                      <button type="button" disabled={!b} onClick={() => setAbierto(abierto === e.id ? null : e.id)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm">
                        <span className={cn("truncate", b ? "font-semibold" : "text-foreground")}>{b ? b.titulo || t!.nombre : seccion?.nombre ?? e.id}</span>
                        {b && <span className="shrink-0 rounded bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground">{t!.nombre}</span>}
                        {b && <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform", abierto === e.id && "rotate-180")} />}
                      </button>
                      {internos && sel.tipo === "pantalla" && (
                        <span className="flex gap-1">
                          {ROLES.map(([r, nombre]) => {
                            const on = roles.includes(r);
                            return <button key={r} type="button" aria-pressed={on} onClick={() => { const n = on ? roles.filter((x) => x !== r) : [...roles, r]; setEntradas(entradas.map((x, k) => (k === i ? { ...x, roles: n.length === ROLES.length ? undefined : n } : x))); }} className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-semibold", on ? "bg-[#0E1E2A]/10 dark:bg-white/15" : "text-muted-foreground line-through")}>{nombre}</button>;
                          })}
                        </span>
                      )}
                      <span className="flex items-center">
                        <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => mover(-1)} className="rounded p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button type="button" aria-label="Bajar" disabled={i === entradas.length - 1} onClick={() => mover(1)} className="rounded p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                        {sel.tipo === "pantalla" && <button type="button" aria-label={e.oculto ? "Mostrar" : "Ocultar"} onClick={() => setEntradas(entradas.map((x, k) => (k === i ? { ...x, oculto: !x.oculto || undefined } : x)))} className="rounded p-1.5 text-muted-foreground hover:bg-muted">{e.oculto ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>}
                        {b && <button type="button" aria-label="Quitar bloque" onClick={() => quitarBloque(e.id)} className="rounded p-1.5 text-muted-foreground hover:bg-[#C43D3D]/10 hover:text-[#B23A3A]"><Trash2 className="h-3.5 w-3.5" /></button>}
                      </span>
                    </div>
                    {b && abierto === e.id && <FormBloque b={b} internos={!!internos} onCambio={(nb) => setBloque(e.id, nb)} />}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

function FormBloque({ b, internos, onCambio }: { b: Bloque; internos: boolean; onCambio: (b: Bloque) => void }) {
  const [nuevo, setNuevo] = useState({ etiqueta: "", url: "" });
  return (
    <div className="space-y-3 border-t border-dashed border-border bg-muted/30 px-4 py-4">
      <label className="block"><span className="mb-1 block text-xs font-semibold text-muted-foreground">Título</span><input value={b.titulo} onChange={(e) => onCambio({ ...b, titulo: e.target.value.slice(0, 60) })} className={campo} /></label>
      {b.tipo === "texto" && (
        <label className="block"><span className="mb-1 block text-xs font-semibold text-muted-foreground">Texto</span><textarea value={b.texto ?? ""} onChange={(e) => onCambio({ ...b, texto: e.target.value.slice(0, 2000) })} rows={4} className="w-full rounded-lg border border-border bg-background p-2.5 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" /></label>
      )}
      {b.tipo === "enlaces" && (
        <div>
          <ul className="space-y-1">
            {(b.enlaces ?? []).map((l, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <span className="font-medium">{l.etiqueta}</span><span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{l.url}</span>
                <button type="button" aria-label="Quitar enlace" onClick={() => onCambio({ ...b, enlaces: (b.enlaces ?? []).filter((_, k) => k !== i) })} className="rounded p-1 text-muted-foreground hover:text-[#B23A3A]"><Trash2 className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            <input value={nuevo.etiqueta} onChange={(e) => setNuevo({ ...nuevo, etiqueta: e.target.value.slice(0, 40) })} placeholder="Nombre" aria-label="Nombre del enlace del bloque" className={cn(campo, "w-36")} />
            <input value={nuevo.url} onChange={(e) => setNuevo({ ...nuevo, url: e.target.value.trim() })} placeholder="https://…" aria-label="Dirección del enlace del bloque" className={cn(campo, "min-w-[10rem] flex-1", nuevo.url && !esUrlSegura(nuevo.url) && "border-[#C43D3D]")} />
            <button type="button" disabled={!nuevo.etiqueta || !esUrlSegura(nuevo.url)} onClick={() => { onCambio({ ...b, enlaces: [...(b.enlaces ?? []), nuevo] }); setNuevo({ etiqueta: "", url: "" }); }} className="h-9 rounded-lg px-3 text-sm font-semibold text-[#E37439] hover:bg-[#E37439]/10 disabled:opacity-40">Agregar</button>
          </div>
        </div>
      )}
      {b.tipo === "embebido" && (
        <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">Dirección (https)</span>
            <input value={b.url ?? ""} onChange={(e) => onCambio({ ...b, url: e.target.value.trim() })} className={cn(campo, b.url && !embebidoPermitido(b.url) && "border-[#C43D3D]")} />
            <span className="mt-1 block text-[11px] text-muted-foreground">Solo: {DOMINIOS_EMBEBIDO.join(", ")}</span>
          </label>
          <label className="block"><span className="mb-1 block text-xs font-semibold text-muted-foreground">Alto (px)</span><input type="number" min={200} max={900} value={b.alto ?? 420} onChange={(e) => onCambio({ ...b, alto: Number(e.target.value) })} className={campo} /></label>
        </div>
      )}
      {(b.tipo === "lista" || b.tipo === "contador") && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">Materiales</span>
            <select value={b.filtro?.grupo ?? "todos"} onChange={(e) => onCambio({ ...b, filtro: { ...b.filtro!, grupo: e.target.value as any } })} className={campo}>
              {GRUPOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
          {b.tipo === "lista" && <label className="block"><span className="mb-1 block text-xs font-semibold text-muted-foreground">Cuántos</span><input type="number" min={1} max={20} value={b.filtro?.max ?? 5} onChange={(e) => onCambio({ ...b, filtro: { ...b.filtro!, max: Number(e.target.value) } })} className={cn(campo, "w-20")} /></label>}
          {internos && <label className="flex h-9 items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#E37439]" checked={!!b.filtro?.soloMios} onChange={(e) => onCambio({ ...b, filtro: { ...b.filtro!, soloMios: e.target.checked } })} /> Solo los de quien mira</label>}
          <p className="w-full text-[11px] text-muted-foreground">Cada persona ve solo lo que la base le deja ver: un cliente, solo lo de su laboratorio.</p>
        </div>
      )}
    </div>
  );
}
