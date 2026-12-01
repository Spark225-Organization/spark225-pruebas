// Panel de administrador › Anuncio y mantenimiento (Bloque 3).
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Megaphone, Wrench } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { usePoderes } from "@/lib/poderes";
import { usePulso } from "@/lib/pulso";
import { cargarAvisos, publicarAnuncio, retirarAnuncio, ponerMantenimiento, type Anuncio } from "@/lib/operacionAdmin";
import { DialogoMotivo, Campo, campoClase } from "@/components/poderes/Dialogo";
import { cn } from "@/lib/utils";

const ALCANCE = { todos: "Todos", internos: "Solo el equipo", cliente: "Un cliente" } as const;

export default function AvisosAdmin() {
  const { registrar } = usePoderes();
  const pulso = usePulso();
  const [d, setD] = useState<Awaited<ReturnType<typeof cargarAvisos>> | null>(null);
  const [clientes, setClientes] = useState<{ id: string; nombre: string }[]>([]);
  const [nuevo, setNuevo] = useState<{ texto: string; alcance: Anuncio["alcance"]; cliente_id: string; hasta: string }>({ texto: "", alcance: "todos", cliente_id: "", hasta: "" });
  const [dlg, setDlg] = useState<"publicar" | "mant" | { retirar: Anuncio } | null>(null);
  const [msgMant, setMsgMant] = useState("");

  useEffect(() => { cargarAvisos().then(setD); }, [pulso]);
  useEffect(() => { supabase.from("clients").select("id, nombre").then(({ data }) => setClientes((data ?? []) as any)); }, []);
  if (!d) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;
  const activos = d.anuncios.filter((a) => a.activo);
  const nombreCliente = (id: string | null) => clientes.find((c) => c.id === id)?.nombre ?? "cliente";
  const listo = nuevo.texto.trim().length >= 5 && (nuevo.alcance !== "cliente" || !!nuevo.cliente_id);

  return (
    <section aria-label="Anuncio y mantenimiento" className="space-y-8">
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Megaphone className="h-4 w-4 text-[#B5840A]" /> Anuncio</h2>
        <div className="rounded-xl border border-border bg-card p-4">
          <textarea value={nuevo.texto} onChange={(e) => setNuevo({ ...nuevo, texto: e.target.value })} rows={2} placeholder="Lo que todos verán arriba, por ejemplo: el viernes no habrá revisiones después de las 3 p. m." className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="flex rounded-xl bg-muted p-1">
              {(Object.keys(ALCANCE) as Anuncio["alcance"][]).map((k) => (
                <button key={k} type="button" onClick={() => setNuevo({ ...nuevo, alcance: k })} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", nuevo.alcance === k ? "bg-card shadow-sm" : "text-muted-foreground")}>{ALCANCE[k]}</button>
              ))}
            </div>
            {nuevo.alcance === "cliente" && (
              <select value={nuevo.cliente_id} onChange={(e) => setNuevo({ ...nuevo, cliente_id: e.target.value })} aria-label="Cliente" className={cn(campoClase, "w-auto")}>
                <option value="">Elige el cliente</option>
                {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            )}
            <label className="text-xs font-semibold text-muted-foreground">Hasta
              <input type="date" value={nuevo.hasta} onChange={(e) => setNuevo({ ...nuevo, hasta: e.target.value })} className={cn(campoClase, "mt-1 w-auto")} />
            </label>
            <button type="button" disabled={!listo} onClick={() => setDlg("publicar")} className="ml-auto h-10 rounded-xl bg-[#E37439] px-4 text-sm font-semibold text-white hover:bg-[#C45B24] disabled:opacity-40">Publicar</button>
          </div>
        </div>
        {activos.length > 0 && (
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
            {activos.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{a.texto}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{a.alcance === "cliente" ? nombreCliente(a.cliente_id) : ALCANCE[a.alcance]}{a.hasta ? ` · hasta el ${new Date(`${a.hasta}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}` : ""}</p>
                </div>
                <button type="button" onClick={() => setDlg({ retirar: a })} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted">Retirar</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Wrench className="h-4 w-4 text-[#4E5964]" /> Modo mantenimiento</h2>
        <div className={cn("flex flex-wrap items-center gap-3 rounded-xl border p-4", d.estado.mantenimiento ? "border-[#C43D3D]/40 bg-[#C43D3D]/[0.06]" : "border-border bg-card")}>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{d.estado.mantenimiento ? "Activo: solo quien tiene poderes puede entrar" : "Apagado"}</p>
            <p className="text-xs text-muted-foreground">{d.estado.mantenimiento ? d.estado.mensaje || "Con el mensaje de siempre." : "Los demás verán un aviso en lugar del SSAM. La base no cambia."}</p>
          </div>
          {!d.estado.mantenimiento && <input value={msgMant} onChange={(e) => setMsgMant(e.target.value)} placeholder="Mensaje (opcional)" className={cn(campoClase, "w-full sm:w-64")} />}
          <button type="button" onClick={() => setDlg("mant")} className={cn("h-10 rounded-xl px-4 text-sm font-semibold", d.estado.mantenimiento ? "bg-[#0E1E2A] text-white hover:bg-[#1B2D3C]" : "border border-[#C43D3D]/50 text-[#B23A3A] hover:bg-[#C43D3D]/10")}>
            {d.estado.mantenimiento ? "Apagar" : "Activar"}
          </button>
        </div>
      </div>

      {dlg === "publicar" && (
        <DialogoMotivo titulo="Publicar anuncio" detalle={nuevo.texto} boton="Publicar" motivoOpcional onCerrar={() => setDlg(null)}
          onConfirmar={async (m) => {
            const e = await publicarAnuncio({ texto: nuevo.texto.trim(), alcance: nuevo.alcance, cliente_id: nuevo.alcance === "cliente" ? nuevo.cliente_id : null, hasta: nuevo.hasta || null }, m, registrar);
            if (!e) { toast.success("Anuncio publicado"); setNuevo({ texto: "", alcance: "todos", cliente_id: "", hasta: "" }); }
            return e;
          }} />
      )}
      {dlg && typeof dlg === "object" && (
        <DialogoMotivo titulo="Retirar anuncio" detalle={dlg.retirar.texto} boton="Retirar" motivoOpcional onCerrar={() => setDlg(null)}
          onConfirmar={async (m) => { const e = await retirarAnuncio(dlg.retirar, m, registrar); if (!e) toast.success("Anuncio retirado"); return e; }} />
      )}
      {dlg === "mant" && (
        <DialogoMotivo
          titulo={d.estado.mantenimiento ? "Apagar el modo mantenimiento" : "Activar el modo mantenimiento"}
          detalle={d.estado.mantenimiento ? "Todos vuelven a entrar." : "Clientes e internos sin poderes verán el aviso hasta que lo apagues."}
          boton={d.estado.mantenimiento ? "Apagar" : "Activar"}
          peligro={!d.estado.mantenimiento}
          onCerrar={() => setDlg(null)}
          onConfirmar={async (m) => { const e = await ponerMantenimiento(!d.estado.mantenimiento, msgMant, m, registrar); if (!e) toast.success(d.estado.mantenimiento ? "Mantenimiento apagado" : "Mantenimiento activo"); return e; }}
        />
      )}
    </section>
  );
}
