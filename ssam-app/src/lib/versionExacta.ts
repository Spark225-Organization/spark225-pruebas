// Control 2 (retrabajos, dic 2026): cada visto bueno queda ligado a la versión exacta.
// Versión vigente = la última versión vigente que subió el equipo (igual que
// version_vigente() de la base, SQL 23). Si la base aún no tiene las tablas, nada falla.
import { supabase } from "@/lib/supabase";

export type VersionInfo = { id: string; numero: number; nombre: string; sha256: string | null; fecha: string; final: boolean };

/** Huella SHA-256 de un archivo (hex). Null si el navegador no puede calcularla. */
export async function huellaArchivo(file: File): Promise<string | null> {
  try {
    if (!crypto?.subtle || file.size > 300 * 1024 * 1024) return null;
    const h = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

/** Versiones del material (vigentes por pieza), de la más reciente a la más antigua. */
export async function versionesDelMaterial(materialId: string): Promise<VersionInfo[]> {
  const { data: fs } = await (supabase.from("files") as any).select("id, nombre, eliminado_at").eq("material_id", materialId);
  const archivos = ((fs ?? []) as any[]).filter((f) => !f.eliminado_at);
  if (!archivos.length) return [];
  const nombre = new Map(archivos.map((f) => [f.id, f.nombre as string]));
  const { data: vs } = await (supabase.from("file_versions") as any).select("*").in("file_id", archivos.map((f) => f.id));
  return ((vs ?? []) as any[])
    .filter((v) => !v.eliminado_at && !v.es_evidencia_cliente)
    .sort((a, b) => String(b.fecha_carga).localeCompare(String(a.fecha_carga)))
    .map((v) => ({ id: v.id, numero: v.version_number, nombre: nombre.get(v.file_id) ?? "Archivo", sha256: v.sha256 ?? null, fecha: v.fecha_carga, final: !!v.es_final }));
}

export async function versionVigente(materialId: string): Promise<VersionInfo | null> {
  const vs = await versionesDelMaterial(materialId);
  return vs.find((v) => v.final) ?? null;
}

/** Tipo de visto bueno según la etapa de la que sale el material al avanzar. */
const TIPO_POR_ETAPA: Record<string, string> = {
  revision_direccion: "direccion",
  revision_direccion_grafico: "direccion",
  validacion_medica_final: "medical",
  desarrollo_grafico: "produccion",
  sometimiento_final: "crc",
  crc: "crc",
  aprobado: "salida",
};

/** Registra el visto bueno ligado a la versión vigente. No bloquea si la base no tiene la tabla. */
export async function registrarVistoBueno(materialId: string, etapa: string, motivo?: string, tipo?: string) {
  const t = tipo ?? TIPO_POR_ETAPA[etapa];
  if (!t) return { error: null as string | null };
  const v = await versionVigente(materialId);
  const { error } = await (supabase.from("vistos_buenos") as any).insert({
    material_id: materialId,
    version_id: v?.id ?? null,
    sha256: v?.sha256 ?? null,
    etapa,
    tipo: t,
    motivo: motivo ?? null,
  });
  return { error: error?.message ?? null };
}
