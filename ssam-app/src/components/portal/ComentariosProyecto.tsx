// Conversación de «Mi proyecto», compartida por el cliente y el equipo.
import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { puedeComentar } from "@/lib/alcanceCliente";
import { comentarProyecto, fechaLarga, TEMAS, type ComentarioProyecto } from "@/lib/proyectoCliente";
import { cn } from "@/lib/utils";

export function ComentariosProyecto({ clienteId, unidadId, comentarios }: { clienteId: string; unidadId: string | null; comentarios: ComentarioProyecto[] }) {
  const { user } = useAuth();
  const [texto, setTexto] = useState("");
  const [sobre, setSobre] = useState(TEMAS[0]);
  const [enviando, setEnviando] = useState(false);
  const cliente = user?.role === "client";
  const puede = !!user && (!cliente || puedeComentar(user.nivelCliente ?? "aprobador_total"));

  const enviar = async () => {
    if (!user || !texto.trim() || enviando) return;
    setEnviando(true);
    const e = await comentarProyecto({ cliente_id: clienteId, unidad_id: unidadId, autor_id: user.id, sobre, texto: texto.trim() });
    setEnviando(false);
    if (e) return void toast.error(e);
    setTexto("");
    toast.success(cliente ? "Comentario enviado a Spark225." : "Respuesta publicada. El cliente ya puede verla.");
  };

  return (
    <div>
      {comentarios.length > 0 ? (
        <ul className="mb-4 space-y-3">
          {comentarios.map((c) => {
            const deCliente = !!c.profiles?.cliente_id;
            return (
              <li key={c.id} className={cn("max-w-2xl rounded-2xl px-4 py-3", deCliente ? "bg-muted" : "ml-auto border border-[#E37439]/25 bg-[#E37439]/[0.06]")}>
                <p className="text-xs text-muted-foreground">
                  <b className="text-foreground">{(c.profiles?.nombre ?? "Spark225").replace(/\s*\(.*\)$/, "")}</b>
                  {!deCliente && " · Spark225"} · {fechaLarga(c.created_at)}{c.sobre !== "General" && ` · sobre ${c.sobre.toLowerCase()}`}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{c.texto}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-muted-foreground">{cliente ? "¿Tiene una duda sobre una cifra o un avance? Escríbala aquí." : "Aún no hay comentarios."}</p>
      )}
      {puede ? (
        <div className="rounded-2xl border border-border bg-card p-3">
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} maxLength={2000} aria-label="Comentario" placeholder={cliente ? "Escriba su comentario" : "Escribe la respuesta; el cliente la verá"} className="w-full resize-y bg-transparent p-1 text-sm text-foreground outline-none placeholder:text-muted-foreground" />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs text-muted-foreground">Sobre{" "}
              <select value={sobre} onChange={(e) => setSobre(e.target.value)} className="ml-1 h-9 rounded-lg border border-border bg-background px-2 text-xs font-semibold text-foreground">
                {TEMAS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <button type="button" onClick={enviar} disabled={!texto.trim() || enviando} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E37439] px-4 text-sm font-semibold text-white hover:bg-[#C45B24] disabled:opacity-40">
              <Send className="h-3.5 w-3.5" /> {enviando ? "Enviando…" : "Enviar"}
            </button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Su cuenta es de consulta: puede leer la conversación, pero no comentar.</p>
      )}
    </div>
  );
}
