// Campana de avisos (7 dic 2026), para el cliente y para el equipo.
// Cliente: piezas por revisar (y vencidas) y materiales entregados.
// Equipo: entregas vencidas o por vencer, clientes con la revisión vencida y
// los avisos enviados por WhatsApp o correo. Lo visto se recuerda por persona.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, AlertTriangle, PackageCheck, Eye, Clock, Send } from "lucide-react";
import { useOperacion } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import { momento, materialesDelCliente } from "@/lib/portalModelo";
import { estadoPlazo, enRevisionCliente } from "@/lib/plazos";
import { dependeDe, formatDate } from "@/lib/statusModel";
import { avisosEnviados, EVENTO_AVISOS, TIPOS_AVISO } from "@/lib/avisos";
import { EVENTO_ABRIR } from "@/components/Composicion";
import { cn } from "@/lib/utils";

type Item = { id: string; tono: "rojo" | "naranja" | "verde" | "gris"; Ico: typeof Bell; titulo: string; texto: string; materialId?: string; fecha?: string | null; ir?: string };
const TONO: Record<Item["tono"], string> = {
  rojo: "bg-[#D64545]/12 text-[#B23A3A]",
  naranja: "bg-[#E37439]/12 text-[#C45B24]",
  verde: "bg-[#2E9E5B]/12 text-[#1E7D47]",
  gris: "bg-[#4E5964]/10 text-[#4E5964]",
};
const DIA = 86400000;
const diasA = (f: string | null | undefined) => (f ? Math.round((new Date(`${f.slice(0, 10)}T12:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / DIA) : null);

export function Campana() {
  const data = useOperacion();
  const { user, can } = useAuth();
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [enviados, setEnviados] = useState(avisosEnviados);
  const caja = useRef<HTMLDivElement>(null);
  const clave = `ssam-campana-vista-v1-${user?.id ?? ""}`;
  const [vistos, setVistos] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(clave) ?? "[]"));
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    const f = () => setEnviados(avisosEnviados());
    window.addEventListener(EVENTO_AVISOS, f);
    return () => window.removeEventListener(EVENTO_AVISOS, f);
  }, []);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => caja.current && !caja.current.contains(e.target as Node) && setAbierto(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fuera);
      window.removeEventListener("keydown", esc);
    };
  }, [abierto]);

  const esCliente = user?.role === "client";
  const items: Item[] = useMemo(() => {
    if (!user) return [];
    const out: Item[] = [];
    if (esCliente) {
      const mios = materialesDelCliente(data.materials, data.demoIds, user.clientId);
      for (const m of mios) {
        if (momento(m) === "revisar") {
          const e = estadoPlazo(m);
          const vencido = !!e && e.dias < 0;
          out.push({ id: `rev-${m.id}-${m.status}`, tono: vencido ? "rojo" : "naranja", Ico: vencido ? AlertTriangle : Eye, titulo: vencido ? "Revisión vencida" : "Pieza lista para su revisión", texto: `${m.name}${e ? ` · ${e.corto}` : ""}`, materialId: m.id, fecha: e?.limite });
        }
        if (momento(m) === "entregado") {
          const f = m.paquete_final_entregado_at ?? m.updated_at;
          if (f && Date.now() - new Date(f).getTime() < 21 * DIA) out.push({ id: `ent-${m.id}`, tono: "verde", Ico: PackageCheck, titulo: "Su material está listo", texto: `${m.name} · entregado ${formatDate(f)}`, materialId: m.id, fecha: f });
        }
      }
    } else {
      const todos = can("roles");
      const mios = data.materials.filter((m) => !data.demoIds.has(m.id) && (todos || m.responsible_id === user.id) && m.status !== "implementado" && m.status !== "archivado");
      for (const m of mios) {
        if (dependeDe(m.status) === "spark225") {
          const d = diasA(m.fecha_comprometida);
          if (d != null && d < 0) out.push({ id: `venc-${m.id}`, tono: "rojo", Ico: AlertTriangle, titulo: `Entrega vencida hace ${-d} ${d === -1 ? "día" : "días"}`, texto: `${m.name}${m.client_name ? ` · ${m.client_name}` : ""}`, materialId: m.id, fecha: m.fecha_comprometida });
          else if (d != null && d <= 2) out.push({ id: `pronto-${m.id}`, tono: "naranja", Ico: Clock, titulo: d === 0 ? "Se entrega hoy" : `Se entrega en ${d} ${d === 1 ? "día" : "días"}`, texto: `${m.name}${m.client_name ? ` · ${m.client_name}` : ""}`, materialId: m.id, fecha: m.fecha_comprometida });
        }
        if (enRevisionCliente(m)) {
          const e = estadoPlazo(m);
          if (e && e.dias < 0) out.push({ id: `cli-${m.id}-${e.limite}`, tono: "naranja", Ico: Clock, titulo: "El cliente no ha revisado", texto: `${m.name} · ${e.corto}. Envíele un recordatorio.`, materialId: m.id, fecha: e.limite, ir: "/por-entregar" });
        }
      }
      for (const a of enviados.slice(0, 6)) {
        out.push({ id: `env-${a.id}`, tono: "gris", Ico: Send, titulo: `${TIPOS_AVISO[a.tipo].nombre} · ${a.canal === "whatsapp" ? "WhatsApp" : "correo"}`, texto: `${a.material}${a.cliente ? ` · ${a.cliente}` : ""}`, materialId: a.material_id, fecha: a.at });
      }
    }
    const peso = { rojo: 0, naranja: 1, verde: 2, gris: 3 };
    return out.sort((a, b) => peso[a.tono] - peso[b.tono]);
  }, [data.materials, data.demoIds, user, esCliente, can, enviados]);

  const nuevos = items.filter((x) => !vistos.has(x.id)).length;
  const urgente = items.some((x) => x.tono === "rojo" && !vistos.has(x.id));

  const guardar = (s: Set<string>) => {
    setVistos(s);
    try {
      localStorage.setItem(clave, JSON.stringify([...s].slice(-300)));
    } catch {
      /* nada */
    }
  };
  const marcarTodo = () => guardar(new Set([...vistos, ...items.map((x) => x.id)]));
  const ir = (x: Item) => {
    guardar(new Set([...vistos, x.id]));
    setAbierto(false);
    if (!x.materialId) return;
    if (esCliente) {
      navigate("/portal");
      window.setTimeout(() => window.dispatchEvent(new CustomEvent(EVENTO_ABRIR, { detail: x.materialId })), 250);
    } else navigate(x.ir ?? `/materials/${x.materialId}`);
  };

  if (!user) return null;
  return (
    <div ref={caja} className="relative" data-tour="campana">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label={nuevos ? `Avisos: ${nuevos} ${nuevos === 1 ? "nuevo" : "nuevos"}` : "Avisos"}
        aria-expanded={abierto}
        className={cn(
          "relative flex h-9 items-center justify-center rounded-xl transition-colors",
          // Cliente: campana más visible (retro de Dirección, 8 dic 2026), con borde, texto y color si hay avisos.
          esCliente ? "gap-1.5 border px-3 text-sm font-semibold" : "w-9",
          esCliente && nuevos > 0 ? "border-[#E37439] bg-[#FFF2EA] text-[#C45B24] hover:bg-[#FFE6D6]" : esCliente ? "border-[#E3E6EA] bg-white text-[#0E1E2A] hover:bg-[#F3F4F6]" : abierto ? "bg-[#F3F4F6] text-[#0E1E2A]" : "text-[#4E5964] hover:bg-[#F3F4F6] hover:text-[#0E1E2A]",
        )}
      >
        <Bell className={cn("h-[18px] w-[18px]", urgente && "ssam-campana")} />
        {esCliente && <span className="hidden sm:inline">Avisos</span>}
        {nuevos > 0 && (
          <span className={cn("absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ring-2 ring-white", urgente ? "bg-[#D64545]" : "bg-[#E37439]")}>
            {nuevos > 9 ? "9+" : nuevos}
          </span>
        )}
      </button>
      {abierto && (
        <div role="dialog" aria-label="Avisos" className="ssam-subir absolute right-0 top-11 z-50 w-[min(380px,calc(100vw-24px))] origin-top-right overflow-hidden rounded-2xl border border-[#E3E6EA] bg-white text-[#0E1E2A] shadow-[0_18px_40px_rgba(14,30,42,0.18)]">
          <div className="flex items-center justify-between border-b border-[#EEF0F2] px-4 py-3">
            <p className="text-sm font-bold">Avisos {nuevos > 0 && <span className="ml-1 rounded-full bg-[#E37439]/12 px-1.5 py-0.5 text-[11px] text-[#C45B24]">{nuevos} {nuevos === 1 ? "nuevo" : "nuevos"}</span>}</p>
            {nuevos > 0 && (
              <button type="button" onClick={marcarTodo} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#4E5964] hover:bg-[#F3F4F6]">
                <CheckCheck className="h-3.5 w-3.5" /> Marcar como vistos
              </button>
            )}
          </div>
          <ul className="max-h-[60vh] overflow-y-auto py-1">
            {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-[#7A8590]">Sin avisos por ahora.</li>}
            {items.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => ir(x)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-[#F6F7F8]">
                  <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full", TONO[x.tono])}><x.Ico className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-sm font-semibold leading-snug">
                      {x.titulo}
                      {!vistos.has(x.id) && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E37439]" aria-label="nuevo" />}
                    </span>
                    <span className="block truncate text-xs text-[#7A8590]">{x.texto}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {!esCliente && (
            <p className="border-t border-[#EEF0F2] px-4 py-2 text-[11px] text-[#7A8590]">Al enviar a revisión, recordar o entregar, el sistema prepara el aviso por WhatsApp y correo.</p>
          )}
        </div>
      )}
    </div>
  );
}
