// Bloques del alcance de una cuenta de cliente (SQL 22): sector → productos → nivel.
// Se usa al crear el enlace de alta y al cambiar «qué puede hacer» de un contacto.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { NIVELES, productoEnAlcance, type Alcance } from "@/lib/alcanceCliente";
import { cn } from "@/lib/utils";

type Unidad = { id: string; nombre: string };
type Producto = { id: string; nombre: string; unidad_id: string | null };

/** Unidades y productos activos de un laboratorio. */
export function useCatalogoCliente(clienteId: string | null | undefined) {
  const [cat, setCat] = useState<{ unidades: Unidad[]; productos: Producto[] } | null>(null);
  useEffect(() => {
    if (!clienteId) return setCat(null);
    let vivo = true;
    Promise.all([
      supabase.from("business_units").select("id, nombre, estado").eq("cliente_id", clienteId),
      supabase.from("products").select("id, nombre, unidad_id, estado").eq("cliente_id", clienteId),
    ]).then(([u, p]) => {
      if (!vivo) return;
      const activo = (x: any) => !x.estado || ["activo", "active"].includes(String(x.estado).toLowerCase());
      setCat({
        unidades: ((u.data ?? []) as any[]).filter(activo).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
        productos: ((p.data ?? []) as any[]).filter(activo).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
      });
    });
    return () => {
      vivo = false;
    };
  }, [clienteId]);
  return cat;
}

function Paso({ n, titulo, nota, children }: { n: number; titulo: string; nota?: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0E1E2A] text-[11px] font-bold tabular-nums text-white dark:bg-white dark:text-[#0E1E2A]">{n}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {titulo} {nota && <span className="font-normal text-muted-foreground">· {nota}</span>}
        </p>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}

function Ficha({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors active:scale-[0.97]",
        activo ? "border-[#E37439] bg-[#E37439] text-white" : "border-border bg-background text-foreground/80 hover:border-foreground/30",
      )}
    >
      {activo && <Check className="h-3 w-3" />}
      {children}
    </button>
  );
}

export function AlcanceCliente({ clienteId, valor, onCambio, desde = 2 }: { clienteId: string; valor: Alcance; onCambio: (a: Alcance) => void; desde?: number }) {
  const cat = useCatalogoCliente(clienteId);
  const unidades = cat?.unidades ?? [];
  // Productos que se pueden elegir: los de los sectores elegidos (o todos).
  const productos = useMemo(
    () => (cat?.productos ?? []).filter((p) => productoEnAlcance({ unidades: valor.unidades, productos: null }, p)),
    [cat, valor.unidades],
  );
  const alternar = (lista: string[] | null, id: string) => {
    const s = new Set(lista ?? []);
    s.has(id) ? s.delete(id) : s.add(id);
    return s.size ? [...s] : null;
  };

  if (!cat) return <div className="h-40 animate-pulse rounded-xl bg-muted" />;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-3.5">
      <Paso n={desde} titulo="Sector" nota={unidades.length ? "uno, varios o todos" : "este laboratorio no tiene sectores"}>
        <div className="flex flex-wrap gap-1.5">
          <Ficha activo={!valor.unidades} onClick={() => onCambio({ ...valor, unidades: null, productos: null })}>Todos</Ficha>
          {unidades.map((u) => (
            <Ficha key={u.id} activo={!!valor.unidades?.includes(u.id)} onClick={() => onCambio({ ...valor, unidades: alternar(valor.unidades, u.id), productos: null })}>
              {u.nombre}
            </Ficha>
          ))}
        </div>
      </Paso>

      <Paso n={desde + 1} titulo="Productos" nota="opcional">
        {productos.length ? (
          <div className="flex flex-wrap gap-1.5">
            <Ficha activo={!valor.productos} onClick={() => onCambio({ ...valor, productos: null })}>
              {valor.unidades ? "Todos los del sector" : "Todos"}
            </Ficha>
            {productos.map((p) => (
              <Ficha key={p.id} activo={!!valor.productos?.includes(p.id)} onClick={() => onCambio({ ...valor, productos: alternar(valor.productos, p.id) })}>
                {p.nombre}
              </Ficha>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Aún no hay productos dados de alta {valor.unidades ? "en ese sector" : "en este laboratorio"}.</p>
        )}
      </Paso>

      <Paso n={desde + 2} titulo="Nivel" nota="según su responsabilidad">
        <div role="radiogroup" className="grid gap-1.5 sm:grid-cols-2">
          {NIVELES.map((n) => (
            <button
              key={n.id}
              type="button"
              role="radio"
              aria-checked={valor.nivel === n.id}
              onClick={() => onCambio({ ...valor, nivel: n.id })}
              className={cn(
                "rounded-xl border px-3 py-2 text-left transition-colors",
                valor.nivel === n.id ? "border-[#E37439] bg-[#E37439]/[0.07]" : "border-border bg-background hover:border-foreground/30",
              )}
            >
              <span className="block text-sm font-semibold">{n.nombre}</span>
              <span className="block text-[11px] leading-snug text-muted-foreground">{n.detalle}</span>
            </button>
          ))}
        </div>
        <label className="mt-2.5 flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[#E37439]" checked={valor.puede_solicitar} onChange={(e) => onCambio({ ...valor, puede_solicitar: e.target.checked })} />
          Puede solicitar materiales nuevos <span className="text-xs text-muted-foreground">(solo de sus productos)</span>
        </label>
      </Paso>
    </div>
  );
}
