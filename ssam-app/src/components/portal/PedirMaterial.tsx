// «Pedir un material» (Bloque 4): el cliente elige el tipo de pieza y el
// formulario le pide lo justo para ese tipo. Entra a la bandeja de Spark225.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Paperclip, X, Send } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { pedirMaterial } from "@/lib/cliente";
import { tx } from "@/lib/configBase";
import { cargarTipos, type TipoPieza } from "@/lib/configAdmin";
import { cn } from "@/lib/utils";

const campo = "h-11 w-full rounded-xl border border-[#E3E6EA] bg-white px-3 text-sm text-[#0E1E2A] outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20";
const Etq = ({ t, children }: { t: string; children: React.ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-xs font-semibold text-[#4E5964]">{t}</span>
    {children}
  </label>
);

export function PedirMaterial({ onCerrar }: { onCerrar: () => void }) {
  const { user } = useAuth();
  const [tipo, setTipo] = useState("");
  const [titulo, setTitulo] = useState("");
  const [extra, setExtra] = useState("");
  const [brief, setBrief] = useState("");
  const [producto, setProducto] = useState("");
  const [indicacion, setIndicacion] = useState("");
  const [fecha, setFecha] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [productos, setProductos] = useState<{ id: string; nombre: string }[]>([]);
  const [tipos, setTipos] = useState<TipoPieza[]>([]);
  const [indicaciones, setIndicaciones] = useState<{ id: string; nombre: string; producto_id?: string | null }[]>([]);

  useEffect(() => {
    supabase.from("products").select("id, nombre").then(({ data }) => setProductos((data ?? []) as any));
    supabase.from("indications").select("*").then(({ data }) => setIndicaciones((data ?? []) as any));
    // Tipos de pieza configurados por el administrador (Bloque 6); si no hay, los de siempre.
    cargarTipos().then((r) => setTipos(r.tipos.filter((t) => t.activo)));
  }, []);

  const t0 = tipos.find((t) => t.nombre === tipo);
  const def = t0 ? { tipo: t0.nombre, extra: t0.dato_extra ? { etiqueta: t0.dato_extra, ejemplo: t0.ejemplo ?? "" } : undefined } : undefined;
  // Si la base liga indicaciones a productos, se muestran solo las del producto elegido.
  const inds = indicaciones.filter((i) => !producto || !i.producto_id || i.producto_id === producto);
  const listo = !!tipo && titulo.trim().length >= 3 && brief.trim().length >= 10 && !!fecha;

  const enviar = async () => {
    if (!user?.clientId || !listo) return;
    setEnviando(true);
    const textoBrief = def?.extra && extra.trim() ? `${def.extra.etiqueta}: ${extra.trim()}\n\n${brief}` : brief;
    const e = await pedirMaterial({
      clienteId: user.clientId, userId: user.id, tipo: tipo === "Otro" && extra.trim() ? extra.trim() : tipo, titulo, brief: textoBrief,
      productoId: producto || null, indicacionId: indicacion || null, fechaDeseada: fecha || null, archivos,
    });
    setEnviando(false);
    if (e) return toast.error(e);
    toast.success("Solicitud enviada. Spark225 le responderá en este portal.");
    onCerrar();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !enviando && onCerrar()}>
      <DialogContent className="ssam-ficha max-h-[92vh] max-w-xl gap-0 overflow-y-auto rounded-3xl border-[#E3E6EA] bg-white p-0 text-[#0E1E2A]">
        <div className="px-6 pb-3 pt-6 pr-12">
          <DialogTitle className="text-xl font-bold tracking-tight">{tx("portal.pedir")}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-[#4E5964]">Describa el material que requiere; Spark225 revisará su solicitud y le confirmará.</DialogDescription>
        </div>
        <div className="space-y-5 px-6 pb-2">
          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-[#4E5964]">Tipo de pieza</legend>
            <div className="flex flex-wrap gap-1.5">
              {tipos.map((t) => (
                <button key={t.id} type="button" aria-pressed={tipo === t.nombre} onClick={() => { setTipo(t.nombre); setExtra(""); }} className={cn("rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", tipo === t.nombre ? "border-[#0E1E2A] bg-[#0E1E2A] text-white" : "border-[#E3E6EA] text-[#0E1E2A] hover:border-[#0E1E2A]/40")}>
                  {t.nombre}
                </button>
              ))}
            </div>
          </fieldset>
          {tipo && (
            <div className="ssam-subir space-y-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <Etq t="Nombre corto"><input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej. Folleto de inicio de tratamiento" className={campo} /></Etq>
                {def?.extra && <Etq t={def.extra.etiqueta}><input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder={def.extra.ejemplo} className={cn(campo, "sm:w-52")} /></Etq>}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Etq t="Producto">
                  <select value={producto} onChange={(e) => { setProducto(e.target.value); setIndicacion(""); }} className={campo}>
                    <option value="">—</option>
                    {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                </Etq>
                <Etq t="Indicación">
                  <select value={indicacion} onChange={(e) => setIndicacion(e.target.value)} className={campo}>
                    <option value="">—</option>
                    {inds.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
                  </select>
                </Etq>
                <Etq t="Fecha requerida"><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)} className={campo} /></Etq>
              </div>
              <Etq t="Brief">
                <textarea value={brief} onChange={(e) => setBrief(e.target.value)} rows={4} placeholder="Objetivo, a quién va dirigido, mensaje principal y lo que no debe faltar." className="w-full rounded-xl border border-[#E3E6EA] p-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
              </Etq>
              <div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-[#4E5964] hover:bg-[#F3F4F6]">
                  <Paperclip className="h-4 w-4" /> Archivos de referencia
                  <input type="file" multiple className="sr-only" onChange={(e) => setArchivos((a) => [...a, ...Array.from(e.target.files ?? [])].slice(0, 5))} />
                </label>
                {archivos.length > 0 && (
                  <ul className="mt-1 flex flex-wrap gap-1.5">
                    {archivos.map((f, i) => (
                      <li key={i} className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] py-1 pl-3 pr-1 text-xs">
                        <span className="max-w-[160px] truncate">{f.name}</span>
                        <button type="button" aria-label={`Quitar ${f.name}`} onClick={() => setArchivos((a) => a.filter((_, k) => k !== i))} className="rounded-full p-0.5 hover:bg-white"><X className="h-3 w-3" /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 px-6 pb-6 pt-4">
          {!listo && <p className="mr-auto text-xs text-[#7A8590]">Complete tipo, nombre, fecha requerida y un brief de al menos 10 caracteres.</p>}
          <button type="button" onClick={onCerrar} className="h-11 rounded-xl px-4 text-sm font-semibold text-[#4E5964] hover:bg-[#F3F4F6]">Cancelar</button>
          <button type="button" onClick={enviar} disabled={!listo || enviando} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#E37439] px-5 text-sm font-semibold text-white transition-transform hover:bg-[#C45B24] active:scale-[0.97] disabled:opacity-40">
            {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Enviar solicitud
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
