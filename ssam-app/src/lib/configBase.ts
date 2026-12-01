// Textos y reglas que se pueden cambiar sin código (Bloque 7): la base del código,
// la validación y lo que está activo ahora. Sin dependencias, para que cualquier
// parte de la app (plazos, semáforos) lo pueda leer. El estado lo maneja lib/config.tsx.
// ── Reglas ──
export const REGLAS_BASE = {
  plazoDefault: 2,
  plazoOpciones: "1, 2, 3, 5",
  recordarAntes: 1,
  recordarCadaDias: 2,
  diasAtorado: 5,
  riesgoDias: 3,
  pedirCriterios: true,
};
export type Reglas = typeof REGLAS_BASE;
export const REGLAS_INFO: Record<keyof Reglas, { nombre: string; ayuda: string; unidad?: string; min?: number; max?: number; tipo: "numero" | "lista" | "si_no" }> = {
  plazoDefault: { nombre: "Plazo de revisión por omisión", ayuda: "Días hábiles que se proponen al enviar al cliente.", unidad: "días hábiles", min: 1, max: 15, tipo: "numero" },
  plazoOpciones: { nombre: "Plazos para elegir", ayuda: "Opciones que ve quien envía, separadas por comas (1 a 15).", tipo: "lista" },
  recordarAntes: { nombre: "Avisar al cliente antes del plazo", ayuda: "Cuántos días antes del vencimiento aparece el aviso en su portal (0 = solo el día).", unidad: "días", min: 0, max: 5, tipo: "numero" },
  recordarCadaDias: { nombre: "Sugerir recordatorio cada", ayuda: "Ya vencido, cada cuántos días se resalta «Recordar» para quien envió.", unidad: "días", min: 1, max: 7, tipo: "numero" },
  diasAtorado: { nombre: "Atorado después de", ayuda: "Días en la misma etapa para marcarlo como atorado en el panel.", unidad: "días", min: 1, max: 60, tipo: "numero" },
  riesgoDias: { nombre: "En riesgo si faltan", ayuda: "Días para la fecha comprometida o requerida para marcarlo en ámbar.", unidad: "días o menos", min: 1, max: 14, tipo: "numero" },
  pedirCriterios: { nombre: "Calificación por criterios", ayuda: "Además de la general (1 a 5), pedir calidad, tiempo y apego a lo pedido.", tipo: "si_no" },
};

/** Valida las reglas; devuelve los errores por clave. */
export function validarReglas(r: Reglas): Partial<Record<keyof Reglas, string>> {
  const e: Partial<Record<keyof Reglas, string>> = {};
  (Object.keys(REGLAS_INFO) as (keyof Reglas)[]).forEach((k) => {
    const i = REGLAS_INFO[k];
    const v = r[k] as any;
    if (i.tipo === "numero" && (!Number.isInteger(Number(v)) || Number(v) < i.min! || Number(v) > i.max!)) e[k] = `Entre ${i.min} y ${i.max}`;
    if (i.tipo === "lista") {
      const ns = String(v).split(",").map((x) => Number(x.trim()));
      if (!ns.length || ns.some((n) => !Number.isInteger(n) || n < 1 || n > 15)) e[k] = "Números del 1 al 15 separados por comas";
    }
  });
  if (!e.plazoOpciones && !e.plazoDefault && !opcionesDe(r).includes(Number(r.plazoDefault))) e.plazoDefault = "Debe estar entre los plazos para elegir";
  return e;
}
const opcionesDe = (r: Reglas) => [...new Set(String(r.plazoOpciones).split(",").map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);

// ── Textos ──
export const DICCIONARIO: Record<string, { base: string; donde: string; vars: string[] }> = {
  "envio.primero": { base: "Te compartimos el material {material} para tu revisión.", donde: "Mensaje al enviar al cliente (primera vez)", vars: ["material", "cliente"] },
  "envio.correcciones": { base: "Atendimos tus correcciones. Quedamos atentos a tu revisión.", donde: "Mensaje al reenviar después de un rechazo", vars: ["material", "cliente"] },
  "envio.plazo": { base: "Te pedimos tu revisión antes del {plazo}.", donde: "Línea del plazo en el mensaje de envío", vars: ["plazo"] },
  "recordatorio.vencido": { base: "{material} sigue esperando tu revisión (el plazo era el {plazo}). ¿Nos ayudas a revisarlo hoy? Si necesitas más tiempo, avísanos.", donde: "Recordatorio propuesto cuando ya venció", vars: ["material", "plazo"] },
  "recordatorio.antes": { base: "{material} espera tu revisión. Te pedimos revisarlo antes del {plazo}. Gracias.", donde: "Recordatorio propuesto antes de vencer", vars: ["material", "plazo"] },
  "portal.saludo": { base: "Hola, {nombre}", donde: "Saludo en el inicio del cliente", vars: ["nombre"] },
  "portal.pedir": { base: "Pedir un material", donde: "Botón del cliente para pedir", vars: [] },
  "portal.calificar": { base: "¿Cómo quedó?", donde: "Título al calificar", vars: [] },
  "aprobar.ok": { base: "Aprobado. Spark225 ya fue notificado.", donde: "Aviso al cliente al aprobar", vars: [] },
  "rechazo.ok": { base: "Rechazo registrado. Spark225 ya fue notificado.", donde: "Aviso al cliente al rechazar", vars: [] },
  "mantenimiento": { base: "El SSAM vuelve en un momento. Tus materiales y decisiones están a salvo.", donde: "Mensaje del modo mantenimiento (si no se escribe otro)", vars: [] },
  "contacto.whatsapp": { base: "525548654670", donde: "WhatsApp del botón «¿Dudas?» (solo números, con lada)", vars: [] },
  "contacto.correo": { base: "contacto@spark225.com", donde: "Correo del botón «¿Dudas?»", vars: [] },
};
/** Variables que usa un texto y no están permitidas. */
export const variablesInvalidas = (clave: string, texto: string) =>
  [...texto.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((v) => !DICCIONARIO[clave]?.vars.includes(v));

// ── Menú, tema y marca (Bloque 8) ──
export type RolMenu = "admin" | "medical" | "creative" | "veeva";
export type ItemMenu = { id: string; etiqueta?: string; oculto?: boolean; roles?: RolMenu[]; url?: string; propio?: boolean };
export type EnlaceCliente = { id: string; etiqueta: string; url: string };
export type Tema = { acento: string; menuFondo: string; logo: string; nombre: string; densidad: "comoda" | "compacta" };
export const TEMA_BASE: Tema = { acento: "#E37439", menuFondo: "#0E1E2A", logo: "", nombre: "", densidad: "comoda" };
export const PALETA_ACENTO = ["#E37439", "#F5A623", "#D6573B", "#2F80ED", "#2E9E5B", "#7A6FB0"];
export const PALETA_MENU = ["#0E1E2A", "#1E2430", "#4E5964", "#13293D", "#2B1E3A", "#14302A"];
/** Ids del menú interno que define el código (en orden). El Sidebar los registra. */
let MENU_CODIGO: string[] = [];
export const registrarMenuCodigo = (ids: string[]) => { MENU_CODIGO = ids; };
export const esHex = (x: string) => /^#[0-9A-Fa-f]{6}$/.test(x);
export const esUrlSegura = (x: string) => /^https:\/\/[^\s]+\.[^\s]+$/.test(x);

// ── Estado ──
export type DatosConfig = {
  reglas: Reglas;
  textos: Record<string, string>;
  menu: ItemMenu[];
  enlacesCliente: EnlaceCliente[];
  tema: Tema;
  /** Co-branding: logo del laboratorio en su portal (clienteId → logo https). */
  marcaCliente: Record<string, { logo: string; activo: boolean }>;
};
export type FilaConfig = { id: string; datos: Partial<DatosConfig>; nota?: string | null; por_nombre?: string | null; at?: string };
const limpio = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
/** Une lo guardado con la base del código: lo nuevo aparece y lo que ya no existe se ignora. */
export function normalizar(d?: Partial<DatosConfig> | null): DatosConfig {
  const reglas = { ...REGLAS_BASE } as Reglas;
  for (const k of Object.keys(REGLAS_BASE) as (keyof Reglas)[]) if (d?.reglas && k in d.reglas) (reglas as any)[k] = (d.reglas as any)[k];
  const textos: Record<string, string> = {};
  for (const k of Object.keys(DICCIONARIO)) if (d?.textos?.[k] && d.textos[k] !== DICCIONARIO[k].base) textos[k] = d.textos[k];
  // Menú: lo guardado en su orden; lo nuevo del código aparece al final; lo que ya no existe se ignora.
  const guardado = (d?.menu ?? []).filter((i) => i.propio ? !!i.url && esUrlSegura(i.url) : !MENU_CODIGO.length || MENU_CODIGO.includes(i.id));
  const menu = [...guardado, ...MENU_CODIGO.filter((id) => !guardado.some((i) => i.id === id)).map((id) => ({ id }))];
  const enlacesCliente = (d?.enlacesCliente ?? []).filter((e) => e.etiqueta && esUrlSegura(e.url)).slice(0, 4);
  const t = { ...TEMA_BASE, ...(d?.tema ?? {}) };
  const tema: Tema = {
    acento: esHex(t.acento) ? t.acento : TEMA_BASE.acento,
    menuFondo: esHex(t.menuFondo) ? t.menuFondo : TEMA_BASE.menuFondo,
    logo: t.logo && esUrlSegura(t.logo) ? t.logo : "",
    nombre: String(t.nombre ?? "").slice(0, 30),
    densidad: t.densidad === "compacta" ? "compacta" : "comoda",
  };
  const marcaCliente: DatosConfig["marcaCliente"] = {};
  for (const [k, v] of Object.entries(d?.marcaCliente ?? {})) if (v && esUrlSegura(v.logo)) marcaCliente[k] = { logo: v.logo, activo: !!v.activo };
  return { reglas, textos, menu, enlacesCliente, tema, marcaCliente };
}

// Lo activo se guarda a nivel de módulo para que funciones fuera de React (plazos, semáforos) lo lean.
let activa: DatosConfig = normalizar(null);
/** Lo pone ConfigProvider: borrador en modo programador, publicado para los demás. */
export const ponerActiva = (d: DatosConfig) => { activa = d; };
export const reglas = () => activa.reglas;
export const tema = () => activa.tema;
export const menuConfig = () => activa.menu;
export const enlacesCliente = () => activa.enlacesCliente;
export const marcaDe = (clienteId?: string | null) => (clienteId ? activa.marcaCliente[clienteId] : undefined);
export const opcionesPlazo = () => opcionesDe(activa.reglas);
export function tx(clave: string, vars: Record<string, string | number> = {}) {
  const t = activa.textos[clave] ?? DICCIONARIO[clave]?.base ?? clave;
  return t.replace(/\{(\w+)\}/g, (_, v) => (v in vars ? String(vars[v]) : `{${v}}`));
}

