// Diálogo de acción con motivo (Bloque 2). Toda acción de poderes pide un motivo
// que queda en la bitácora; nada destructivo sin confirmar.
// Usa el Dialog accesible del proyecto (Radix): foco atrapado y devuelto, Escape y lector de pantalla.
import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function DialogoMotivo({
  titulo,
  detalle,
  children,
  boton,
  peligro = false,
  motivoOpcional = false,
  sinMotivo = false,
  listo = true,
  amplio = false,
  onConfirmar,
  onCerrar,
}: {
  titulo: string;
  detalle?: ReactNode;
  children?: ReactNode;
  boton: string;
  peligro?: boolean;
  motivoOpcional?: boolean;
  /** Solo muestra información (sin campo de motivo ni bitácora). */
  sinMotivo?: boolean;
  /** Los campos del diálogo están completos. */
  listo?: boolean;
  /** Más ancho y con desplazamiento (formularios por bloques). */
  amplio?: boolean;
  onConfirmar: (motivo: string) => Promise<string | null>;
  onCerrar: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const puede = listo && (sinMotivo || motivoOpcional || motivo.trim().length >= 3) && !enviando;

  const confirmar = async () => {
    if (!puede) return;
    setEnviando(true);
    setError(null);
    const e = await onConfirmar(motivo.trim());
    setEnviando(false);
    if (e) setError(e);
    else onCerrar();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !enviando && onCerrar()}>
      <DialogContent className={cn("ssam-ficha gap-0 rounded-2xl border-border bg-card p-0 text-foreground", amplio ? "max-h-[92vh] max-w-xl overflow-y-auto" : "max-w-md")}>
        <div className="px-6 pb-2 pt-5 pr-12">
          <DialogTitle className="text-lg font-bold leading-tight">{titulo}</DialogTitle>
          {detalle ? <DialogDescription className="mt-1 text-sm text-muted-foreground">{detalle}</DialogDescription> : <DialogDescription className="sr-only">{titulo}</DialogDescription>}
        </div>
        <div className="space-y-4 px-6 py-3">
          {children}
          {!sinMotivo && <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">Motivo{motivoOpcional ? " (opcional)" : ""} · queda en la bitácora</span>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20"
            />
          </label>}
          {error && <p role="alert" className="rounded-lg bg-[#D64545]/10 px-3 py-2 text-sm text-[#B23A3A]">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 px-6 pb-5 pt-2">
          {!sinMotivo && <button type="button" onClick={onCerrar} className="h-10 rounded-xl px-4 text-sm font-semibold text-muted-foreground hover:bg-muted">Cancelar</button>}
          <button
            type="button"
            onClick={confirmar}
            disabled={!puede}
            className={cn(
              "inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white transition-transform active:scale-[0.97] disabled:opacity-40",
              peligro ? "bg-[#C43D3D] hover:bg-[#A83131]" : "bg-[#E37439] hover:bg-[#C45B24]",
            )}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />} {boton}
          </button>
        </div>
      </DialogContent>
    </Dialog>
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
