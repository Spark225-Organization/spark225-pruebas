// Datos acotados al alcance de quien mira (revisión de Dirección, 4 dic 2026).
// El «Panorama de operación» del administrador se replica para Creativo y
// Medical con la misma estructura, pero solo con los clientes que tienen
// asignados (los de los materiales donde son responsables). El administrador
// ve todo. La base (RLS) sigue siendo la que decide en producción; esto evita
// que la pantalla muestre de más.
import { useMemo } from "react";
import { useOperacion, type OperacionData } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import { clientesAsignados } from "@/lib/alcance";

const cid = (x: any): string | null => x?.client_id ?? x?.cliente_id ?? null;

export function acotar<T extends OperacionData>(data: T, ids: Set<string> | null): T {
  if (!ids) return data;
  const materials = data.materials.filter((m) => !!cid(m) && ids.has(cid(m)!));
  const mat = new Set(materials.map((m) => m.id));
  const porMaterial = <R extends { material_id: string }>(rs: R[]) => rs.filter((r) => mat.has(r.material_id));
  return {
    ...data,
    clients: data.clients.filter((c) => ids.has(c.id)),
    products: data.products.filter((p) => !p.client_id || ids.has(p.client_id)),
    businessUnits: data.businessUnits.filter((b) => !b.client_id || ids.has(b.client_id)),
    materials,
    metrics: data.metrics.filter((m) => mat.has(m.material_id)),
    forecast: data.forecast.filter((f) => mat.has(f.material_id)),
    durations: porMaterial(data.durations),
    candado: porMaterial(data.candado),
    hierarchy: porMaterial(data.hierarchy),
    timeline: porMaterial(data.timeline),
    clientTimeline: porMaterial(data.clientTimeline),
    riesgo: porMaterial(data.riesgo),
    paquetes: data.paquetes.filter((p) => mat.has(p.id)),
  };
}

/** Igual que useOperacion(), pero solo con los clientes asignados a la persona. */
export function useOperacionAcotada() {
  const data = useOperacion();
  const { user } = useAuth();
  const ids = useMemo(() => clientesAsignados(data, user), [data, user]);
  return useMemo(() => acotar(data, ids), [data, ids]);
}

/** ¿La vista está acotada (persona sin acceso a todos los clientes)? */
export function useEsAcotada() {
  const data = useOperacion();
  const { user } = useAuth();
  return useMemo(() => clientesAsignados(data, user) !== null, [data, user]);
}
