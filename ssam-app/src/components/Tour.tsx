// Recorrido inicial (tour). Se abre solo la primera vez que cada perfil entra a
// su inicio y se puede repetir con el botón «Recorrido» del encabezado.
// Cada paso apunta a un elemento marcado con data-tour="…"; si ese elemento no
// está en pantalla (p. ej. no hay pendientes), el paso se omite. Sin
// dependencias: un foco recortado sobre la pantalla y una tarjeta junto a él.
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { X, ArrowLeft, ArrowRight, Compass } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

type Paso = { ancla?: string; titulo: string; texto: string };

const PASOS_CLIENTE: Paso[] = [
  { titulo: "Bienvenido a su portal de materiales", texto: "Aquí puede consultar el estatus de cada material, revisar y aprobar las piezas, y consultar su histórico de entregas. Este recorrido toma menos de un minuto." },
  { ancla: "cliente-marca", titulo: "Su laboratorio", texto: "El portal muestra siempre su logotipo y nombre: toda la información corresponde exclusivamente a su laboratorio." },
  { ancla: "switch-portal", titulo: "Materiales y Mi proyecto", texto: "Con este switch pasa de sus materiales a su proyecto: sus resultados, en qué estamos trabajando y sus comentarios." },
  { ancla: "menu-cliente", titulo: "Navegación", texto: "Consulte su portafolio por producto e indicación, los materiales vigentes, los que están en planeación y el histórico de entregados. En «Reportes» puede exportar sus entregas." },
  { ancla: "tres-bloques", titulo: "Sus materiales de un vistazo", texto: "Cada material aparece una sola vez, en su etapa actual: pendiente de revisión, en desarrollo por Spark225, aprobados con código en trámite, por producirse y entregados. «Ver detalle» lo lleva a la pestaña correspondiente." },
  { ancla: "campana", titulo: "Avisos", texto: "El botón «Avisos» le indica cuándo hay una pieza para revisar o un material entregado. También le avisamos por WhatsApp y correo." },
  { ancla: "panorama", titulo: "Panorama de su portafolio", texto: "Materiales aprobados o entregados, cumplimiento de entregas a tiempo y entregas programadas para las próximas ocho semanas." },
  { ancla: "por-revisar", titulo: "Pendientes de su revisión", texto: "Los materiales que requieren su aprobación aparecen en la primera columna, con su fecha límite. Abra uno para ver la pieza, compararla con la versión anterior, anotar sobre ella y registrar su decisión." },
  { ancla: "etapas", titulo: "Etapas del material", texto: "Cada material avanza por cinco etapas: por revisar, en desarrollo, aprobado, por producirse y entregado. Haga clic en una etapa para filtrar la tabla." },
  { ancla: "materiales", titulo: "Todos sus materiales", texto: "Busque y filtre por producto, indicación, formato o etapa. Cambie entre tabla, tablero y línea de tiempo con el selector junto a la tabla." },
  { ancla: "pedir", titulo: "Solicitar un material", texto: "Envíe una solicitud nueva con su objetivo, fecha requerida y archivos de referencia. Spark225 la revisa y le confirma por este medio." },
  { ancla: "contacto", titulo: "Contacto directo", texto: "Para cualquier duda, escriba a Spark225 por WhatsApp o correo; el mensaje incluye su nombre y el material." },
  { titulo: "Todo listo", texto: "Puede repetir este recorrido en cualquier momento con el botón «Recorrido» del encabezado." },
];

const PASOS_INTERNO: Paso[] = [
  { titulo: "Bienvenido al SSAM", texto: "El sistema de aprobación de materiales de Spark225: el estado de cada pieza, quién la tiene y cuándo se entrega. Este recorrido toma menos de un minuto." },
  { ancla: "menu-interno", titulo: "Menú", texto: "Inicio, lo que le corresponde entregar, sus clientes, planeación, materiales, riesgo y reportes. Los catálogos y el equipo se abren solo cuando hacen falta." },
  { ancla: "campana", titulo: "Avisos", texto: "Entregas vencidas o por vencer, clientes con la revisión atrasada y los avisos enviados. Al enviar a revisión, recordar o entregar, el sistema prepara el WhatsApp y el correo al cliente." },
  { ancla: "buscador", titulo: "Buscador", texto: "Encuentre cualquier material, cliente o producto. Atajo: tecla « / »." },
  { ancla: "panorama-interno", titulo: "Panorama de operación", texto: "Materiales activos, entregas de las próximas ocho semanas y cuántas llegarían antes o después de la fecha que necesita el cliente. Medical y Creativo ven solo sus clientes asignados." },
  { ancla: "kpis", titulo: "¿Cumplimos al cliente?", texto: "Entregas a tiempo, ciclo mediano, aprobación sin errores y quién retiene el tiempo. Debajo, riesgo, espera del cliente y bloqueos." },
  { ancla: "poderes", titulo: "Administración", texto: "Con el poder de administrador: personas y accesos, bitácora, papelera, checklists y expediente por material. El modo programador cambia textos, menú y marca sin programar." },
  { titulo: "Todo listo", texto: "Puede repetir este recorrido en cualquier momento con el botón «Recorrido» del encabezado." },
];

/** Un ancla puede estar dos veces (versión de escritorio y de celular): se usa la que se ve. */
const buscarAncla = (ancla: string) =>
  [...document.querySelectorAll<HTMLElement>(`[data-tour="${ancla}"]`)].find((e) => e.getClientRects().length > 0) ?? null;
const EVENTO = "ssam-tour";
/** Abre el recorrido desde cualquier botón. */
export const abrirRecorrido = () => window.dispatchEvent(new Event(EVENTO));
const clave = (rol: string) => `ssam-tour-visto-v1-${rol}`;

/** Botón para repetir el recorrido. */
export function BotonRecorrido({ claro = false, className }: { claro?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={abrirRecorrido}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors",
        claro ? "text-white/80 hover:bg-white/10" : "text-[#4E5964] hover:bg-[#F3F4F6] hover:text-[#0E1E2A]",
        className,
      )}
      aria-label="Ver el recorrido del sistema"
    >
      <Compass className="h-4 w-4" /> <span className="hidden sm:inline">Recorrido</span>
    </button>
  );
}

type Caja = { top: number; left: number; width: number; height: number };

export function Tour() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const esCliente = user?.role === "client";
  const enInicio = esCliente ? pathname === "/portal" : pathname === "/" || pathname === "/mis-clientes";
  const [abierto, setAbierto] = useState(false);
  const [i, setI] = useState(0);
  const [caja, setCaja] = useState<Caja | null>(null);

  // Solo los pasos cuyo elemento existe en esta pantalla.
  const [pasos, setPasos] = useState<Paso[]>([]);
  const base = useMemo(() => (esCliente ? PASOS_CLIENTE : PASOS_INTERNO), [esCliente]);
  const preparar = useCallback(() => {
    setPasos(
      base.filter((p) => {
        if (!p.ancla) return true;
        // Solo lo que se ve: un contenedor vacío u oculto (p. ej. sin poderes, o el menú en celular) se omite.
        const r = buscarAncla(p.ancla)?.getBoundingClientRect();
        return !!r && r.width > 0 && r.height > 0;
      }),
    );
    setI(0);
    setAbierto(true);
  }, [base]);

  // Primera visita de cada perfil a su inicio: se abre solo, cuando la pantalla ya cargó.
  useEffect(() => {
    if (!user || !enInicio) return;
    let visto = true;
    try {
      visto = localStorage.getItem(clave(user.role)) === "1";
    } catch {
      /* nada */
    }
    if (visto) return;
    // Espera a que no haya otra ventana abierta (ficha, solicitud…): nunca se pone encima.
    let t = 0;
    const intentar = () => {
      if (document.querySelector('[role="dialog"]:not([data-ssam-tour]), [aria-modal="true"]:not([data-ssam-tour])')) {
        t = window.setTimeout(intentar, 1500);
        return;
      }
      preparar();
    };
    t = window.setTimeout(intentar, 1200);
    return () => window.clearTimeout(t);
  }, [user, enInicio, preparar]);

  useEffect(() => {
    const abrir = () => preparar();
    window.addEventListener(EVENTO, abrir);
    return () => window.removeEventListener(EVENTO, abrir);
  }, [preparar]);

  const cerrar = useCallback(() => {
    setAbierto(false);
    try {
      if (user) localStorage.setItem(clave(user.role), "1");
    } catch {
      /* nada */
    }
  }, [user]);

  const paso = pasos[i];
  const medir = useCallback(() => {
    if (!paso?.ancla) return setCaja(null);
    const el = buscarAncla(paso.ancla);
    if (!el) return setCaja(null);
    const r = el.getBoundingClientRect();
    setCaja({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [paso]);

  useLayoutEffect(() => {
    if (!abierto || !paso) return;
    const el = paso.ancla ? buscarAncla(paso.ancla) : null;
    if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
    medir();
    const t = window.setTimeout(medir, 380);
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [abierto, paso, medir]);

  useEffect(() => {
    if (!abierto) return;
    // En captura y sin propagarse: Escape cierra solo el recorrido, no la ficha de abajo.
    const tecla = (e: KeyboardEvent) => {
      if (!["Escape", "ArrowRight", "ArrowLeft"].includes(e.key)) return;
      e.stopPropagation();
      if (e.key === "Escape") cerrar();
      if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, pasos.length - 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(x - 1, 0));
    };
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, [abierto, cerrar, pasos.length]);

  if (!abierto || !paso) return null;

  const ultimo = i === pasos.length - 1;
  const M = 8; // margen del foco
  const anchoTarjeta = 340;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let estiloTarjeta: React.CSSProperties;
  if (caja) {
    const ALTO = 230; // alto aproximado de la tarjeta
    const abajo = caja.top + caja.height + M + 12;
    const arriba = caja.top - M - 12 - ALTO;
    const derecha = caja.left + caja.width + M + 12;
    const izquierda = caja.left - M - 12 - anchoTarjeta;
    const topLado = Math.min(Math.max(12, caja.top), vh - ALTO - 12);
    if (abajo + ALTO < vh) {
      estiloTarjeta = { top: abajo, left: Math.min(Math.max(12, caja.left), vw - anchoTarjeta - 12), width: anchoTarjeta };
    } else if (arriba > 12) {
      estiloTarjeta = { top: arriba, left: Math.min(Math.max(12, caja.left), vw - anchoTarjeta - 12), width: anchoTarjeta };
    } else if (derecha + anchoTarjeta < vw - 12) {
      // Elementos altos (el menú): la tarjeta va a un lado.
      estiloTarjeta = { top: topLado, left: derecha, width: anchoTarjeta };
    } else if (izquierda > 12) {
      estiloTarjeta = { top: topLado, left: izquierda, width: anchoTarjeta };
    } else {
      estiloTarjeta = { bottom: 16, left: "50%", width: Math.min(anchoTarjeta, vw - 24), transform: "translateX(-50%)" };
    }
  } else {
    estiloTarjeta = { top: "50%", left: "50%", width: Math.min(420, vw - 24), transform: "translate(-50%, -50%)" };
  }

  return (
    <div className="fixed inset-0 z-[100]" data-ssam-tour role="dialog" aria-modal="true" aria-label={`Recorrido: ${paso.titulo}`}>
      {caja ? (
        <div
          className="pointer-events-none fixed rounded-xl ring-2 ring-[#E37439] transition-all duration-200"
          style={{
            top: caja.top - M,
            left: caja.left - M,
            width: caja.width + M * 2,
            height: caja.height + M * 2,
            boxShadow: "0 0 0 9999px rgba(14,30,42,0.58)",
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-[#0E1E2A]/60" />
      )}
      {/* Clic fuera: no hace nada (evita cerrar por accidente durante la presentación). */}
      <div className="fixed inset-0" onClick={(e) => e.stopPropagation()} />
      <div className="ssam-subir fixed rounded-2xl bg-white p-5 shadow-[0_20px_50px_rgba(14,30,42,0.35)]" style={estiloTarjeta}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E37439]">
            Paso {i + 1} de {pasos.length}
          </span>
          <button type="button" onClick={cerrar} className="rounded-lg p-1 text-[#7A8590] hover:bg-[#F3F4F6] hover:text-[#0E1E2A]" aria-label="Cerrar el recorrido">
            <X className="h-4 w-4" />
          </button>
        </div>
        <h2 className="text-base font-bold leading-snug text-[#0E1E2A]">{paso.titulo}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#4E5964]">{paso.texto}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex gap-1" aria-hidden="true">
            {pasos.map((_, k) => (
              <span key={k} className={cn("h-1.5 rounded-full transition-all", k === i ? "w-5 bg-[#E37439]" : "w-1.5 bg-[#E3E6EA]")} />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {i === 0 ? (
              <button type="button" onClick={cerrar} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#4E5964] hover:bg-[#F3F4F6]">
                Omitir
              </button>
            ) : (
              <button type="button" onClick={() => setI(i - 1)} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#4E5964] hover:bg-[#F3F4F6]">
                <ArrowLeft className="h-3.5 w-3.5" /> Anterior
              </button>
            )}
            <button
              type="button"
              onClick={() => (ultimo ? cerrar() : setI(i + 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-[#E37439] px-3.5 py-1.5 text-xs font-semibold text-white transition-transform hover:bg-[#C45B24] active:scale-[0.97]"
              autoFocus
            >
              {ultimo ? "Comenzar" : i === 0 ? "Iniciar recorrido" : "Siguiente"} {!ultimo && <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
