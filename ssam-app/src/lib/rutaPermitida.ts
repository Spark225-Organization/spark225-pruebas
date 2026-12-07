// ¿La persona puede abrir esta ruta? Evita ligas que la mandan, sin aviso, a otra
// pantalla (p. ej. Creativo ve el panorama pero no tiene Riesgo ni Planeación).
import { useAuth, type RolePermissions } from "@/lib/auth";

const PERMISO: [string, keyof RolePermissions][] = [
  ["/riesgo", "risk"],
  ["/planeacion", "planeacion"],
  ["/materials", "materials"],
  ["/reports", "reports"],
  ["/clients", "clients"],
  ["/kanban", "advanceStage"],
];

export function usePuedeIr() {
  const { can } = useAuth();
  return (to?: string | null) => {
    if (!to) return false;
    const p = PERMISO.find(([r]) => to === r || to.startsWith(r + "/") || to.startsWith(r + "?"));
    return !p || can(p[1]);
  };
}
