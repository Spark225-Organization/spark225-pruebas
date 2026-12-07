// Diálogo «Avisar al cliente»: vista previa del correo y del WhatsApp que le
// llegan, con el destinatario editable y un clic para mandarlo. Se abre con
// abrirAviso() (al enviar a revisión, al recordar, al entregar).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Mail, MessageCircle, X, Check, BellRing } from "lucide-react";
import { useOperacion } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import {
  EVENTO_ABRIR_AVISO,
  TIPOS_AVISO,
  redactarAviso,
  ligaCorreo,
  ligaWhatsapp,
  registrarAviso,
  type PedidoAviso,
} from "@/lib/avisos";
import { cn } from "@/lib/utils";

export function AvisoCliente() {
  const [pedido, setPedido] = useState<PedidoAviso | null>(null);
  useEffect(() => {
    const abrir = (e: Event) => setPedido((e as CustomEvent<PedidoAviso>).detail);
    window.addEventListener(EVENTO_ABRIR_AVISO, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_AVISO, abrir);
  }, []);
  if (!pedido) return null;
  return <Dialogo key={pedido.material.id + pedido.tipo} pedido={pedido} onCerrar={() => setPedido(null)} />;
}

function Dialogo({ pedido, onCerrar }: { pedido: PedidoAviso; onCerrar: () => void }) {
  const data = useOperacion();
  const { user } = useAuth();
  const { tipo, material } = pedido;
  const client = pedido.client ?? (material.client_id ? data.clientById[material.client_id] : null) ?? null;
  const aviso = redactarAviso(tipo, material, client?.name ?? null);
  const info = TIPOS_AVISO[tipo];
  const [correo, setCorreo] = useState(client?.email ?? "");
  const [tel, setTel] = useState(client?.phone ?? "");
  const [textoCorreo, setTextoCorreo] = useState(aviso.correo);
  const [textoWa, setTextoWa] = useState(aviso.whatsapp);
  const [hechos, setHechos] = useState<{ whatsapp?: boolean; correo?: boolean }>({});

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCerrar]);

  const enviar = (canal: "whatsapp" | "correo") => {
    const para = canal === "whatsapp" ? tel : correo;
    if (!para.trim()) return toast.error(canal === "whatsapp" ? "Escriba el número de WhatsApp." : "Escriba el correo.");
    window.open(canal === "whatsapp" ? ligaWhatsapp(tel, textoWa) : ligaCorreo(correo, aviso.asunto, textoCorreo), "_blank", "noopener");
    registrarAviso({ tipo, material_id: material.id, material: material.name, cliente: client?.name ?? material.client_name ?? null, canal, para, por: user?.name ?? null });
    setHechos((h) => ({ ...h, [canal]: true }));
    toast.success(canal === "whatsapp" ? "WhatsApp listo para enviar." : "Correo listo para enviar.");
  };

  const campo = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20";

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0E1E2A]/50 sm:items-center sm:p-6" onClick={onCerrar}>
      <div role="dialog" aria-label="Avisar al cliente" onClick={(e) => e.stopPropagation()} className="ssam-ficha flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-border bg-card text-foreground shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 px-6 pb-4 pt-5" style={{ background: `linear-gradient(135deg, ${info.color}1f, transparent 60%)` }}>
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white" style={{ background: info.color }}>
              <BellRing className="h-3 w-3" /> {info.nombre}
            </span>
            <h3 className="mt-2 text-xl font-bold leading-tight">Avisar a {client?.name ?? material.client_name ?? "el cliente"}</h3>
            <p className="truncate text-sm text-muted-foreground">{material.folio != null ? `#${material.folio} · ` : ""}{material.name}</p>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto px-6 pb-5 md:grid-cols-2">
          {/* WhatsApp: burbuja como la verá el cliente */}
          <section className="flex flex-col rounded-2xl border border-border bg-[#ECE5DD]/60 p-3 dark:bg-muted/40">
            <div className="mb-2 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#25D366] text-white"><MessageCircle className="h-4 w-4" /></span>
              <span className="text-sm font-bold">WhatsApp</span>
              {hechos.whatsapp && <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E7D47]"><Check className="h-3 w-3" /> Abierto</span>}
            </div>
            <input value={tel} onChange={(e) => setTel(e.target.value)} placeholder="Número (10 dígitos)" className={cn(campo, "mb-2")} aria-label="Número de WhatsApp" />
            <textarea value={textoWa} onChange={(e) => setTextoWa(e.target.value)} rows={6} className="flex-1 resize-none rounded-xl rounded-tl-sm bg-[#DCF8C6] p-3 text-sm text-[#111B21] shadow-sm outline-none focus:ring-2 focus:ring-[#25D366]/40" aria-label="Texto del WhatsApp" />
            <button type="button" onClick={() => enviar("whatsapp")} className="mt-3 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-bold text-white transition-transform hover:bg-[#1FB457] active:scale-[0.98]">
              <MessageCircle className="h-4 w-4" /> Enviar por WhatsApp
            </button>
          </section>

          {/* Correo */}
          <section className="flex flex-col rounded-2xl border border-border bg-background p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0E1E2A] text-white"><Mail className="h-4 w-4" /></span>
              <span className="text-sm font-bold">Correo</span>
              {hechos.correo && <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E7D47]"><Check className="h-3 w-3" /> Abierto</span>}
            </div>
            <input value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="correo@laboratorio.com" className={cn(campo, "mb-2")} aria-label="Correo del cliente" />
            <p className="mb-1 truncate text-xs"><span className="text-muted-foreground">Asunto: </span><b>{aviso.asunto}</b></p>
            <textarea value={textoCorreo} onChange={(e) => setTextoCorreo(e.target.value)} rows={8} className={cn(campo, "flex-1 resize-none leading-relaxed")} aria-label="Texto del correo" />
            <button type="button" onClick={() => enviar("correo")} className="mt-3 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0E1E2A] px-4 text-sm font-bold text-white transition-transform hover:bg-[#1B2D3C] active:scale-[0.98]">
              <Mail className="h-4 w-4" /> Enviar correo
            </button>
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/30 px-6 py-3">
          <p className="text-[11px] text-muted-foreground">Versión de prueba: abre el mensaje ya escrito para enviarlo. El envío automático llegará con la versión con servidor.</p>
          <button type="button" onClick={onCerrar} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted">{hechos.whatsapp || hechos.correo ? "Listo" : "Ahora no"}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
