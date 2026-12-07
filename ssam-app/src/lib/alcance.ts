// Alcance de datos por usuario interno: qué clientes puede ver en reportes.
// Admin (rol o poder «administrador") ve todo; el resto, solo los clientes de
// los materiales donde es responsable principal.
import type { Material } from "@/lib/api-types";
import type { User } from "@/lib/auth";

/** Clientes permitidos para el usuario. `null` = todos (administrador).
 *  Set vacío = ninguno (sin usuario o sin materiales a su cargo). */
export function clientesAsignados(
  data: { materials: Material[] },
  user: Pick<User, "id" | "role" | "poderes"> | null | undefined,
): Set<string> | null {
  if (!user) return new Set();
  if (user.role === "admin" || user.poderes?.includes("administrador")) return null;
  const r = new Set<string>();
  for (const m of data.materials) {
    if (m.responsible_id !== user.id) continue;
    const cid = m.client_id ?? (m as any).cliente_id ?? null;
    if (cid) r.add(cid);
  }
  return r;
}

/** ¿El cliente está dentro del alcance? (null = todos). */
export const dentroDeAlcance = (alcance: Set<string> | null, clientId: string | null | undefined) =>
  alcance === null || (!!clientId && alcance.has(clientId));
