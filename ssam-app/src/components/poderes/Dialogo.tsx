// Diálogo de acción con motivo (Bloque 2). Toda acción de poderes pide un motivo
// que queda en la bitácora; nada destructivo sin confirmar.
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function DialogoMotivo({
  titulo,
  detalle,
  children,
  boton,
  peligro = false,
  motivoOpcional = false,
  listo = true,
  onConfirmar,
  onCerrar,
}: {
  titulo: string;
  detalle?: ReactNode;
  children?: ReactNode;
  boton: string;
  peligro?: boolean;
  motivoOpcional?: boolean;
  /** Los campos del diálogo están completos. */
  listo?: boolean;
  onConfirmar: (motivo: string) => Promise<string | null>;
  onCerrar: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && !enviando && onCerrar();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCerrar, enviando]);
  const puede = listo && (motivoOpcional || motivo.trim().length >= 3) && !enviando;

  const confirmar = async () => {
    if (!puede) return;
    setEnviando(true);
    setError(null);
    const e = await onConfirmar(motivo.trim());
    setEnviando(false);
    if (e) setError(e);
    else onCerrar();
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0E1E2A]/45 sm:items-center sm:p-6" onClick={() => !enviando && onCerrar()}>
      <div role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl border border-border bg-card text-foreground shadow-2xl sm:rounded-2xl">
        <div className="flex items-start gap-3 px-6 pb-2 pt-5">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold leading-tight">{titulo}</h3>
            {detalle && <div className="mt-1 text-sm text-muted-foreground">{detalle}</div>}
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="-mr-2 rounded-full p-2 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-4 px-6 py-3">
          {children}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">Motivo{motivoOpcional ? " (opcional)" : ""} · queda en la bitácora</span>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={2}
              autoFocus={!children}
              className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20"
            />
          </label>
          {error && <p className="rounded-lg bg-[#D64545]/10 px-3 py-2 text-sm text-[#B23A3A]">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 px-6 pb-5 pt-2">
          <button type="button" onClick={onCerrar} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted">Cancelar</button>
          <button
            type="button"
            onClick={confirmar}
            disabled={!puede}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-40",
              peligro ? "bg-[#C43D3D] hover:bg-[#A83131]" : "bg-[#E37439] hover:bg-[#C45B24]",
            )}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />} {boton}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export const campoClase =
  "h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20";

export function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-muted-foreground">{etiqueta}</span>
      {children}
    </label>
  );
}
