// Cliente «Supabase» de mentira para el modo demo. Implementa lo que usa la
// app (from/select/eq/in/order/insert/update/delete/rpc/storage/auth/channel)
// sobre la base ficticia, guardada en este navegador.
// Imita las reglas de acceso: el cliente demo solo ve lo de su laboratorio,
// lo marcado como visible y los comentarios no internos.

import { crearBase, calcularVista, nuevoId, iso, fecha, hoy0, estadosOrden, IDX, type Base, type Fila } from "./demoData";
import { rolDemo, guardarRolDemo, laboratorioDemo, perfilInternoDemo, verComoActivo, esVistaPrevia, DEMO_ADMIN_ID, DEMO_DISENADOR_ID } from "./demoState";
import { alcanceDe, nivelDe, productoEnAlcance, puedeDecidir } from "@/lib/alcanceCliente";

const CLAVE_BASE = "ssam-demo-base-v21"; // v21: «Mi proyecto» del cliente (30 dic 2026); v20: tipos de pieza, devoluciones, versión aprobada y asignación previa (17 dic 2026); v17: sin mensajes repetidos por laboratorio; v16: conversaciones distintas por material (10 dic 2026); v15: «Ayuda visual» (8 dic 2026); v14: logotipos, entregados y planeación (4 dic 2026); // v9: Bloque 4 (calificaciones, aperturas); v8: Bloque 3; v7: Bloque 1

function cargar(): Base {
  try {
    // Las versiones anteriores de la base demo ya no se usan: liberan espacio.
    for (const k of Object.keys(localStorage)) if (k.startsWith("ssam-demo-base-") && k !== CLAVE_BASE) localStorage.removeItem(k);
  } catch {
    /* sin almacenamiento */
  }
  try {
    const t = localStorage.getItem(CLAVE_BASE);
    if (t) {
      ultimoTexto = t;
      return JSON.parse(t);
    }
  } catch {
    /* base nueva */
  }
  return crearBase();
}
// Texto de la base tal como está guardada: sirve para saber si otra pestaña
// (por ejemplo, Paco en una y el cliente en otra) la cambió.
let ultimoTexto: string | null = null;
let db: Base = cargar();
/** Guarda al instante, para que la otra pestaña vea el cambio enseguida. */
function guardar() {
  try {
    const t = JSON.stringify(db);
    localStorage.setItem(CLAVE_BASE, t);
    ultimoTexto = t;
  } catch {
    /* sin almacenamiento: los cambios duran la sesión */
  }
}
/** Antes de leer o escribir, toma lo último que guardó cualquier pestaña. */
function sincronizar() {
  try {
    const t = localStorage.getItem(CLAVE_BASE);
    if (t && t !== ultimoTexto) {
      db = JSON.parse(t);
      ultimoTexto = t;
    } else if (!t && ultimoTexto) {
      // Otra pestaña restableció los datos de prueba.
      db = crearBase();
      ultimoTexto = null;
    }
  } catch {
    /* nada */
  }
}
// Otra pestaña cambió la base o subió un archivo: avisa a la app para refrescar.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === CLAVE_BASE) sincronizar();
    else if (e.key === CLAVE_ARCHIVOS) recargarArchivos();
    else return;
    window.dispatchEvent(new Event("ssam-datos-cambiaron"));
  });
}
/** Regresa la base ficticia a como venía de fábrica. */
export function reiniciarDemo() {
  try {
    localStorage.removeItem(CLAVE_BASE);
    localStorage.removeItem(CLAVE_ARCHIVOS);
  } catch {
    /* nada */
  }
  db = crearBase();
  ultimoTexto = null;
}

// ── Quién soy y qué puedo ver ─────────────────────────────────────────────
/** Quien inició la sesión (aunque esté en «ver como»). */
const quienEntro = () => {
  const r = rolDemo();
  return r === "client" ? laboratorioDemo().perfil : r === "admin" ? DEMO_ADMIN_ID : r === "disenador" ? DEMO_DISENADOR_ID : r === "interno" ? perfilInternoDemo().perfil : null;
};
/** Con quién se aplican las reglas: en «ver como», la persona que se está viendo. */
const yo = () => verComoActivo()?.perfil ?? quienEntro();
const miPerfil = () => db.profiles.find((p) => p.id === yo());
const soyCliente = () => miPerfil()?.rol === "cliente" || (!miPerfil() && rolDemo() === "client");
const miEmpresa = () => (miPerfil()?.cliente_id as string) ?? laboratorioDemo().empresa;
// Alcance de la cuenta de cliente (SQL 22): sector, productos y nivel. Igual que en_mi_alcance().
const miNivel = () => nivelDe(miPerfil());
const enMiAlcance = (productoId: string | null | undefined) =>
  !soyCliente() || productoEnAlcance(alcanceDe(miPerfil()), db.products.find((x) => x.id === productoId));
const alcanceTotal = () => { const a = alcanceDe(miPerfil()); return !a.unidades && !a.productos; };
// SQL 24: quién ve «Mi proyecto» y de qué áreas.
const veProyecto = () => (db.proyecto_accesos ?? []).some((a) => a.perfil_id === yo());
const enMiUnidad = (u: string | null | undefined) => { const a = alcanceDe(miPerfil()); return a.productos ? false : !a.unidades || (!!u && a.unidades.includes(u)); };
const SOLO_LECTURA = "Vista de solo lectura («ver como»): no se guarda nada.";
const esAdminDeRol = () => ["admin", "administrador"].includes(String(miPerfil()?.rol ?? ""));

// ── Poderes (imita tiene_poder() y las reglas de los SQL 09 y 10) ──
const tienePoder = (p: string) => !miPerfil()?.suspendido && ((miPerfil()?.poderes ?? []) as string[]).includes(p);
const conPoderes = () => tienePoder("administrador") || tienePoder("programador");
/** Reglas de la base para escribir con poderes. Devuelve el error o null. */
function reglaPoderes(t: string, op: string, filas: Fila[], carga: Fila | null): string | null {
  if (t === "auditoria") {
    if (op === "update" || op === "delete") return "La bitácora no se edita ni se borra.";
    if (!conPoderes()) return "Solo quien tiene poderes escribe en la bitácora.";
    if ((Array.isArray(carga) ? carga : [carga]).some((x: Fila) => x && x.actor_id && x.actor_id !== yo())) return "La bitácora solo registra a quien hace la acción.";
  }
  if (t === "profiles" && carga && (op === "update" || op === "upsert" || op === "insert")) {
    const cambia = (k: string) => k in carga && filas.some((f) => JSON.stringify(f[k] ?? null) !== JSON.stringify(carga[k] ?? null));
    if ((cambia("poderes") || (op === "insert" && (carga.poderes ?? []).length)) && !tienePoder("administrador")) return "Solo quien tiene poder de administrador cambia los poderes.";
    if ((carga.poderes ?? []).length && (carga.cliente_id ?? filas[0]?.cliente_id)) return "Un contacto de cliente no puede tener poderes.";
    if ((cambia("suspendido") || (op === "insert" && carga.suspendido)) && !tienePoder("administrador")) return "Solo quien tiene poder de administrador suspende o reactiva.";
    if (cambia("suspendido") && filas.some((f) => f.id === yo())) return "Nadie se puede suspender a sí mismo.";
    if (["rol", "cliente_id", "estado", "tipo_contacto"].some(cambia) && !tienePoder("administrador") && !esAdminDeRol()) return "Solo un administrador cambia rol, laboratorio o estado.";
    if (["alcance_unidades", "alcance_productos", "nivel_cliente", "puede_solicitar"].some(cambia) && !tienePoder("administrador") && !esAdminDeRol()) return "Solo un administrador cambia el alcance de una cuenta.";
  }
  if (t === "invitaciones" && !tienePoder("administrador")) return "Solo quien tiene poder de administrador invita.";
  if (t === "ssam_config" && !tienePoder("programador")) return "Solo quien tiene poder de programador cambia textos y reglas.";
  if ((t === "tipos_pieza" || t === "checklist_templates" || t === "checklist_cliente") && !tienePoder("administrador")) return "Solo quien tiene poder de administrador cambia la configuración.";
  if ((t === "anuncios" || t === "ssam_estado") && !tienePoder("administrador")) return "Solo quien tiene poder de administrador publica anuncios o cambia el mantenimiento.";
  if (t === "solicitudes" && op !== "insert" && !soyCliente() && !tienePoder("administrador") && !esAdminDeRol()) return "Solo un administrador atiende solicitudes.";
  // SQL 24: «Mi proyecto». Solo un administrador escribe; el cliente únicamente comenta en lo suyo.
  if (t.startsWith("proyecto_") && !soyCliente() && !tienePoder("administrador") && !esAdminDeRol()) return "Solo un administrador edita el proyecto del cliente.";
  if (t === "proyecto_comentarios" && soyCliente()) {
    const xs = Array.isArray(carga) ? carga : [carga];
    if (!veProyecto() || xs.some((x: Fila) => x.cliente_id !== miEmpresa() || x.autor_id !== yo() || !enMiUnidad(x.unidad_id))) return "Solo puedes comentar en tu proyecto.";
    if (miNivel() === "consulta") return "Su cuenta es de consulta: no puede comentar.";
  }
  if (t === "decision_correcciones") return "Las correcciones se registran con reabrir_decision().";
  // Bloque 4 (SQL 12): lo del cliente, solo de su laboratorio y a su nombre.
  if (soyCliente() && carga) {
    const filasNuevas = Array.isArray(carga) ? carga : [carga];
    if (t === "solicitudes" && op !== "insert" && filas.some((f) => f.cliente_id !== miEmpresa() || f.estado !== "necesita_info")) return "Solo puedes responder tus solicitudes cuando Spark225 te pide información.";
    if (t === "solicitudes" && filasNuevas.some((x: Fila) => (x.cliente_id && x.cliente_id !== miEmpresa()) || (x.solicitado_por && x.solicitado_por !== yo()))) return "Solo puedes pedir para tu laboratorio.";
    if (t === "calificaciones" && (filasNuevas.some((x: Fila) => (x.cliente_id && x.cliente_id !== miEmpresa()) || (x.por && x.por !== yo())) || filas.some((f) => f.por && f.por !== yo()))) return "Solo puedes calificar a tu nombre.";
    if (t === "calificaciones" && filasNuevas.some((x: Fila) => x.material_id && !db.materials.some((m) => m.id === x.material_id && m.cliente_id === miEmpresa()))) return "Ese material no es de tu laboratorio.";
    if ((t === "decision_detalle" || t === "aperturas_version") && filasNuevas.some((x: Fila) => x.por && x.por !== yo())) return "Solo a tu nombre.";
    // SQL 22: «consulta» no comenta ni sube archivos; sin «puede solicitar» no pide materiales.
    if (op === "insert" && (t === "comments" || t === "files") && miNivel() === "consulta") return "Su cuenta es de consulta: no puede comentar ni subir archivos.";
    if (op === "insert" && t === "solicitudes" && (miPerfil()?.puede_solicitar === false || filasNuevas.some((x: Fila) => x.producto_id && !enMiAlcance(x.producto_id)))) return "Su cuenta no puede solicitar materiales de ese producto.";
  }
  if (["materials", "file_versions", "files"].includes(t) && carga && ("eliminado_at" in carga || "eliminado_por" in carga)) return "La papelera se usa con mandar_a_papelera() y restaurar().";
  return null;
}

function baseVisible(): Base {
  // Suspendido: la base no le entrega nada (SQL 10).
  if (miPerfil()?.suspendido) return Object.fromEntries(Object.keys(db).map((k) => [k, k === "profiles" ? db.profiles.filter((p) => p.id === yo()) : []]));
  // Papelera (SQL 11): lo eliminado no lo ve nadie por las consultas normales; solo por papelera_listar().
  const vivos = (t: Fila[] = []) => t.filter((x) => !x.eliminado_at);
  const base: Base = { ...db, materials: vivos(db.materials), files: vivos(db.files), file_versions: vivos(db.file_versions) };
  if (!soyCliente())
    return {
      ...base,
      ...(tienePoder("administrador") || esAdminDeRol() ? {} : { proyecto_trabajos: [], proyecto_resultados: [], proyecto_comentarios: [], proyecto_accesos: [] }),
      invitaciones: tienePoder("administrador") ? db.invitaciones ?? [] : [],
      // Bandeja de solicitudes: la ven quienes administran (por rol o por poder).
      solicitudes: tienePoder("administrador") || esAdminDeRol() ? db.solicitudes ?? [] : [],
      anuncios: (db.anuncios ?? []).filter((a) => tienePoder("administrador") || (a.activo && a.alcance !== "cliente")),
    };
  const empresa = miEmpresa();
  const mios = new Set(
    base.materials.filter((m) => m.cliente_id === empresa && m.visible_para_cliente && enMiAlcance(m.producto_id)).map((m) => m.id),
  );
  const productosMios = db.products.filter((p) => p.cliente_id === empresa && enMiAlcance(p.id));
  const archivosMios = new Set(base.files.filter((f) => mios.has(f.material_id)).map((f) => f.id));
  const deProyecto = (t: Fila[] = []) => (veProyecto() ? t.filter((x) => x.cliente_id === empresa && x.publicado !== false && enMiUnidad(x.unidad_id)) : []);
  const porMaterial = (t: Fila[]) => t.filter((x) => mios.has(x.material_id));
  return {
    ...db,
    clients: db.clients.filter((c) => c.id === empresa),
    business_units: db.business_units.filter((u) => u.cliente_id === empresa && (alcanceTotal() || productosMios.some((p) => p.unidad_id === u.id))),
    products: productosMios,
    // Un cliente ve a su gente y al equipo de Spark225 (autores de mensajes), nunca a contactos de otro laboratorio.
    // Un cliente ve a su laboratorio y al equipo de Spark225; nunca a otros registros (igual que profiles_privacidad del SQL 10).
    profiles: db.profiles.filter((p) => p.cliente_id === empresa || (!p.cliente_id && p.rol && p.rol !== "cliente")).map(({ poderes, suspendido, ...p }) => p),
    invitaciones: [],
    solicitudes: (db.solicitudes ?? []).filter((x) => x.cliente_id === empresa && (alcanceTotal() || x.solicitado_por === yo() || (x.producto_id && enMiAlcance(x.producto_id)))),
    calificaciones: (db.calificaciones ?? []).filter((x) => x.cliente_id === empresa && (alcanceTotal() || x.por === yo() || mios.has(x.material_id))),
    decision_detalle: (db.decision_detalle ?? []).filter((x) => mios.has(x.material_id)),
    aperturas_version: [],
    anuncios: (db.anuncios ?? []).filter((a) => a.activo && (a.alcance === "todos" || (a.alcance === "cliente" && a.cliente_id === empresa))),
    decision_correcciones: [],
    materials: base.materials.filter((m) => mios.has(m.id)),
    status_history: porMaterial(db.status_history),
    comments: porMaterial(db.comments).filter((c) => c.visibilidad !== "interno"),
    approvals: porMaterial(db.approvals),
    files: base.files.filter((f) => archivosMios.has(f.id)),
    file_versions: base.file_versions.filter((v) => archivosMios.has(v.file_id) && v.visibilidad !== "interno"),
    commitment_date_changes: porMaterial(db.commitment_date_changes),
    final_package_items: porMaterial(db.final_package_items),
    candado_events: [],
    material_assignees: porMaterial(db.material_assignees),
    pre_send_items: [],
    // El cliente solo ve su checklist de aprobación (Bloque 6) y los tipos de pieza activos.
    checklist_templates: [],
    checklist_cliente: (db.checklist_cliente ?? []).filter((c) => c.activo !== false),
    tipos_pieza: (db.tipos_pieza ?? []).filter((x) => x.activo !== false),
    auditoria: [],
    // SQL 23: devoluciones, vistos buenos y asignación previa son solo del equipo.
    devoluciones: [],
    vistos_buenos: [],
    asignacion_previa: [],
    proyecto_accesos: (db.proyecto_accesos ?? []).filter((a) => a.perfil_id === yo()),
    proyecto_trabajos: deProyecto(db.proyecto_trabajos),
    proyecto_resultados: deProyecto(db.proyecto_resultados),
    proyecto_comentarios: deProyecto(db.proyecto_comentarios),
  };
}

function leer(tabla: string): Fila[] {
  // Como RLS: sin poderes, la bitácora sale vacía (no da error).
  if (tabla === "auditoria" && !conPoderes()) return [];
  // Configuración (SQL 14): lo publicado lo leen todos; borrador y versiones, solo el programador.
  // La marca de cada laboratorio («marca-<id>») la lee ese laboratorio y el equipo; nunca otro cliente.
  if (tabla === "ssam_config")
    return (db.ssam_config ?? []).filter((f) => f.id === "publicado" || tienePoder("programador") || (String(f.id).startsWith("marca-") && (soyCliente() ? f.id === `marca-${miEmpresa()}` : !!miPerfil()?.rol)));
  const vis = baseVisible();
  const vista = calcularVista(tabla, vis);
  if (vista) return vista;
  return vis[tabla] ?? [];
}

// ── Relaciones embebidas: "clients(nombre)", "profiles!x_fkey(nombre)", "file_versions(...)" ──
type Embebido = { nombre: string; pista: string | null; campos: string };
function partirSelect(sel: string): Embebido[] {
  const out: Embebido[] = [];
  let nivel = 0;
  let actual = "";
  const piezas: string[] = [];
  for (const ch of sel) {
    if (ch === "(") nivel++;
    if (ch === ")") nivel--;
    if (ch === "," && nivel === 0) {
      piezas.push(actual.trim());
      actual = "";
    } else actual += ch;
  }
  if (actual.trim()) piezas.push(actual.trim());
  for (const p of piezas) {
    const m = p.match(/^([a-z_]+)(?:!([a-z_]+))?\((.*)\)$/s);
    if (m) out.push({ nombre: m[1], pista: m[2] ?? null, campos: m[3] });
  }
  return out;
}

const LLAVE_A: Record<string, string> = { clients: "cliente_id", products: "producto_id", indications: "indicacion_id", business_units: "unidad_id", profiles: "responsable_principal_id" };

function embeber(tabla: string, filas: Fila[], sel: string): Fila[] {
  const emb = partirSelect(sel);
  if (!emb.length) return filas;
  return filas.map((f) => {
    const r: Fila = { ...f };
    for (const e of emb) {
      if (e.nombre === "file_versions") {
        r.file_versions = leer("file_versions").filter((v) => v.file_id === f.id);
        continue;
      }
      let col = LLAVE_A[e.nombre] ?? `${e.nombre}_id`;
      if (e.pista && e.pista.endsWith("_fkey")) col = e.pista.replace(/_fkey$/, "").replace(new RegExp(`^${tabla}_`), "");
      const destino = db[e.nombre] ?? [];
      r[e.nombre] = destino.find((x) => x.id === f[col]) ?? null;
    }
    return r;
  });
}

// ── Constructor de consultas ──────────────────────────────────────────────
type Res = { data: any; error: { message: string } | null; count?: number | null };

class Consulta implements PromiseLike<Res> {
  private op: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private sel = "*";
  private conSelect = false;
  private carga: any = null;
  private filtros: ((r: Fila) => boolean)[] = [];
  private orden: { col: string; asc: boolean }[] = [];
  private tope: number | null = null;
  private rango: [number, number] | null = null;
  private modo: "uno" | "quizas" | null = null;
  private soloConteo = false;

  constructor(private tabla: string) {}

  select(s?: string, opts?: { count?: string; head?: boolean }) {
    if (this.op === "select") this.sel = s ?? "*";
    else this.conSelect = true;
    if (s && this.op !== "select") this.sel = s;
    if (opts?.head) this.soloConteo = true;
    return this;
  }
  insert(p: any) { this.op = "insert"; this.carga = p; return this; }
  upsert(p: any) { this.op = "upsert"; this.carga = p; return this; }
  update(p: any) { this.op = "update"; this.carga = p; return this; }
  delete() { this.op = "delete"; return this; }

  eq(c: string, v: any) { this.filtros.push((r) => String(r[c]) === String(v)); return this; }
  neq(c: string, v: any) { this.filtros.push((r) => String(r[c]) !== String(v)); return this; }
  in(c: string, vs: any[]) { const s = new Set(vs.map(String)); this.filtros.push((r) => s.has(String(r[c]))); return this; }
  is(c: string, v: any) { this.filtros.push((r) => (v === null ? r[c] == null : r[c] === v)); return this; }
  gt(c: string, v: any) { this.filtros.push((r) => r[c] > v); return this; }
  gte(c: string, v: any) { this.filtros.push((r) => r[c] >= v); return this; }
  lt(c: string, v: any) { this.filtros.push((r) => r[c] < v); return this; }
  lte(c: string, v: any) { this.filtros.push((r) => r[c] <= v); return this; }
  ilike(c: string, v: string) { const re = new RegExp("^" + v.replace(/%/g, ".*") + "$", "i"); this.filtros.push((r) => re.test(String(r[c] ?? ""))); return this; }
  like(c: string, v: string) { return this.ilike(c, v); }
  not(c: string, op: string, v: any) { this.filtros.push((r) => (op === "is" ? (v === null ? r[c] != null : r[c] !== v) : String(r[c]) !== String(v))); return this; }
  or() { return this; }
  filter() { return this; }
  match(o: Fila) { Object.entries(o).forEach(([c, v]) => this.eq(c, v)); return this; }
  order(c: string, o?: { ascending?: boolean }) { this.orden.push({ col: c, asc: o?.ascending !== false }); return this; }
  limit(n: number) { this.tope = n; return this; }
  range(a: number, b: number) { this.rango = [a, b]; return this; }
  single() { this.modo = "uno"; return this; }
  maybeSingle() { this.modo = "quizas"; return this; }

  private filtrar(filas: Fila[]) {
    return filas.filter((r) => this.filtros.every((f) => f(r)));
  }

  private ejecutar(): Res {
    sincronizar();
    let filas: Fila[] = [];
    const t = this.tabla;
    if (this.op !== "select" && (verComoActivo() || esVistaPrevia())) return { data: null, error: { message: SOLO_LECTURA } };
    if (this.op !== "select" && miPerfil()?.suspendido) return { data: null, error: { message: "Cuenta suspendida." } };
    if (this.op === "select") {
      filas = this.filtrar(leer(t));
    } else if (this.op === "insert" || this.op === "upsert") {
      if (soyCliente() && !["comments", "approvals", "files", "file_versions", "solicitudes", "calificaciones", "decision_detalle", "aperturas_version", "proyecto_comentarios"].includes(t)) return { data: null, error: { message: "Sin permiso en modo cliente." } };
      const lista = (Array.isArray(this.carga) ? this.carga : [this.carga]).map((p: Fila) => ({
        id: p.id ?? nuevoId("n"),
        created_at: iso(new Date()),
        ...p,
      }));
      db[t] = db[t] ?? [];
      const regla = reglaPoderes(t, this.op, lista.map((n: Fila) => db[t].find((x) => x.id === n.id) ?? {}), this.carga);
      if (regla) return { data: null, error: { message: regla } };
      for (const n of lista) {
        if (t === "auditoria") { n.actor_id = n.actor_id ?? yo(); n.at = n.at ?? n.created_at; }
        if (t === "comments" && !n.autor_id) n.autor_id = yo();
        // SQL 23: como los default de la base.
        if (t === "devoluciones" || t === "vistos_buenos" || t === "asignacion_previa") { n.at = n.at ?? n.created_at; n.por = n.por ?? yo(); }
        if (t === "devoluciones") { n.causas = n.causas ?? []; n.hermanas = n.hermanas ?? []; n.severidad = n.severidad ?? "menor"; }
        if (t === "files" && !n.created_by) n.created_by = yo();
        if (t === "file_versions" && !n.fecha_carga) n.fecha_carga = n.created_at; // como el default de la base
        if (t === "materials" && !db[t].some((x) => x.id === n.id)) {
          // Folio consecutivo y primer registro del historial, como en la base real.
          n.folio = n.folio ?? Math.max(1000, ...db.materials.map((x) => Number(x.folio) || 0)) + 1;
          n.updated_at = n.updated_at ?? n.created_at;
          db.status_history.push({ id: nuevoId("h"), material_id: n.id, status: n.status, inicio: n.created_at, fin: null });
        }
        const i = db[t].findIndex((x) => x.id === n.id);
        if (i >= 0) db[t][i] = { ...db[t][i], ...n };
        else db[t].push(n);
      }
      filas = lista;
      guardar();
    } else if (this.op === "update") {
      if (soyCliente() && !["comments", "calificaciones", "solicitudes"].includes(t)) return { data: null, error: { message: "Sin permiso en modo cliente." } };
      const tocadas = this.filtrar(db[t] ?? []);
      const regla = reglaPoderes(t, "update", tocadas, this.carga);
      if (regla) return { data: null, error: { message: regla } };
      tocadas.forEach((r) => Object.assign(r, this.carga));
      filas = tocadas;
      guardar();
    } else if (this.op === "delete") {
      if (soyCliente()) return { data: null, error: { message: "Sin permiso en modo cliente." } };
      const reglaB = reglaPoderes(t, "delete", [], null);
      if (reglaB) return { data: null, error: { message: reglaB } };
      const quitar = new Set(this.filtrar(db[t] ?? []).map((r) => r.id));
      db[t] = (db[t] ?? []).filter((r) => !quitar.has(r.id));
      guardar();
      return { data: null, error: null };
    }

    for (const o of [...this.orden].reverse()) {
      filas = [...filas].sort((a, b) => {
        const x = a[o.col], y = b[o.col];
        if (x == null && y == null) return 0;
        if (x == null) return 1;
        if (y == null) return -1;
        const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "es");
        return o.asc ? c : -c;
      });
    }
    const total = filas.length;
    if (this.rango) filas = filas.slice(this.rango[0], this.rango[1] + 1);
    if (this.tope != null) filas = filas.slice(0, this.tope);
    if (this.soloConteo) return { data: null, error: null, count: total };
    if (this.op === "select" || this.conSelect) filas = embeber(t, filas, this.sel);
    const copia = JSON.parse(JSON.stringify(filas));
    if (this.modo === "uno") return copia.length ? { data: copia[0], error: null } : { data: null, error: { message: "No se encontró el registro." } };
    if (this.modo === "quizas") return { data: copia[0] ?? null, error: null };
    return { data: copia, error: null, count: total };
  }

  then<A = Res, B = never>(ok?: ((v: Res) => A | PromiseLike<A>) | null, mal?: ((e: any) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return new Promise<Res>((res) => setTimeout(() => res(this.ejecutar()), 60)).then(ok, mal);
  }
}

// ── Acciones del servidor (RPC) ───────────────────────────────────────────
function material(id: string) {
  return db.materials.find((m) => m.id === id);
}
function moverA(m: Fila, nuevo: string) {
  const ahora = iso(new Date());
  const abierta = db.status_history.find((h) => h.material_id === m.id && !h.fin);
  if (abierta) abierta.fin = ahora;
  db.status_history.push({ id: nuevoId("h"), material_id: m.id, status: nuevo, inicio: ahora, fin: null });
  m.status = nuevo;
  m.updated_at = ahora;
  if (nuevo === "aprobado" && !m.aprobado_at) m.aprobado_at = ahora;
  if (nuevo === "crc" && !m.codigos_registrados_at) m.codigos_registrados_at = ahora;
}

/** Registro en la bitácora hecho por la «base» (como las funciones security definer del SQL 11). */
function bitacora(accion: string, extra: Fila) {
  db.auditoria = db.auditoria ?? [];
  db.auditoria.push({ id: nuevoId("u"), at: iso(new Date()), created_at: iso(new Date()), actor_id: yo(), actor_nombre: miPerfil()?.nombre ?? "", accion, ...extra });
}
const nombreMaterial = (m: Fila) => `${m.folio ? `#${m.folio} · ` : ""}${m.titulo}`;
/** Funciones de papelera y decisiones (SQL 11). Devuelven null si no son de este grupo. */
function rpcBloque3(nombre: string, p: Fila): Res | null {
  const ok = (data: any = true): Res => { guardar(); return { data, error: null }; };
  const no = (message: string): Res => ({ data: null, error: { message } });
  const filaDe = (tipo: string, id: string) => (tipo === "material" ? db.materials : db.file_versions).find((x) => x.id === id);
  const conDecision = (tipo: string, f: Fila) =>
    tipo === "material" ? db.approvals.some((a) => a.material_id === f.id) : db.approvals.some((a) => a.version_id === f.id);
  const describir = (tipo: string, f: Fila) => {
    if (tipo === "material") return { nombre: nombreMaterial(f), material: f };
    const archivo = db.files.find((x) => x.id === f.file_id);
    const m = db.materials.find((x) => x.id === archivo?.material_id);
    return { nombre: `${archivo?.nombre ?? "Archivo"} · v${f.version_number}`, material: m };
  };
  switch (nombre) {
    case "mandar_a_papelera": {
      if (!p.p_motivo || String(p.p_motivo).trim().length < 3) return no("Escribe el motivo.");
      const f = filaDe(p.p_tipo, p.p_id);
      if (!f || f.eliminado_at) return no("No se encontró.");
      if (p.p_tipo === "material" && !tienePoder("administrador") && !esAdminDeRol()) return no("Solo un administrador manda materiales a la papelera.");
      if (soyCliente()) return no("Sin permiso en modo cliente.");
      Object.assign(f, { eliminado_at: iso(new Date()), eliminado_por: yo(), eliminado_motivo: p.p_motivo });
      if (p.p_tipo === "version" && !db.file_versions.some((v) => v.file_id === f.file_id && !v.eliminado_at)) {
        const a = db.files.find((x) => x.id === f.file_id);
        if (a) Object.assign(a, { eliminado_at: f.eliminado_at, eliminado_por: yo() });
      }
      const d = describir(p.p_tipo, f);
      bitacora("papelera", { objeto: d.nombre, objeto_id: f.id, material_id: d.material?.id ?? null, cliente_id: d.material?.cliente_id ?? null, motivo: p.p_motivo, despues: { tipo: p.p_tipo } });
      return ok();
    }
    case "papelera_listar": {
      if (!tienePoder("administrador")) return no("Solo con poder de administrador.");
      const lista = [
        ...db.materials.filter((m) => m.eliminado_at).map((m) => ({ tipo: "material", f: m })),
        ...db.file_versions.filter((v) => v.eliminado_at).map((v) => ({ tipo: "version", f: v })),
      ].map(({ tipo, f }) => {
        const d = describir(tipo, f);
        return {
          tipo, id: f.id, nombre: d.nombre,
          cliente: db.clients.find((c) => c.id === d.material?.cliente_id)?.nombre ?? null,
          eliminado_at: f.eliminado_at, eliminado_por: db.profiles.find((x) => x.id === f.eliminado_por)?.nombre ?? null,
          motivo: f.eliminado_motivo ?? null, con_decision: conDecision(tipo, f),
        };
      });
      return { data: lista.sort((a, b) => String(b.eliminado_at).localeCompare(String(a.eliminado_at))), error: null };
    }
    case "restaurar": {
      if (!tienePoder("administrador")) return no("Solo con poder de administrador.");
      const f = filaDe(p.p_tipo, p.p_id);
      if (!f?.eliminado_at) return no("No está en la papelera.");
      f.eliminado_at = null; f.eliminado_por = null; f.eliminado_motivo = null;
      if (p.p_tipo === "version") { const a = db.files.find((x) => x.id === f.file_id); if (a) a.eliminado_at = null; }
      const d = describir(p.p_tipo, f);
      bitacora("restaurar", { objeto: d.nombre, objeto_id: f.id, material_id: d.material?.id ?? null, cliente_id: d.material?.cliente_id ?? null, motivo: p.p_motivo });
      return ok();
    }
    case "borrar_para_siempre": {
      if (!tienePoder("administrador")) return no("Solo con poder de administrador.");
      const f = filaDe(p.p_tipo, p.p_id);
      if (!f?.eliminado_at) return no("Primero debe estar en la papelera.");
      if (conDecision(p.p_tipo, f)) return no("Tiene una decisión del cliente: por auditoría no se borra para siempre.");
      const d = describir(p.p_tipo, f);
      let rutas: string[] = [];
      if (p.p_tipo === "material") {
        const archivos = db.files.filter((x) => x.material_id === f.id).map((x) => x.id);
        rutas = db.file_versions.filter((v) => archivos.includes(v.file_id)).map((v) => v.storage_path);
        db.file_versions = db.file_versions.filter((v) => !archivos.includes(v.file_id));
        db.files = db.files.filter((x) => x.material_id !== f.id);
        for (const t of ["comments", "status_history", "commitment_date_changes", "final_package_items", "candado_events"]) db[t] = db[t].filter((x) => x.material_id !== f.id);
        db.materials = db.materials.filter((x) => x.id !== f.id);
      } else {
        rutas = [f.storage_path];
        db.file_versions = db.file_versions.filter((v) => v.id !== f.id);
        if (!db.file_versions.some((v) => v.file_id === f.file_id)) db.files = db.files.filter((x) => x.id !== f.file_id);
      }
      bitacora("borrar_para_siempre", { objeto: d.nombre, objeto_id: f.id, material_id: d.material?.id ?? null, cliente_id: d.material?.cliente_id ?? null, motivo: p.p_motivo, antes: { tipo: p.p_tipo } });
      return ok(rutas);
    }
    case "salud_ssam": {
      if (!tienePoder("administrador") && !tienePoder("programador")) return no("Solo con poderes.");
      const vivos = db.materials.filter((m) => !m.eliminado_at && !["implementado", "archivado"].includes(m.status));
      const susp = new Set(db.profiles.filter((x) => x.suspendido).map((x) => x.id));
      const hoyISO = new Date().toISOString().slice(0, 10);
      const vers = db.file_versions.filter((v) => !v.eliminado_at);
      return {
        data: {
          materiales_activos: vivos.length,
          sin_responsable: vivos.filter((m) => !m.responsable_principal_id).length,
          responsable_suspendido: vivos.filter((m) => susp.has(m.responsable_principal_id)).length,
          vencidos: vivos.filter((m) => m.fecha_comprometida && m.fecha_comprometida < hoyISO).length,
          versiones: vers.length,
          bytes: vers.reduce((n, v) => n + (Number(v.tamano_bytes) || 0), 0),
          en_papelera: db.materials.filter((m) => m.eliminado_at).length + db.file_versions.filter((v) => v.eliminado_at).length,
          personas_activas: db.profiles.filter((x) => x.rol && !x.suspendido && x.estado !== "inactivo" && (x.rol !== "cliente" || x.cliente_id)).length,
          suspendidas: susp.size,
          pendientes: db.profiles.filter((x) => (!x.rol || x.rol === "cliente") && !x.cliente_id && x.estado !== "inactivo").length,
          invitaciones: (db.invitaciones ?? []).filter((x) => x.estado === "pendiente").length,
          solicitudes_nuevas: (db.solicitudes ?? []).filter((x) => x.estado === "nueva").length,
          ultima_actividad: (db.auditoria ?? []).map((a) => a.at).sort().pop() ?? null,
          correo: "sin_configurar",
        },
        error: null,
      };
    }
    case "reabrir_decision": {
      if (!tienePoder("administrador")) return no("Solo con poder de administrador.");
      if (!p.p_motivo || String(p.p_motivo).trim().length < 3) return no("Escribe el motivo.");
      const a = db.approvals.find((x) => x.id === p.p_approval_id);
      if (!a) return no("No se encontró la decisión.");
      const m = db.materials.find((x) => x.id === a.material_id);
      if (!m) return no("No se encontró el material.");
      const antes = m.status;
      db.decision_correcciones = db.decision_correcciones ?? [];
      db.decision_correcciones.push({ id: nuevoId("r"), approval_id: a.id, material_id: m.id, accion: "reabrir", status_antes: antes, status_despues: a.stage, motivo: p.p_motivo, por: yo(), at: iso(new Date()) });
      moverA(m, a.stage);
      m.fecha_limite_revision = null;
      bitacora("reabrir_decision", { objeto: nombreMaterial(m), objeto_id: a.id, material_id: m.id, cliente_id: m.cliente_id, motivo: p.p_motivo, antes: { status: antes, decision: a.decision }, despues: { status: a.stage } });
      return ok();
    }
  }
  return null;
}

function rpc(nombre: string, p: Fila): Res {
  sincronizar();
  if (verComoActivo() || esVistaPrevia()) return { data: null, error: { message: SOLO_LECTURA } };
  if (miPerfil()?.suspendido) return { data: null, error: { message: "Cuenta suspendida." } };
  const r3 = rpcBloque3(nombre, p);
  if (r3) return r3;
  const m = p.p_material_id ? material(p.p_material_id) : null;
  if (p.p_material_id && !m) return { data: null, error: { message: "Material no encontrado." } };
  switch (nombre) {
    // Enlaces de un solo uso (SQL 18). En la demo se guardan en invitaciones con la clave en claro.
    case "crear_enlace": {
      if (!tienePoder("administrador")) return { data: null, error: { message: "Solo un administrador con correo @spark225.com crea enlaces." } };
      const email = String(p.p_email ?? "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { data: null, error: { message: "El correo no es válido." } };
      const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
      db.invitaciones = (db.invitaciones ?? []).map((x: Fila) => (x.email === email && x.tipo === p.p_tipo && x.estado === "pendiente" ? { ...x, estado: "cancelada" } : x));
      db.invitaciones.push({
        id: nuevoId("i"), at: iso(new Date()), email, nombre: p.p_nombre ?? null,
        rol: p.p_tipo === "alta" ? (p.p_cliente_id ? "cliente" : p.p_rol) : null,
        cliente_id: p.p_tipo === "alta" ? p.p_cliente_id ?? null : null,
        tipo_contacto: p.p_tipo === "alta" && p.p_cliente_id ? p.p_tipo_contacto ?? "aprueba" : null,
        estado: "pendiente", motivo: p.p_motivo ?? null, tipo: p.p_tipo, token_demo: token,
        expira_at: iso(new Date(Date.now() + 7 * 864e5)),
      });
      guardar();
      return { data: token, error: null };
    }
    case "fijar_alcance_enlace": {
      if (!tienePoder("administrador")) return { data: null, error: { message: "Solo un administrador con correo @spark225.com crea enlaces." } };
      const email = String(p.p_email ?? "").trim().toLowerCase();
      const i = [...(db.invitaciones ?? [])].reverse().find((x: Fila) => x.email === email && x.tipo === "alta" && x.estado === "pendiente" && x.cliente_id);
      if (!i) return { data: null, error: { message: "No encontré el enlace de alta de ese correo." } };
      Object.assign(i, {
        alcance_unidades: p.p_unidades?.length ? p.p_unidades : null,
        alcance_productos: p.p_productos?.length ? p.p_productos : null,
        nivel_cliente: p.p_nivel,
        puede_solicitar: p.p_puede_solicitar !== false,
        tipo_contacto: String(p.p_nivel).startsWith("aprobador") ? "aprueba" : "solo_ve",
      });
      guardar();
      return { data: null, error: null };
    }
    case "ver_enlace": {
      const i = (db.invitaciones ?? []).find((x: Fila) => x.token_demo === p.p_token);
      if (!i) return { data: [], error: null };
      const situacion = i.estado === "aceptada" ? "usado" : i.estado === "cancelada" ? "cancelado" : new Date(i.expira_at) < new Date() ? "caducado" : "vigente";
      return { data: [{ tipo: i.tipo, nombre: i.nombre, situacion }], error: null };
    }
    case "change_material_status":
      if (soyCliente()) return { data: null, error: { message: "Sin permiso en modo cliente." } };
      // Filtro obligatorio (retro de Dirección, 7 dic 2026): nada entra a revisión del
      // cliente sin el checklist final de envío completo y reciente. En la base
      // real, esta misma regla debe ir en change_material_status (SQL pendiente).
      if (/^aprobacion_cliente_/.test(p.p_new_status)) {
        const tipo = p.p_new_status === "aprobacion_cliente_medico" ? "pre_envio_medico" : "pre_envio_grafico";
        const hecho = (db.pre_send_items ?? []).some((x: Fila) => x.material_id === m!.id && x.tipo === tipo && Date.now() - new Date(x.completado_at ?? 0).getTime() < 30 * 60000);
        if (!hecho) return { data: null, error: { message: "Falta el checklist final de envío. Use «Enviar al cliente» y complételo." } };
      }
      // SQL 23: la entrega de diseño exige su checklist.
      if (p.p_new_status === "revision_direccion_grafico" && m!.status === "desarrollo_grafico") {
        const hecho = (db.pre_send_items ?? []).some((x: Fila) => x.material_id === m!.id && x.tipo === "entrega_diseno" && Date.now() - new Date(x.completado_at ?? 0).getTime() < 30 * 60000);
        if (!hecho) return { data: null, error: { message: "Candado: checklist de entrega de diseño incompleto." } };
      }
      // SQL 23: después de la aprobación gráfica del cliente solo sale la versión aprobada.
      if (IDX[p.p_new_status] > IDX[m!.status] && ["sometimiento_final", "crc", "aprobado", "produccion"].includes(m!.status)) {
        const fs = new Set((db.files ?? []).filter((f: Fila) => f.material_id === m!.id && !f.eliminado_at).map((f: Fila) => f.id));
        const vigente = (db.file_versions ?? []).filter((v: Fila) => fs.has(v.file_id) && v.es_final && !v.eliminado_at && !v.es_evidencia_cliente).sort((a: Fila, b: Fila) => String(b.fecha_carga).localeCompare(String(a.fecha_carga)))[0]?.id;
        const marcas = [
          ...(db.approvals ?? []).filter((a: Fila) => a.material_id === m!.id && a.stage === "aprobacion_cliente_grafico" && ["aprobado", "approved"].includes(a.decision) && a.version_id).map((a: Fila) => ({ v: a.version_id, at: a.created_at })),
          ...(db.vistos_buenos ?? []).filter((a: Fila) => a.material_id === m!.id && a.tipo === "cambio_menor" && a.version_id).map((a: Fila) => ({ v: a.version_id, at: a.at ?? a.created_at })),
        ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
        if (vigente && marcas[0] && marcas[0].v !== vigente) return { data: null, error: { message: "Candado: la versión vigente no es la que aprobó el cliente. Regrésela a revisión del cliente o justifique el cambio menor." } };
      }
      moverA(m!, p.p_new_status);
      break;
    case "set_fecha_comprometida":
      db.commitment_date_changes.push({ id: nuevoId("d"), material_id: m!.id, fecha_anterior: m!.fecha_comprometida, fecha_nueva: p.p_fecha, motivo: p.p_motivo ?? "", categoria: p.p_categoria ?? "otro", changed_by: yo(), changed_by_name: "Admin demo", changed_at: iso(new Date()) });
      m!.fecha_comprometida = p.p_fecha;
      m!.updated_at = iso(new Date());
      break;
    case "set_fecha_requerida_cliente":
      m!.fecha_requerida_cliente = p.p_fecha;
      m!.motivo_fecha_requerida = p.p_motivo ?? null;
      m!.updated_at = iso(new Date());
      break;
    case "iniciar_trabajo":
      m!.updated_at = iso(new Date());
      break;
    case "registrar_bloqueo":
      db.candado_events.push({ id: nuevoId("k"), material_id: m!.id, status_desde: m!.status, status_hacia: p.p_status_destino, status_destino: p.p_status_destino, mensaje: p.p_mensaje, usuario: yo(), created_at: iso(new Date()) });
      break;
    case "client_decision": {
      if (soyCliente() && !puedeDecidir(miNivel(), m!.status)) return { data: null, error: { message: "Su cuenta no puede aprobar ni devolver en esta etapa. Lo hace otra persona de su equipo." } };
      db.approvals.push({ id: nuevoId("p"), material_id: m!.id, stage: m!.status, decision: p.p_decision, motivo: p.p_motivo ?? null, approver_id: yo(), comentario: p.p_comentario ?? null, version_id: p.p_version_id ?? null, created_at: iso(new Date()) });
      const i = IDX[m!.status];
      if (p.p_decision === "aprobado") moverA(m!, estadosOrden[Math.min(i + 1, estadosOrden.length - 1)]);
      else moverA(m!, m!.status === "aprobacion_cliente_medico" ? "desarrollo_medico" : "desarrollo_grafico");
      break;
    }
    default:
      return { data: null, error: { message: `Acción no disponible en la demo: ${nombre}` } };
  }
  guardar();
  return { data: true, error: null };
}

// ── Archivos: lo que se sube se guarda en este navegador; lo de fábrica es una muestra ──
const CLAVE_ARCHIVOS = "ssam-demo-archivos-v1";
// ruta → archivo (data URL) guardado en el navegador; en uso se sirve como blob URL.
const guardados = new Map<string, string>(
  (() => {
    try {
      return Object.entries(JSON.parse(localStorage.getItem(CLAVE_ARCHIVOS) || "{}")) as [string, string][];
    } catch {
      return [];
    }
  })(),
);
function aBlobUrl(dato: string) {
  try {
    const [cab, b64] = dato.split(",");
    const tipo = cab.match(/data:([^;]+)/)?.[1] ?? "application/octet-stream";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: tipo }));
  } catch {
    return dato;
  }
}
const subidos = new Map<string, string>([...guardados.entries()].map(([k, v]) => [k, aBlobUrl(v)]));
function recargarArchivos() {
  try {
    const t = JSON.parse(localStorage.getItem(CLAVE_ARCHIVOS) || "{}") as Record<string, string>;
    for (const [k, v] of Object.entries(t)) {
      if (!guardados.has(k)) {
        guardados.set(k, v);
        subidos.set(k, aBlobUrl(v));
      }
    }
  } catch {
    /* nada */
  }
}
function guardarArchivos() {
  const lista = [...guardados.entries()];
  // Si no cabe todo, se quitan los más viejos hasta que quepa.
  for (let desde = 0; desde <= lista.length; desde++) {
    try {
      localStorage.setItem(CLAVE_ARCHIVOS, JSON.stringify(Object.fromEntries(lista.slice(desde))));
      return;
    } catch {
      /* lleno: probar con menos */
    }
  }
}
function muestra(ruta: string) {
  const nombre = ruta.split("/").pop() ?? "archivo";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#F5C245"/><stop offset="1" stop-color="#E47739"/></linearGradient></defs><rect width="1200" height="800" fill="#F8F9FA"/><rect x="0" y="0" width="1200" height="14" fill="url(#g)"/><text x="600" y="380" font-family="Inter,Arial" font-size="44" font-weight="700" fill="#4E5964" text-anchor="middle">Material de muestra</text><text x="600" y="440" font-family="Inter,Arial" font-size="26" fill="#8894A0" text-anchor="middle">${nombre} · datos ficticios</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
// PDF de muestra de 3 páginas (texto ficticio) para probar la revisión página por página.
const pdfs = new Map<string, string>();
function pdfMuestra(ruta: string) {
  if (pdfs.has(ruta)) return pdfs.get(ruta)!;
  const limpio = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7E]/g, " ").replace(/[()\\]/g, "");
  const nombre = limpio((ruta.split("/").pop() ?? "material").replace(/\.pdf$/i, "").replace(/_/g, " "));
  const paginas = [
    ["Material de muestra", nombre, "Datos ficticios para probar la revision.", "Beneficio principal: mejora la adherencia al tratamiento.", "Referencia 1: Estudio clinico fase III, 2024.", "Referencia 2: Guia de practica clinica, 2023."],
    ["Mecanismo de accion", "Texto de ejemplo para subrayar o resaltar.", "Posologia: una tableta al dia con alimentos.", "Leyenda regulatoria: consulte la IPP.", "Registro sanitario: 000M0000 SSA IV."],
    ["Informacion para prescribir", "Contraindicaciones: hipersensibilidad.", "Reporte las sospechas de reacciones adversas.", "Aviso de publicidad: 000000000A0000.", "Spark225 - pieza de prueba"],
  ];
  const objs: string[] = [];
  objs.push("<< /Type /Catalog /Pages 2 0 R >>");
  const kids = paginas.map((_, i) => `${4 + i * 2} 0 R`).join(" ");
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${paginas.length} >>`);
  objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  paginas.forEach((lineas, i) => {
    const flujo = [
      "0.96 0.76 0.27 rg 0 579 842 16 re f",
      "0.89 0.47 0.22 rg 0 0 842 6 re f",
      "0.31 0.35 0.39 rg",
      `BT /F1 30 Tf 60 500 Td (${lineas[0]}) Tj ET`,
      ...lineas.slice(1).map((l, k) => `BT /F1 ${k === 0 && i === 0 ? 18 : 15} Tf 60 ${440 - k * 42} Td (${l}) Tj ET`),
      `BT /F1 10 Tf 740 24 Td (Pagina ${i + 1} de ${paginas.length}) Tj ET`,
    ].join("\n");
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    objs.push(`<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`);
  });
  let pdf = "%PDF-1.4\n";
  const offs: number[] = [];
  objs.forEach((o, i) => {
    offs.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
  pdfs.set(ruta, url);
  return url;
}
const firmar = (ruta: string) => subidos.get(ruta) ?? (/\.pdf$/i.test(ruta) ? pdfMuestra(ruta) : muestra(ruta));

const storage = {
  from() {
    return {
      async upload(ruta: string, archivo: Blob) {
        subidos.set(ruta, URL.createObjectURL(archivo));
        // Se guarda en el navegador (si cabe) para que siga ahí al cambiar de rol.
        if (archivo.size < 1_500_000) {
          try {
            const dato: string = await new Promise((ok, mal) => {
              const lector = new FileReader();
              lector.onload = () => ok(String(lector.result));
              lector.onerror = mal;
              lector.readAsDataURL(archivo);
            });
            guardados.set(ruta, dato);
            guardarArchivos();
          } catch {
            /* se queda solo en memoria */
          }
        }
        return { data: { path: ruta }, error: null };
      },
      async createSignedUrl(ruta: string) {
        return { data: { signedUrl: firmar(ruta) }, error: null };
      },
      async createSignedUrls(rutas: string[]) {
        return { data: rutas.map((path) => ({ path, signedUrl: firmar(path), error: null })), error: null };
      },
      async remove() {
        return { data: [], error: null };
      },
      getPublicUrl(ruta: string) {
        return { data: { publicUrl: firmar(ruta) } };
      },
    };
  },
};

// ── Sesión ────────────────────────────────────────────────────────────────
function sesion() {
  sincronizar();
  const id = yo();
  if (!id) return null;
  const p = db.profiles.find((x) => x.id === id);
  return { access_token: "demo", user: { id, email: p?.email ?? "", app_metadata: {}, user_metadata: {}, aud: "demo", created_at: iso(new Date()) } };
}
const sinDemo = async () => ({ data: null, error: { message: "En la demo se entra eligiendo un rol." } });
const auth = {
  async getSession() { return { data: { session: sesion() }, error: null }; },
  async getUser() { return { data: { user: sesion()?.user ?? null }, error: null }; },
  onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },
  async signOut() { guardarRolDemo(null); return { error: null }; },
  signInWithPassword: sinDemo,
  signInWithOtp: sinDemo,
  resetPasswordForEmail: sinDemo,
  updateUser: sinDemo,
};

// ── Tiempo real: no hace falta; la demo vive en esta pestaña ──
function channel() {
  const canal: any = {
    on() { return canal; },
    subscribe(cb?: (s: string) => void) { setTimeout(() => cb?.("SUBSCRIBED"), 0); return canal; },
    unsubscribe() { return Promise.resolve("ok"); },
  };
  return canal;
}

export const fakeSupabase: any = {
  from: (t: string) => new Consulta(t),
  rpc: (n: string, p: Fila = {}) => new Promise<Res>((res) => setTimeout(() => res(rpc(n, p)), 80)),
  storage,
  auth,
  channel,
  removeChannel: async () => "ok",
  removeAllChannels: async () => [],
};

// Útil para depurar desde la consola del navegador.
export const _demo = { get db() { return db; }, fecha, hoy0 };
// Solo en la demo: permite probar desde la consola que las reglas de la base
// (poderes y bitácora) bloquean a quien no tiene poder, igual que haría RLS.
if (typeof window !== "undefined") (window as any).ssamDemo = { supabase: fakeSupabase };
