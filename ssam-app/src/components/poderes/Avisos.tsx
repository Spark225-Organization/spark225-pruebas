// Anuncio (para todos, solo internos o un cliente) y modo mantenimiento (Bloque 3).
// El anuncio se ve como franja arriba y cada quien la puede cerrar; el
// mantenimiento muestra un aviso en lugar del SSAM a quien no tiene poderes.
// Es un cierre de pantalla: la base sigue con sus reglas de siempre.
import { useEffect, useState } from "react";
import { Megaphone, Wrench, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { usePulso } from "@/lib/pulso";
import { cargarAvisos, vigentes, type Anuncio } from "@/lib/operacionAdmin";

let cache: Awaited<ReturnType<typeof cargarAvisos>> | null = null;
export function useAvisos() {
  const { user } = useAuth();
  const pulso = usePulso();
  const [d, setD] = useState(cache);
  useEffect(() => {
    if (!user) return;
    let vivo = true;
    cargarAvisos().then((x) => { cache = x; if (vivo) setD(x); });
    return () => { vivo = false; };
  }, [pulso, user]);
  return d;
}

const CLAVE = "ssam-anuncios-cerrados";
const cerrados = (): string[] => { try { return JSON.parse(localStorage.getItem(CLAVE) || "[]"); } catch { return []; } };

export function FranjaAnuncio() {
  const { user } = useAuth();
  const d = useAvisos();
  const [ocultos, setOcultos] = useState<string[]>(cerrados);
  if (!d || !user) return null;
  const lista = vigentes(d.anuncios, user.role === "client").filter((a) => !ocultos.includes(a.id));
  if (!lista.length) return null;
  const a: Anuncio = lista[0];
  const cerrar = () => {
    const n = [...ocultos, a.id];
    setOcultos(n);
    try { localStorage.setItem(CLAVE, JSON.stringify(n)); } catch { /* nada */ }
  };
  return (
    <div role="status" className="flex shrink-0 items-start gap-3 border-b border-[#F5C245]/50 bg-[#FFF8E6] px-4 py-2 text-[13px] text-[#0E1E2A] md:px-6">
      <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[#B5840A]" />
      <p className="min-w-0 flex-1 whitespace-pre-line">{a.texto}</p>
      <button type="button" onClick={cerrar} aria-label="Cerrar anuncio" className="-my-1 rounded-full p-1.5 text-[#4E5964] hover:bg-[#F5C245]/30"><X className="h-4 w-4" /></button>
    </div>
  );
}

export function PantallaMantenimiento({ mensaje }: { mensaje: string | null }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8F9FA] p-6 text-center">
      <div className="rounded-full bg-[#F5C245]/20 p-6"><Wrench className="h-7 w-7 text-[#B5840A]" /></div>
      <h1 className="text-2xl font-bold text-[#0E1E2A]">Estamos haciendo ajustes</h1>
      <p className="max-w-sm whitespace-pre-line text-sm text-[#4E5964]">{mensaje || "El SSAM vuelve en un momento. Tus materiales y decisiones están a salvo."}</p>
    </div>
  );
}
