// Modo programador › Menú, tema y marca (Bloque 8). Todo va al mismo borrador
// que textos y reglas: se ve en vivo en tu SSAM y se publica con nota.
import { useEffect, useState } from "react";
import { ArrowUp, ArrowDown, Eye, EyeOff, Plus, Trash2, ExternalLink, RotateCcw } from "lucide-react";
import { PRINCIPAL } from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import {
  TEMA_BASE, PALETA_ACENTO, PALETA_MENU, esHex, esUrlSegura,
  type DatosConfig, type ItemMenu, type RolMenu, type Tema,
} from "@/lib/configBase";
import { cn } from "@/lib/utils";

const ROLES: [RolMenu, string][] = [["admin", "Admin"], ["medical", "Médico"], ["creative", "Diseño"], ["veeva", "Veeva"]];
const campo = "h-9 rounded-lg border border-border bg-background px-2.5 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20";
const Seccion = ({ titulo, detalle, children }: { titulo: string; detalle: string; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-border bg-card">
    <header className="border-b border-border px-5 py-3">
      <h2 className="text-sm font-bold text-foreground">{titulo}</h2>
      <p className="text-xs text-muted-foreground">{detalle}</p>
    </header>
    <div className="p-5">{children}</div>
  </section>
);

export function EditorMenuTema({ d, cambiar }: { d: DatosConfig; cambiar: (nd: DatosConfig) => void }) {
  const [clientes, setClientes] = useState<{ id: string; nombre: string }[]>([]);
  useEffect(() => { supabase.from("clients").select("id, nombre").then(({ data }) => setClientes((data ?? []) as any)); }, []);
  const menu = d.menu;
  const setMenu = (m: ItemMenu[]) => cambiar({ ...d, menu: m });
  const setItem = (i: number, x: Partial<ItemMenu>) => setMenu(menu.map((it, k) => (k === i ? { ...it, ...x } : it)));
  const mover = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= menu.length) return;
    const n = [...menu];
    [n[i], n[j]] = [n[j], n[i]];
    setMenu(n);
  };
  const setTema = (x: Partial<Tema>) => cambiar({ ...d, tema: { ...d.tema, ...x } });
  const [nuevo, setNuevo] = useState({ etiqueta: "", url: "" });
  const [nuevoCli, setNuevoCli] = useState({ etiqueta: "", url: "" });

  return (
    <div className="space-y-5">
      <Seccion titulo="Menú del equipo" detalle="Ordena, renombra, oculta o limita por rol. Los enlaces propios abren en otra pestaña.">
        <ol className="divide-y divide-border rounded-xl border border-border">
          {menu.map((it, i) => {
            const base = PRINCIPAL.find((p) => p.href === it.id);
            const Ico = base?.icon ?? ExternalLink;
            const roles = it.roles?.length ? it.roles : ROLES.map(([r]) => r);
            return (
              <li key={it.id} className={cn("flex flex-wrap items-center gap-2 px-3 py-2", it.oculto && "opacity-50")}>
                <Ico className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input value={it.etiqueta ?? ""} placeholder={base?.label ?? it.url} onChange={(e) => setItem(i, { etiqueta: e.target.value.slice(0, 24) || undefined })} aria-label={`Nombre de ${base?.label ?? "enlace"}`} className={cn(campo, "w-40")} />
                <span className="flex flex-wrap gap-1">
                  {ROLES.map(([r, t]) => {
                    const on = roles.includes(r);
                    return (
                      <button key={r} type="button" aria-pressed={on} onClick={() => { const n = on ? roles.filter((x) => x !== r) : [...roles, r]; setItem(i, { roles: n.length === ROLES.length ? undefined : n }); }} className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-semibold", on ? "bg-[#0E1E2A]/10 text-foreground dark:bg-white/15" : "text-muted-foreground line-through")}>{t}</button>
                    );
                  })}
                </span>
                <span className="ml-auto flex items-center">
                  <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)} className="rounded p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label="Bajar" disabled={i === menu.length - 1} onClick={() => mover(i, 1)} className="rounded p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label={it.oculto ? "Mostrar" : "Ocultar"} onClick={() => setItem(i, { oculto: !it.oculto || undefined })} className="rounded p-1.5 text-muted-foreground hover:bg-muted">{it.oculto ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>
                  {it.propio && <button type="button" aria-label="Quitar enlace" onClick={() => setMenu(menu.filter((_, k) => k !== i))} className="rounded p-1.5 text-muted-foreground hover:bg-[#C43D3D]/10 hover:text-[#B23A3A]"><Trash2 className="h-3.5 w-3.5" /></button>}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input value={nuevo.etiqueta} onChange={(e) => setNuevo({ ...nuevo, etiqueta: e.target.value.slice(0, 24) })} placeholder="Nombre del enlace" aria-label="Nombre del enlace" className={cn(campo, "w-40")} />
          <input value={nuevo.url} onChange={(e) => setNuevo({ ...nuevo, url: e.target.value.trim() })} placeholder="https://…" aria-label="Dirección del enlace" className={cn(campo, "min-w-[12rem] flex-1", nuevo.url && !esUrlSegura(nuevo.url) && "border-[#C43D3D]")} />
          <button type="button" disabled={!nuevo.etiqueta.trim() || !esUrlSegura(nuevo.url)} onClick={() => { setMenu([...menu, { id: `enlace-${Date.now()}`, etiqueta: nuevo.etiqueta.trim(), url: nuevo.url, propio: true }]); setNuevo({ etiqueta: "", url: "" }); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#E37439] hover:bg-[#E37439]/10 disabled:opacity-40"><Plus className="h-4 w-4" /> Agregar enlace</button>
        </div>
        {nuevo.url && !esUrlSegura(nuevo.url) && <p className="mt-1 text-xs text-[#B23A3A]">Solo direcciones que empiezan con https://</p>}
      </Seccion>

      <Seccion titulo="Tema" detalle="Color de acento, fondo del menú, logo y densidad. Se ve al instante en tu SSAM.">
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Acento</p>
            <div className="flex flex-wrap items-center gap-2">
              {PALETA_ACENTO.map((c) => (
                <button key={c} type="button" aria-label={`Acento ${c}`} aria-pressed={d.tema.acento.toUpperCase() === c} onClick={() => setTema({ acento: c })} className={cn("h-8 w-8 rounded-full ring-offset-2 ring-offset-card", d.tema.acento.toUpperCase() === c && "ring-2 ring-foreground")} style={{ background: c }} />
              ))}
              <input value={d.tema.acento} onChange={(e) => setTema({ acento: e.target.value.trim() })} aria-label="Acento (hex)" className={cn(campo, "w-24 font-mono", !esHex(d.tema.acento) && "border-[#C43D3D]")} />
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Fondo del menú</p>
            <div className="flex flex-wrap items-center gap-2">
              {PALETA_MENU.map((c) => (
                <button key={c} type="button" aria-label={`Fondo ${c}`} aria-pressed={d.tema.menuFondo.toUpperCase() === c} onClick={() => setTema({ menuFondo: c })} className={cn("h-8 w-8 rounded-full ring-offset-2 ring-offset-card", d.tema.menuFondo.toUpperCase() === c && "ring-2 ring-foreground")} style={{ background: c }} />
              ))}
              <input value={d.tema.menuFondo} onChange={(e) => setTema({ menuFondo: e.target.value.trim() })} aria-label="Fondo del menú (hex)" className={cn(campo, "w-24 font-mono", !esHex(d.tema.menuFondo) && "border-[#C43D3D]")} />
            </div>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Logo del menú (https, opcional)</span>
            <input value={d.tema.logo} onChange={(e) => setTema({ logo: e.target.value.trim() })} placeholder="Vacío = logo de Spark225" className={cn(campo, "w-full", d.tema.logo && !esUrlSegura(d.tema.logo) && "border-[#C43D3D]")} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Nombre junto al logo (opcional)</span>
            <input value={d.tema.nombre} onChange={(e) => setTema({ nombre: e.target.value.slice(0, 30) })} placeholder="Ej. Materiales" className={cn(campo, "w-full")} />
          </label>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Densidad</p>
            <div className="flex w-fit rounded-xl bg-muted p-1">
              {([["comoda", "Cómoda"], ["compacta", "Compacta"]] as const).map(([v, t]) => (
                <button key={v} type="button" onClick={() => setTema({ densidad: v })} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", d.tema.densidad === v ? "bg-card shadow-sm" : "text-muted-foreground")}>{t}</button>
              ))}
            </div>
          </div>
          <div className="flex items-end">
            <button type="button" onClick={() => setTema({ ...TEMA_BASE })} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"><RotateCcw className="h-4 w-4" /> Tema de siempre</button>
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Portal del cliente" detalle="Enlaces en el encabezado del portal (máximo 4) y el logo de cada laboratorio junto al de Spark225.">
        <ul className="space-y-2">
          {d.enlacesCliente.map((e, i) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2">
              <input value={e.etiqueta} onChange={(ev) => cambiar({ ...d, enlacesCliente: d.enlacesCliente.map((x, k) => (k === i ? { ...x, etiqueta: ev.target.value.slice(0, 24) } : x)) })} aria-label="Nombre del enlace del cliente" className={cn(campo, "w-40")} />
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{e.url}</span>
              <button type="button" aria-label="Quitar" onClick={() => cambiar({ ...d, enlacesCliente: d.enlacesCliente.filter((_, k) => k !== i) })} className="rounded p-1.5 text-muted-foreground hover:bg-[#C43D3D]/10 hover:text-[#B23A3A]"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
        {d.enlacesCliente.length < 4 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input value={nuevoCli.etiqueta} onChange={(e) => setNuevoCli({ ...nuevoCli, etiqueta: e.target.value.slice(0, 24) })} placeholder="Ej. Guía para revisar" aria-label="Nombre del enlace nuevo del cliente" className={cn(campo, "w-44")} />
            <input value={nuevoCli.url} onChange={(e) => setNuevoCli({ ...nuevoCli, url: e.target.value.trim() })} placeholder="https://…" aria-label="Dirección del enlace nuevo del cliente" className={cn(campo, "min-w-[12rem] flex-1", nuevoCli.url && !esUrlSegura(nuevoCli.url) && "border-[#C43D3D]")} />
            <button type="button" disabled={!nuevoCli.etiqueta.trim() || !esUrlSegura(nuevoCli.url)} onClick={() => { cambiar({ ...d, enlacesCliente: [...d.enlacesCliente, { id: `cli-${Date.now()}`, etiqueta: nuevoCli.etiqueta.trim(), url: nuevoCli.url }] }); setNuevoCli({ etiqueta: "", url: "" }); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#E37439] hover:bg-[#E37439]/10 disabled:opacity-40"><Plus className="h-4 w-4" /> Agregar</button>
          </div>
        )}
        <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-muted-foreground">Marca de cada laboratorio</h3>
        <ul className="divide-y divide-border rounded-xl border border-border">
          {clientes.map((c) => {
            const m = d.marcaCliente[c.id] ?? { logo: "", activo: false };
            const set = (x: Partial<typeof m>) => {
              const n = { ...m, ...x };
              const mc = { ...d.marcaCliente };
              if (!n.logo) delete mc[c.id];
              else mc[c.id] = n;
              cambiar({ ...d, marcaCliente: mc });
            };
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <span className="w-40 truncate text-sm font-medium">{c.nombre}</span>
                <input value={m.logo} onChange={(e) => set({ logo: e.target.value.trim() })} placeholder="https://… logo (PNG o SVG)" aria-label={`Logo de ${c.nombre}`} className={cn(campo, "min-w-[12rem] flex-1", m.logo && !esUrlSegura(m.logo) && "border-[#C43D3D]")} />
                <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#E37439]" disabled={!esUrlSegura(m.logo)} checked={m.activo && esUrlSegura(m.logo)} onChange={(e) => set({ activo: e.target.checked })} /> Mostrar</label>
              </li>
            );
          })}
        </ul>
      </Seccion>
    </div>
  );
}
