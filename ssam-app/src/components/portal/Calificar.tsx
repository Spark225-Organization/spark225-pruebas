// Calificar un material (Bloque 4): de 1 a 5 en general y, si quiere, por
// criterio (calidad, tiempo, apego a lo pedido) con un comentario. Solo lo ven
// Spark225 y su laboratorio; nunca otro cliente. Se puede cambiar después.
import { useState } from "react";
import { toast } from "sonner";
import { Star, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { CRITERIOS, calificar, type Calificacion } from "@/lib/cliente";
import { reglas, tx } from "@/lib/configBase";
import { cn } from "@/lib/utils";

const NOMBRES = ["", "Mal", "Regular", "Bien", "Muy bien", "Excelente"];

export function Estrellas({ valor, onCambio, chica, etiqueta }: { valor: number; onCambio?: (n: number) => void; chica?: boolean; etiqueta: string }) {
  const [hover, setHover] = useState(0);
  const v = hover || valor;
  return (
    <span role={onCambio ? "radiogroup" : "img"} aria-label={`${etiqueta}: ${valor || "sin calificar"} de 5`} className="inline-flex" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) =>
        onCambio ? (
          <button key={n} type="button" role="radio" aria-checked={valor === n} aria-label={`${n} de 5 · ${NOMBRES[n]}`} onClick={() => onCambio(n)} onMouseEnter={() => setHover(n)} className={cn("rounded-md transition-transform active:scale-90", chica ? "p-1" : "p-1.5")}>
            <Star className={cn(chica ? "h-5 w-5" : "h-8 w-8", n <= v ? "fill-[#F5C245] text-[#F5C245]" : "text-[#D5DAE0]")} />
          </button>
        ) : (
          <Star key={n} className={cn("h-3.5 w-3.5", n <= v ? "fill-[#F5C245] text-[#F5C245]" : "text-[#D5DAE0]")} />
        ),
      )}
    </span>
  );
}

export function Calificar({ material, previa, onCerrar }: { material: { id: string; name: string; client_id?: string | null }; previa?: Calificacion | null; onCerrar: () => void }) {
  const { user } = useAuth();
  const [general, setGeneral] = useState(previa?.general ?? 0);
  const [crit, setCrit] = useState<Record<string, number>>({ calidad: previa?.calidad ?? 0, tiempo: previa?.tiempo ?? 0, brief: previa?.brief ?? 0 });
  const [comentario, setComentario] = useState(previa?.comentario ?? "");
  const [enviando, setEnviando] = useState(false);

  const guardar = async () => {
    if (!user?.clientId || !general) return;
    setEnviando(true);
    const e = await calificar({
      material_id: material.id, cliente_id: user.clientId, por: user.id, general,
      calidad: crit.calidad || null, tiempo: crit.tiempo || null, brief: crit.brief || null, comentario: comentario.trim() || null,
    });
    setEnviando(false);
    if (e) return toast.error(e);
    toast.success("Gracias. Tu calificación ayuda a Spark225 a mejorar.");
    onCerrar();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !enviando && onCerrar()}>
      <DialogContent className="ssam-ficha max-w-md gap-0 rounded-3xl border-[#E3E6EA] bg-white p-0 text-[#0E1E2A]">
        <div className="px-6 pb-2 pt-6 pr-12 text-center">
          <DialogTitle className="text-xl font-bold tracking-tight">{tx("portal.calificar")}</DialogTitle>
          <DialogDescription className="mt-1 truncate text-sm text-[#4E5964]">{material.name}</DialogDescription>
        </div>
        <div className="flex flex-col items-center px-6">
          <Estrellas valor={general} onCambio={setGeneral} etiqueta="Calificación general" />
          <p className="h-5 text-sm font-semibold text-[#B5840A]">{NOMBRES[general]}</p>
        </div>
        {general > 0 && (
          <div className="ssam-subir space-y-1 px-6 pt-3">
            {(reglas().pedirCriterios ? CRITERIOS : []).map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3">
                <span className="text-sm text-[#4E5964]">{c.nombre}</span>
                <Estrellas chica valor={crit[c.id]} onCambio={(n) => setCrit((x) => ({ ...x, [c.id]: n }))} etiqueta={c.nombre} />
              </div>
            ))}
            <textarea value={comentario} onChange={(e) => setComentario(e.target.value)} rows={2} placeholder="Comentario (opcional)" className="mt-2 w-full rounded-xl border border-[#E3E6EA] p-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
          </div>
        )}
        <div className="flex justify-end gap-2 px-6 pb-6 pt-4">
          <button type="button" onClick={onCerrar} className="h-11 rounded-xl px-4 text-sm font-semibold text-[#4E5964] hover:bg-[#F3F4F6]">Ahora no</button>
          <button type="button" onClick={guardar} disabled={!general || enviando} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#0E1E2A] px-5 text-sm font-semibold text-white transition-transform hover:bg-[#1B2D3C] active:scale-[0.97] disabled:opacity-40">
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />} {previa ? "Actualizar" : "Calificar"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
