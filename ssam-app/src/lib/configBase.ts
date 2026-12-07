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
  "envio.primero": { base: "Le compartimos el material {material} para su revisión.", donde: "Mensaje al enviar al cliente (primera vez)", vars: ["material", "cliente"] },
  "envio.correcciones": { base: "Hemos atendido sus correcciones. Quedamos atentos a su revisión.", donde: "Mensaje al reenviar después de un rechazo", vars: ["material", "cliente"] },
  "envio.plazo": { base: "Le solicitamos su revisión antes del {plazo}.", donde: "Línea del plazo en el mensaje de envío", vars: ["plazo"] },
  "recordatorio.vencido": { base: "{material} continúa en espera de su revisión (el plazo concluyó el {plazo}). Le agradeceremos revisarlo a la brevedad. Si requiere más tiempo, por favor indíquenoslo.", donde: "Recordatorio propuesto cuando ya venció", vars: ["material", "plazo"] },
  "recordatorio.antes": { base: "{material} está en espera de su revisión. Le solicitamos revisarlo antes del {plazo}. Agradecemos su atención.", donde: "Recordatorio propuesto antes de vencer", vars: ["material", "plazo"] },
  "portal.saludo": { base: "Buen día, {nombre}", donde: "Saludo en el inicio del cliente", vars: ["nombre"] },
  "portal.pedir": { base: "Solicitar un material", donde: "Botón del cliente para pedir", vars: [] },
  "portal.calificar": { base: "Evalúe el material entregado", donde: "Título al calificar", vars: [] },
  "aprobar.ok": { base: "Aprobación registrada. Spark225 ha sido notificado.", donde: "Aviso al cliente al aprobar", vars: [] },
  "rechazo.ok": { base: "Rechazo registrado. Spark225 ya fue notificado.", donde: "Aviso al cliente al rechazar", vars: [] },
  "mantenimiento": { base: "El portal se encuentra en mantenimiento y estará disponible en breve. Sus materiales y decisiones están resguardados.", donde: "Mensaje del modo mantenimiento (si no se escribe otro)", vars: [] },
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

// ── Bloques y páginas (Bloque 9) ──
/** Pantallas que se pueden componer y sus secciones del código, en su orden de siempre. */
export const PAGINAS_COMPONIBLES: Record<string, { nombre: string; audiencia: "equipo" | "clientes"; secciones: { id: string; nombre: string }[] }> = {
  "interno.inicio": { nombre: "Inicio del equipo", audiencia: "equipo", secciones: [{ id: "contenido", nombre: "Tablero de siempre" }] },
  "interno.porEntregar": { nombre: "Por entregar · columna principal", audiencia: "equipo", secciones: [{ id: "lista", nombre: "Lo que te toca" }, { id: "esperando", nombre: "Esperando al cliente" }] },
  "interno.porEntregar.lateral": { nombre: "Por entregar · columna lateral", audiencia: "equipo", secciones: [{ id: "correcciones", nombre: "Correcciones abiertas" }, { id: "calificaciones", nombre: "Calificaciones" }] },
  "portal.inicio": {
    nombre: "Inicio del cliente",
    audiencia: "clientes",
    secciones: [
      { id: "plazos", nombre: "Revisiones por vencer" },
      { id: "revisar", nombre: "Pendientes de su revisión" },
      { id: "mensajes", nombre: "Mensajes de Spark225" },
      { id: "solicitudes", nombre: "Sus solicitudes y calificar" },
      { id: "etapas", nombre: "Etapas" },
      { id: "materiales", nombre: "Materiales" },
      { id: "productos", nombre: "Productos y próximas entregas" },
    ],
  },
  "portal.ficha": {
    nombre: "Ficha del material (cliente)",
    audiencia: "clientes",
    secciones: [
      { id: "calificar", nombre: "Calificación" },
      { id: "revision", nombre: "Revisión (aprobar o rechazar)" },
      { id: "etapas", nombre: "Etapa del material" },
      { id: "fechas", nombre: "Fechas" },
      { id: "conversacion", nombre: "Conversación" },
    ],
  },
};
export type Entrada = { id: string; oculto?: boolean; roles?: RolMenu[] };
export type FiltroMateriales = { grupo: "todos" | "revisar" | "desarrollo" | "aprobado" | "entregado" | "vencidos"; soloMios?: boolean; max?: number };
export type Bloque = {
  tipo: "texto" | "enlaces" | "embebido" | "lista" | "contador";
  titulo: string;
  texto?: string;
  enlaces?: { etiqueta: string; url: string }[];
  url?: string;
  alto?: number;
  filtro?: FiltroMateriales;
};
export type PaginaPropia = { slug: string; titulo: string; audiencia: "equipo" | "clientes"; bloques: string[]; enMenu: boolean };
/** Solo se pueden embeber estos dominios (nada de sitios arbitrarios dentro del SSAM). */
export const DOMINIOS_EMBEBIDO = ["docs.google.com", "drive.google.com", "lookerstudio.google.com", "www.figma.com", "www.youtube-nocookie.com", "www.youtube.com", "player.vimeo.com"];
export const embebidoPermitido = (url?: string) => {
  try {
    const u = new URL(url ?? "");
    return u.protocol === "https:" && DOMINIOS_EMBEBIDO.includes(u.hostname);
  } catch {
    return false;
  }
};
const GRUPOS_FILTRO = ["todos", "revisar", "desarrollo", "aprobado", "entregado", "vencidos"];
function bloqueValido(b: any): Bloque | null {
  if (!b || !["texto", "enlaces", "embebido", "lista", "contador"].includes(b.tipo)) return null;
  const out: Bloque = { tipo: b.tipo, titulo: String(b.titulo ?? "").slice(0, 60) };
  if (b.tipo === "texto") out.texto = String(b.texto ?? "").slice(0, 2000);
  if (b.tipo === "enlaces") out.enlaces = (Array.isArray(b.enlaces) ? b.enlaces : []).filter((e: any) => e?.etiqueta && esUrlSegura(e.url)).slice(0, 12).map((e: any) => ({ etiqueta: String(e.etiqueta).slice(0, 40), url: e.url }));
  if (b.tipo === "embebido") { out.url = embebidoPermitido(b.url) ? b.url : ""; out.alto = Math.min(900, Math.max(200, Number(b.alto) || 420)); }
  if (b.tipo === "lista" || b.tipo === "contador") {
    const f = b.filtro ?? {};
    out.filtro = { grupo: GRUPOS_FILTRO.includes(f.grupo) ? f.grupo : "todos", soloMios: !!f.soloMios, max: Math.min(20, Math.max(1, Number(f.max) || 5)) };
  }
  return out;
}

// ── Estado ──
export type DatosConfig = {
  composicion: Record<string, Entrada[]>;
  bloques: Record<string, Bloque>;
  paginas: PaginaPropia[];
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
  const bloques: Record<string, Bloque> = {};
  for (const [k, v] of Object.entries(d?.bloques ?? {})) { const b = bloqueValido(v); if (b && k.startsWith("b-")) bloques[k] = b; }
  const composicion: Record<string, Entrada[]> = {};
  for (const [pag, def] of Object.entries(PAGINAS_COMPONIBLES)) {
    const ids = def.secciones.map((x) => x.id);
    const guardadas = (d?.composicion?.[pag] ?? []).filter((e) => e && (ids.includes(e.id) || bloques[e.id]));
    const vistas = new Set<string>();
    const lista = guardadas.filter((e) => (vistas.has(e.id) ? false : (vistas.add(e.id), true))).map((e) => ({ id: e.id, ...(e.oculto ? { oculto: true } : {}), ...(e.roles?.length ? { roles: e.roles } : {}) }));
    composicion[pag] = [...lista, ...ids.filter((id) => !vistas.has(id)).map((id) => ({ id }))];
  }
  const slugs = new Set<string>();
  const paginas: PaginaPropia[] = (d?.paginas ?? [])
    .filter((p) => p && /^[a-z0-9-]{2,40}$/.test(p.slug) && !slugs.has(p.slug) && (slugs.add(p.slug), true))
    .map((p) => ({ slug: p.slug, titulo: String(p.titulo ?? "").slice(0, 60) || p.slug, audiencia: p.audiencia === "clientes" ? "clientes" : "equipo", bloques: (p.bloques ?? []).filter((id) => bloques[id]), enMenu: !!p.enMenu }));
  return { reglas, textos, menu, enlacesCliente, tema, marcaCliente, composicion, bloques, paginas };
}

// Lo activo se guarda a nivel de módulo para que funciones fuera de React (plazos, semáforos) lo lean.
let activa: DatosConfig = normalizar(null);
/** Lo pone ConfigProvider: borrador en modo programador, publicado para los demás. */
export const ponerActiva = (d: DatosConfig) => { activa = d; };
export const reglas = () => activa.reglas;
export const tema = () => activa.tema;
export const menuConfig = () => activa.menu;
export const enlacesCliente = () => activa.enlacesCliente;
export const composicionDe = (pagina: string) => activa.composicion[pagina] ?? (PAGINAS_COMPONIBLES[pagina]?.secciones.map((x) => ({ id: x.id })) ?? []);
export const bloqueDe = (id: string) => activa.bloques[id];
export const paginasPropias = () => activa.paginas;
export const marcaDe = (clienteId?: string | null) => (clienteId ? activa.marcaCliente[clienteId] : undefined);
export const opcionesPlazo = () => opcionesDe(activa.reglas);
export function tx(clave: string, vars: Record<string, string | number> = {}) {
  const t = activa.textos[clave] ?? DICCIONARIO[clave]?.base ?? clave;
  return t.replace(/\{(\w+)\}/g, (_, v) => (v in vars ? String(vars[v]) : `{${v}}`));
}

