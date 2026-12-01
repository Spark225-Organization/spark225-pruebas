// Modo programador · textos y reglas (Bloque 7). Misma lógica que el Portal de
// colaboradores: la configuración vive en la base (tabla ssam_config), nunca en
// el código. Tres piezas: 'borrador' (lo que se edita; solo lo ve quien está en
// modo programador), 'publicado' (lo que ve todo el SSAM) y 'v-…' (una copia
// por versión publicada). Lo nuevo del código se une con lo guardado.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { usePulso, avisarCambio } from "@/lib/pulso";
import { usePoderes } from "@/lib/poderes";
import { esVistaPrevia } from "@/lib/demo/demoState";

import {
  REGLAS_BASE, REGLAS_INFO, DICCIONARIO, normalizar, validarReglas, variablesInvalidas, reglas, tx, opcionesPlazo, ponerActiva,
  type Reglas, type DatosConfig, type FilaConfig,
} from "@/lib/configBase";
export { REGLAS_BASE, REGLAS_INFO, DICCIONARIO, normalizar, validarReglas, variablesInvalidas, reglas, tx, opcionesPlazo };
export type { Reglas, DatosConfig, FilaConfig };

type Ctx = {
  publicado: FilaConfig | null;
  borrador: FilaConfig | null;
  versiones: FilaConfig[];
  usandoBorrador: boolean;
  marcas: DatosConfig["marcaCliente"];
  pendiente: boolean;
  guardarBorrador: (d: DatosConfig) => Promise<string | null>;
  publicar: (nota: string, datos?: DatosConfig) => Promise<string | null>;
  descartar: () => Promise<string | null>;
  llevarAlBorrador: (v: FilaConfig) => Promise<string | null>;
};
const limpio = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const ConfigCtx = createContext<Ctx | null>(null);

export function ConfigProvider({ children }: { children: ReactNode }) {
  const { modo, tiene, registrar } = usePoderes();
  const pulso = usePulso();
  const [filas, setFilas] = useState<FilaConfig[]>([]);
  // Vista previa en otra ventana (demo): el editor le manda el borrador por mensaje.
  const [externo, setExterno] = useState<DatosConfig | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    let vivo = true;
    (supabase.from("ssam_config") as any).select("*").then(({ data, error }: any) => {
      if (vivo && !error) setFilas((data ?? []) as FilaConfig[]);
    });
    return () => { vivo = false; };
  }, [pulso, modo]);
  useEffect(() => {
    if (!esVistaPrevia()) return;
    const oir = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.tipo === "ssam-borrador") setExterno(normalizar(e.data.datos));
    };
    window.addEventListener("message", oir);
    window.parent?.postMessage({ tipo: "ssam-vista-lista" }, window.location.origin);
    return () => window.removeEventListener("message", oir);
  }, []);

  const publicado = filas.find((f) => f.id === "publicado") ?? null;
  const borrador = filas.find((f) => f.id === "borrador") ?? null;
  const versiones = filas.filter((f) => f.id.startsWith("v-")).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  const usandoBorrador = !!externo || (modo === "programador" && !!borrador);
  // Co-branding: cada laboratorio tiene su propia fila «marca-<id>» que solo lee él (y el equipo).
  const marcas = filas.filter((f) => f.id.startsWith("marca-")).reduce((acc, f) => ({ ...acc, ...(f.datos?.marcaCliente ?? {}) }), {} as DatosConfig["marcaCliente"]);
  const pendiente = !!borrador && JSON.stringify(normalizar(borrador.datos)) !== JSON.stringify(normalizar({ ...(publicado?.datos ?? {}), marcaCliente: marcas }));

  // Lo que se aplica: en modo programador, el borrador (vista previa en vivo); para los demás, lo publicado.
  const activa = externo ?? normalizar(usandoBorrador ? borrador?.datos : { ...(publicado?.datos ?? {}), marcaCliente: marcas });
  ponerActiva(activa);
  useEffect(() => setTick((n) => n + 1), [JSON.stringify(activa)]);

  const escribir = useCallback(async (fila: FilaConfig) => {
    const { error } = await (supabase.from("ssam_config") as any).upsert({ ...fila, at: new Date().toISOString() });
    if (error) return String(error.message);
    avisarCambio();
    return null;
  }, []);

  const guardarBorrador = useCallback((d: DatosConfig) => escribir({ id: "borrador", datos: limpio(normalizar(d)) }), [escribir]);
  const publicar = useCallback(
    async (nota: string, actual?: DatosConfig) => {
      if (!tiene("programador")) return "Solo con poder de programador.";
      if (!actual && !borrador) return "No hay borrador.";
      const datos = normalizar(actual ?? borrador!.datos);
      const errores = validarReglas(datos.reglas);
      if (Object.keys(errores).length) return "Hay reglas con valores fuera de rango.";
      const at = new Date().toISOString();
      const e1 = await escribir({ id: `v-${at}`, datos, nota });
      if (e1) return e1;
      // Lo publicado lo leen todos los clientes: sin las marcas de los laboratorios.
      const e2 = await escribir({ id: "publicado", datos: { ...datos, marcaCliente: {} }, nota });
      if (e2) return e2;
      // Cada marca va en su fila, que solo lee ese laboratorio; las que se quitaron se vacían.
      const ids = new Set([...Object.keys(datos.marcaCliente), ...filas.filter((f) => f.id.startsWith("marca-")).map((f) => f.id.slice(6))]);
      for (const id of ids) {
        const m = datos.marcaCliente[id];
        const e3 = await escribir({ id: `marca-${id}`, datos: { marcaCliente: m ? { [id]: m } : {} }, nota });
        if (e3) return e3;
      }
      return registrar({ accion: "publicar_config", objeto: nota || "Textos y reglas", antes: normalizar(publicado?.datos), despues: datos, motivo: nota });
    },
    [tiene, borrador, publicado, filas, escribir, registrar],
  );
  const descartar = useCallback(async () => {
    const e = await escribir({ id: "borrador", datos: limpio(normalizar({ ...(publicado?.datos ?? {}), marcaCliente: marcas })) });
    return e ?? registrar({ accion: "descartar_borrador" });
  }, [escribir, publicado, marcas, registrar]);
  const llevarAlBorrador = useCallback(
    async (v: FilaConfig) => {
      const e = await escribir({ id: "borrador", datos: limpio(normalizar(v.datos)) });
      return e ?? registrar({ accion: "llevar_version_al_borrador", objeto: v.nota || v.id, objeto_id: v.id });
    },
    [escribir, registrar],
  );

  const valor = useMemo(
    () => ({ publicado, borrador, versiones, usandoBorrador, marcas, pendiente, guardarBorrador, publicar, descartar, llevarAlBorrador }),
    [publicado, borrador, versiones, usandoBorrador, marcas, pendiente, guardarBorrador, publicar, descartar, llevarAlBorrador],
  );
  return <ConfigCtx.Provider value={valor}>{children}</ConfigCtx.Provider>;
}

/** Suscribe el componente a la configuración activa: se vuelve a pintar cuando cambia (borrador en vivo). */
export function useConfigActiva() {
  useContext(ConfigCtx);
}

export function useConfig(): Ctx {
  const c = useContext(ConfigCtx);
  if (!c) throw new Error("useConfig va dentro de ConfigProvider");
  return c;
}
