// Avisos al cliente por correo y WhatsApp (7 dic 2026).
// Por ahora en modo demo: el sistema redacta el aviso y lo deja listo para
// mandarlo con un clic (wa.me / mailto). Cada envío queda en una bitácora local.
// El envío automático (servidor + proveedor de correo + API de WhatsApp
// Business) usará estos mismos textos.
import type { Material, Client } from "@/lib/api-types";
import { estadoPlazo } from "@/lib/plazos";
import { formatDate } from "@/lib/statusModel";

export type TipoAviso = "revision" | "recordatorio" | "vencido" | "entregado" | "solicitud";

export const TIPOS_AVISO: Record<TipoAviso, { nombre: string; tono: string; color: string }> = {
  revision: { nombre: "Pieza lista para su revisión", tono: "Informativo", color: "#E37439" },
  recordatorio: { nombre: "Recordatorio de revisión", tono: "Amable", color: "#C9961A" },
  vencido: { nombre: "Revisión vencida", tono: "Firme", color: "#D64545" },
  entregado: { nombre: "Material entregado", tono: "Buena noticia", color: "#2E9E5B" },
  solicitud: { nombre: "Solicitud recibida", tono: "Confirmación", color: "#4E5964" },
};

export type Aviso = { tipo: TipoAviso; asunto: string; correo: string; whatsapp: string };

const nombreDe = (m: Material) => `${m.folio != null ? `#${m.folio} · ` : ""}${m.name}`;
const enlacePortal = () => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/portal`;

/** Tipo de recordatorio según el plazo: amable antes de vencer, firme si ya venció. */
export function tipoRecordatorio(m: Material): TipoAviso {
  const e = estadoPlazo(m);
  return e && e.dias < 0 ? "vencido" : "recordatorio";
}

/** Redacta el aviso (correo y WhatsApp) para un material. */
export function redactarAviso(tipo: TipoAviso, m: Material, contacto?: string | null): Aviso {
  const saludo = contacto ? `Buen día, ${contacto}:` : "Buen día:";
  const mat = nombreDe(m);
  const link = enlacePortal();
  const e = estadoPlazo(m);
  const plazo = e ? (e.dias === 0 ? "hoy" : `el ${formatDate(e.limite)}`) : null;
  const firma = "Equipo Spark225";
  switch (tipo) {
    case "revision":
      return {
        tipo,
        asunto: `Material listo para su revisión · ${mat}`,
        correo: `${saludo}\n\nLe compartimos ${mat} para su revisión${plazo ? `; le solicitamos registrar su decisión antes de ${plazo}` : ""}.\n\nPuede revisarlo, anotar sobre la pieza y aprobarlo o rechazarlo en su portal:\n${link}\n\nQuedamos atentos.\n${firma}`,
        whatsapp: `${saludo} le compartimos *${mat}* para su revisión${plazo ? ` (antes de ${plazo})` : ""}. Puede revisarlo y aprobarlo aquí: ${link}`,
      };
    case "recordatorio":
      return {
        tipo,
        asunto: `Recordatorio: revisión pendiente · ${mat}`,
        correo: `${saludo}\n\nLe recordamos que ${mat} está en espera de su revisión${plazo ? ` y el plazo es ${plazo}` : ""}. Su aprobación nos permite mantener la fecha de entrega.\n\nRevíselo aquí:\n${link}\n\nGracias por su atención.\n${firma}`,
        whatsapp: `${saludo} un recordatorio amable: *${mat}* espera su revisión${plazo ? `; el plazo es ${plazo}` : ""}. Revíselo aquí: ${link}`,
      };
    case "vencido":
      return {
        tipo,
        asunto: `Revisión vencida · ${mat}`,
        correo: `${saludo}\n\nEl plazo de revisión de ${mat} concluyó${e ? ` el ${formatDate(e.limite)}` : ""}. Mientras no tengamos su decisión, la fecha de entrega se recorre.\n\nLe agradeceremos revisarlo a la brevedad:\n${link}\n\nSi requiere más tiempo, indíquenoslo para reprogramar.\n${firma}`,
        whatsapp: `${saludo} el plazo de revisión de *${mat}* ya concluyó y la entrega se recorre mientras no tengamos su decisión. ¿Nos ayuda a revisarlo hoy? ${link}`,
      };
    case "entregado":
      return {
        tipo,
        asunto: `Su material está listo · ${mat}`,
        correo: `${saludo}\n\nLe informamos que ${mat} ya fue entregado. El paquete final está disponible para descarga en su portal:\n${link}\n\nGracias por su confianza. Si lo desea, puede calificar el material desde el mismo portal.\n${firma}`,
        whatsapp: `${saludo} ¡su material está listo! *${mat}* ya fue entregado y puede descargarlo aquí: ${link}`,
      };
    case "solicitud":
      return {
        tipo,
        asunto: `Recibimos su solicitud · ${mat}`,
        correo: `${saludo}\n\nRecibimos su solicitud de ${mat}. En breve le confirmamos la fecha de entrega.\n\nPuede darle seguimiento en su portal:\n${link}\n\n${firma}`,
        whatsapp: `${saludo} recibimos su solicitud de *${mat}*. En breve le confirmamos la fecha de entrega. Seguimiento: ${link}`,
      };
  }
}

/** Número para wa.me: solo dígitos y lada de México si viene a 10 dígitos. */
export function numeroWhatsapp(tel?: string | null) {
  const d = (tel ?? "").replace(/\D/g, "");
  if (!d) return "";
  return d.length === 10 ? `52${d}` : d;
}

export const ligaWhatsapp = (tel: string, texto: string) => `https://wa.me/${numeroWhatsapp(tel)}?text=${encodeURIComponent(texto)}`;
export const ligaCorreo = (para: string, asunto: string, cuerpo: string) =>
  `mailto:${encodeURIComponent(para)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;

// ── Bitácora de avisos enviados (local, hasta tener el envío automático) ──
export type AvisoEnviado = { id: string; tipo: TipoAviso; material_id: string; material: string; cliente: string | null; canal: "whatsapp" | "correo"; para: string; at: string; por: string | null };
const CLAVE = "ssam-avisos-enviados-v1";
export const EVENTO_AVISOS = "ssam-avisos-cambio";

export function avisosEnviados(): AvisoEnviado[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
  } catch {
    return [];
  }
}
export function registrarAviso(a: Omit<AvisoEnviado, "id" | "at">) {
  const lista = [{ ...a, id: Math.random().toString(36).slice(2), at: new Date().toISOString() }, ...avisosEnviados()].slice(0, 200);
  try {
    localStorage.setItem(CLAVE, JSON.stringify(lista));
  } catch {
    /* nada */
  }
  window.dispatchEvent(new Event(EVENTO_AVISOS));
}

// ── Abrir el diálogo de aviso desde cualquier parte ──
export const EVENTO_ABRIR_AVISO = "ssam-abrir-aviso";
export type PedidoAviso = { tipo: TipoAviso; material: Material; client?: Client | null };
export const abrirAviso = (p: PedidoAviso) => window.dispatchEvent(new CustomEvent<PedidoAviso>(EVENTO_ABRIR_AVISO, { detail: p }));
