// Plazo de revisión del cliente (idea de Ziflow / Filestage): al enviar, Paco
// elige en cuántos días hábiles necesita la respuesta. El portal se lo recuerda
// al cliente y Paco ve qué está por vencer o vencido para mandar un recordatorio.
//
// Se guarda en materials.fecha_limite_revision (SQL 08). Si la columna aún no
// existe, se calcula: 2 días hábiles desde que el material llegó al cliente.
import type { Material } from "@/lib/api-types";
import { formatDate } from "@/lib/statusModel";
import { reglas, opcionesPlazo, tx } from "@/lib/configBase";

// Plazos para elegir y el de por omisión: reglas editables del modo programador (Bloque 7).
export const plazos = () => opcionesPlazo();
export const plazoDefault = () => reglas().plazoDefault;
const DIA = 86400000;

/** Fecha (AAAA-MM-DD, hora local) n días hábiles después de `desde`. */
export function sumarDiasHabiles(desde: Date, n: number): string {
  const d = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  let faltan = n;
  while (faltan > 0) {
    d.setDate(d.getDate() + 1);
    const w = d.getDay();
    if (w !== 0 && w !== 6) faltan--;
  }
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const enRevisionCliente = (m: Material) => m.status === "aprobacion_cliente_medico" || m.status === "aprobacion_cliente_grafico";

/** Fecha límite de la revisión en curso (o null si no está con el cliente). */
export function limiteRevision(m: Material): string | null {
  if (!enRevisionCliente(m)) return null;
  const guardada = (m as any).fecha_limite_revision as string | null | undefined;
  if (guardada) return guardada.slice(0, 10);
  return sumarDiasHabiles(new Date(m.updated_at ?? Date.now()), plazoDefault());
}

function diasA(fecha: string) {
  const [y, mo, d] = fecha.slice(0, 10).split("-").map(Number);
  const hoy = new Date();
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  return Math.round((new Date(y, mo - 1, d).getTime() - h) / DIA);
}

export type EstadoPlazo = { dias: number; limite: string; tono: "verde" | "ambar" | "rojo"; corto: string; largo: string };

/** Cómo va el plazo: a tiempo, vence hoy/mañana o vencido. */
export function estadoPlazo(m: Material): EstadoPlazo | null {
  const limite = limiteRevision(m);
  if (!limite) return null;
  const dias = diasA(limite);
  const f = formatDate(limite);
  if (dias < 0) {
    const n = -dias;
    return { dias, limite, tono: "rojo", corto: `Venció hace ${n} ${n === 1 ? "día" : "días"}`, largo: `El plazo de revisión venció el ${f}` };
  }
  if (dias === 0) return { dias, limite, tono: "ambar", corto: "Vence hoy", largo: `Revisar hoy, ${f}` };
  if (dias === 1) return { dias, limite, tono: "ambar", corto: "Vence mañana", largo: `Revisar antes del ${f}` };
  return { dias, limite, tono: "verde", corto: `Revisar antes del ${f}`, largo: `Revisar antes del ${f}` };
}

export const TONO_PLAZO = {
  verde: "bg-[#2E9E5B]/12 text-[#1E7D47]",
  ambar: "bg-[#F5C245]/25 text-[#8A6200]",
  rojo: "bg-[#D64545]/12 text-[#B23A3A]",
} as const;

/** Texto propuesto para el recordatorio que manda Paco. */
export function textoRecordatorio(m: Material, e: EstadoPlazo | null) {
  const nombre = `${m.folio != null ? `#${m.folio} ` : ""}${m.name}`;
  if (e && e.dias < 0) return `Recordatorio: ${tx("recordatorio.vencido", { material: nombre, plazo: formatDate(e.limite) })}`;
  if (e) return `Recordatorio: ${tx("recordatorio.antes", { material: nombre, plazo: e.dias === 0 ? "hoy" : formatDate(e.limite) })}`;
  return `Recordatorio: ${nombre} está en espera de su revisión. Agradecemos su atención.`;
}
export const esRecordatorio = (texto?: string | null) => /^Recordatorio:/.test(texto ?? "");
