// Capa de datos. En la fase 1 todo vive en el navegador (localStorage) con datos ficticios.
// Cuando haya acceso a Supabase, se reemplaza este archivo por llamadas a tablas con RLS
// manteniendo las mismas funciones públicas.
import { semilla, hoyISO, sumarDias, sumarDiasHabiles, ESTATUS, LAYOUT_INICIAL, VERSION_DATOS, fichaCliente, minutasEjemplo } from './datos.js?v=202612301600';

const CLAVE = 'ssam-equipo-datos';
const CLAVE_V4 = 'ssam-equipo-v4';
const DIA_MS = 86400000;
let estado = cargar();
const oyentes = new Set();
export let errorGuardado = false;

// Carga a prueba de fallos: lee, migra versiones viejas y repara lo que venga roto.
// Si nada sirve, arranca con los datos de ejemplo. Nunca deja la app en blanco.
function cargar() {
  try {
    const crudo = localStorage.getItem(CLAVE) || localStorage.getItem(CLAVE_V4);
    if (crudo) {
      const e = JSON.parse(crudo);
      if (e && (e.version === 4 || e.version === VERSION_DATOS)) return purgar(reparar(migrar(e)));
    }
  } catch (_) { /* datos ilegibles o sin almacenamiento: se usa la semilla */ }
  return semilla();
}
// v4 → v5: clientes con estado y satisfacción, proyectos con responsable, minutas; adiós a los flujos.
function migrar(e) {
  if (e.version === 4) {
    e.clientes = (e.clientes || []).map((c) => ({ ...fichaCliente(c.id), ...c }));
    e.proyectos = (e.proyectos || []).map((p) => ({ responsable: 'adan', entrega: null, ...p }));
    const H = hoyISO();
    e.minutas = minutasEjemplo(H, (d) => new Date(Date.now() - d * DIA_MS).toISOString());
    delete e.flujos;
    e.version = VERSION_DATOS;
  }
  return e;
}
// Repara datos incompletos: listas que falten, actividades sin título o con cliente inexistente.
function reparar(e) {
  const base = semilla();
  ['personas', 'clientes', 'proyectos', 'actividades', 'avisos', 'correos', 'minutas', 'eventos'].forEach((k) => { if (!Array.isArray(e[k])) e[k] = base[k]; });
  ['hitos', 'riesgos', 'areas', 'documentos', 'reportes', 'objetivos', 'equipo', 'medicos', 'studio_marcas', 'studio_recursos', 'studio_piezas', 'studio_encargos', 'studio_estudios', 'cpg_planes', 'cpg_anuncios', 'cpg_semanas'].forEach((k) => { if (!Array.isArray(e[k])) e[k] = []; });
  ['personal', 'layouts', 'prefs'].forEach((k) => { if (!e[k] || typeof e[k] !== 'object') e[k] = {}; });
  if (!e.chat || !Array.isArray(e.chat.mensajes)) e.chat = base.chat;
  if (!e.personas.length) e.personas = base.personas;
  if (!e.papeleraDias) e.papeleraDias = 30;
  const clientes = new Set(e.clientes.map((c) => c.id));
  const personas = new Set(e.personas.map((p) => p.id));
  e.actividades = e.actividades.filter((a) => a && a.id && typeof a.titulo === 'string').map((a) => ({
    colaboradores: [], checklist: [], enlaces: [], notas: '', historial: [], repeticion: { tipo: 'no', cada: 7 }, esfuerzo: 'S', estatus: 'pendiente', ...a,
    cliente: !e.clientes.length || clientes.has(a.cliente) ? a.cliente : 'interno', // la cuenta de médico no recibe clientes: no se toca
    responsable: !a.responsable ? null : personas.has(a.responsable) ? a.responsable : e.personas[0].id, // sin nadie = «Por asignar» (3 dic)
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(a.fecha || '') ? a.fecha : hoyISO(),
  }));
  e.clientes.forEach((c) => { if (!Array.isArray(c.satisfaccion)) c.satisfaccion = []; if (!c.salud) c.salud = 'bien'; if (!c.etapa) c.etapa = c.id === 'interno' ? 'interna' : 'activo';
    if (c.id === 'interno' && c.nombre === 'Spark') c.nombre = 'Spark225'; }); // nombre completo de la marca
  e.minutas.forEach((m) => { if (!Array.isArray(m.acuerdos)) m.acuerdos = []; });
  return e;
}
function purgar(e) {
  const limite = Date.now() - e.papeleraDias * DIA_MS;
  e.actividades = e.actividades.filter((a) => !a.archivada || new Date(a.archivada).getTime() > limite);
  return e;
}
// «Ver como» (Fase A1): solo lectura. Nada se guarda ni se sube mientras está activo; al salir se recarga.
let soloLectura = false;
export const ponerSoloLectura = (v) => { soloLectura = !!v; };
export const esSoloLectura = () => soloLectura;
function guardar() {
  if (soloLectura) { oyentes.forEach((f) => f(estado)); return; }
  if (nube.activa) programarSubida();
  else { try { localStorage.setItem(CLAVE, JSON.stringify(estado)); errorGuardado = false; } catch (_) { errorGuardado = true; } }
  oyentes.forEach((f) => f(estado));
}
// Si la app está abierta en dos pestañas, ambas ven lo mismo y no se pisan.
try {
  addEventListener('storage', (ev) => {
    if (nube.activa || ev.key !== CLAVE || !ev.newValue) return;
    try { estado = purgar(reparar(migrar(JSON.parse(ev.newValue)))); oyentes.forEach((f) => f(estado)); } catch (_) { /* se ignora un valor roto */ }
  });
} catch (_) { /* sin ventana */ }

export const store = {
  get: () => estado,
  suscribir(f) { oyentes.add(f); return () => oyentes.delete(f); },
  restablecer() { if (nube.activa) return; estado = semilla(); guardar(); },
  // Vuelve a los datos de demostración (al cerrar sesión).
  modoDemo() { detenerNube(); estado = cargar(); oyentes.forEach((f) => f(estado)); },
  // Respaldo: descarga todo en un archivo y lo restaura validándolo antes.
  exportar() { return JSON.stringify(estado, null, 1); },
  importar(texto) {
    let e;
    try { e = JSON.parse(texto); } catch (_) { return { ok: false, motivo: 'El archivo no es un respaldo válido.' }; }
    if (!e || !(e.version === 4 || e.version === VERSION_DATOS) || !Array.isArray(e.actividades)) return { ok: false, motivo: 'El archivo no es un respaldo del Portal de colaboradores.' };
    estado = purgar(reparar(migrar(e))); guardar();
    return { ok: true, n: estado.actividades.length };
  },
};

const uid = (p) => p + Math.random().toString(36).slice(2, 9);
const ahora = () => new Date().toISOString();
const nombreEstatus = (id) => ESTATUS.find((s) => s.id === id)?.nombre || id;
const persona = (id) => estado.personas.find((p) => p.id === id);
const act = (id) => estado.actividades.find((a) => a.id === id);
function log(a, quien, que, motivo) { a.historial = [...(a.historial || []), { cuando: ahora(), quien, que, ...(motivo ? { motivo } : {}) }]; }
function avisar(para, texto, actividad, tipo) {
  if (!para) return;
  estado.avisos = [{ id: uid('n'), para, cuando: ahora(), leido: false, tipo, texto, actividad }, ...estado.avisos].slice(0, 60);
}

// ---------- Etiquetas: colaboradores nuevos y menciones con @ ----------
function mencionados(texto) {
  const t = (texto || '').toLowerCase();
  return estado.personas.filter((p) => t.includes('@' + p.corto.toLowerCase()) || t.includes('@' + p.nombre.split(' ')[0].toLowerCase())).map((p) => p.id);
}
function avisarEtiquetas(a, antes, uId) {
  const quien = persona(uId)?.corto || 'Alguien';
  (a.colaboradores || []).filter((id) => id !== uId && !(antes?.colaboradores || []).includes(id))
    .forEach((id) => avisar(id, `${quien} te agregó a «${a.titulo}».`, a.id, 'colaboracion'));
  const previas = new Set(mencionados(antes?.notas));
  mencionados(a.notas).filter((id) => id !== uId && !previas.has(id))
    .forEach((id) => avisar(id, `${quien} te mencionó en «${a.titulo}».`, a.id, 'mencion'));
}

// ---------- Consultas ----------
export function esAdmin(uId) { const p = persona(uId); return p && (p.permiso === 'admin' || p.permiso === 'dueno'); }
// Ver y manejar las tareas de todo el equipo desde su página (30 dic): solo el perfil dueño (Dirección) y su cuenta espejo. Los administradores no.
export const veEquipo = (uId) => persona(uId)?.permiso === 'dueno';
// Identidad Google ↔ Notion: una cuenta «espejo» comparte el Notion de su dueño (otra cuenta de la misma persona).
// En listas de personas cada quien aparece una sola vez: se ve la cuenta con la que entraste y se oculta su pareja.
export function personasUnicas(yo) {
  const yoP = estado.personas.find((p) => p.id === yo);
  return estado.personas.filter((p) => p.id === yo || (!p.espejoDe && !p.suspendido && p.id !== yoP?.espejoDe));
}
export function mismaPersona(a, b) {
  if (a === b) return true;
  const pa = estado.personas.find((p) => p.id === a), pb = estado.personas.find((p) => p.id === b);
  return (pa?.espejoDe && pa.espejoDe === b) || (pb?.espejoDe && pb.espejoDe === a) || false;
}
// Cuenta espejo (Carlos entra con contacto@ y su Notion es cgomez@): las dos cuentan como la misma persona (WhatsApp 4 dic:
// «tengo muchas tareas en Notion que no están en el Portal» eran las que solo tenían su otra cuenta).
export function participa(a, uId) { return a.responsable === uId || (a.colaboradores || []).includes(uId) || mismaPersona(a.responsable, uId) || (a.colaboradores || []).some((c) => mismaPersona(c, uId)); }
// ---------- Lo que necesita una tarea (3 dic): tareas ligadas e insumos ----------
// dependencias: [idTarea] (antes «dependeDe», una sola). insumos: [{ id, texto, de, externo, pidio, cuando, recibido }].
export function dependenciasDe(a) {
  const l = Array.isArray(a?.dependencias) ? a.dependencias : [];
  return [...new Set([...l, ...(a?.dependeDe ? [a.dependeDe] : [])])].filter((x) => x && x !== a.id);
}
export function dependenciasAbiertas(a) {
  return dependenciasDe(a).map(act).filter((d) => d && !d.archivada && !d.borrado && d.estatus !== 'hecho');
}
export function dependenciaAbierta(a) { return dependenciasAbiertas(a)[0] || null; }
// Tareas abiertas que esperan a esta.
export function detieneA(id) {
  return estado.actividades.filter((x) => !x.archivada && !x.borrado && x.estatus !== 'hecho' && dependenciasDe(x).includes(id));
}
// ¿Ligar «id» a «dep» haría un círculo (dep ya espera, directa o indirectamente, a id)?
export function creariaCiclo(id, dep) {
  if (!id || !dep) return false;
  if (id === dep) return true;
  const vistos = new Set(); const pila = [dep];
  while (pila.length) {
    const x = pila.pop(); if (x === id) return true;
    if (vistos.has(x)) continue; vistos.add(x);
    const t = act(x); if (t) pila.push(...dependenciasDe(t));
  }
  return false;
}
// ---------- RACI (4 dic): A aprueba (una persona), C consultados, I informados ----------
// Con Aprobador, la tarea no se termina sola: pasa a «En revisión» hasta que el Aprobador la aprueba.
export const requiereAprobacion = (a, uId) => !!a?.aprobador && a.aprobador !== uId && a.aprobacion?.estado !== 'aprobada';
export const esperaAprobacion = (a) => !!a?.aprobador && a.estatus === 'esperando' && a.aprobacion?.estado === 'pendiente';
export function porAprobar(uId) {
  return estado.actividades.filter((x) => !x.archivada && !x.borrado && x.aprobador === uId && esperaAprobacion(x));
}
export function aprobarTarea(id, uId, comentario) {
  const a = act(id); if (!a) return { ok: false, motivo: 'No encontré la tarea.' };
  if (a.aprobador !== uId && !esAdmin(uId)) return { ok: false, motivo: 'Solo el Aprobador la aprueba.' };
  a.aprobacion = { estado: 'aprobada', por: uId, cuando: ahora(), comentario: comentario || null };
  log(a, uId, 'la aprobó', comentario);
  if (a.responsable && a.responsable !== uId) avisar(a.responsable, `${persona(uId)?.corto} aprobó «${a.titulo}». Quedó terminada.`, a.id, 'aprobacion');
  actualizar(id, { estatus: 'hecho' }, uId);
  return { ok: true };
}
export function regresarTarea(id, uId, comentario) {
  const a = act(id); if (!a) return { ok: false, motivo: 'No encontré la tarea.' };
  if (a.aprobador !== uId && !esAdmin(uId)) return { ok: false, motivo: 'Solo el Aprobador la regresa.' };
  if (!(comentario || '').trim()) return { ok: false, motivo: 'Escribe qué falta para aprobarla.' };
  a.aprobacion = { estado: 'regresada', por: uId, cuando: ahora(), comentario: comentario.trim() };
  log(a, uId, 'la regresó sin aprobar', comentario.trim());
  if (a.responsable && a.responsable !== uId) avisar(a.responsable, `${persona(uId)?.corto} regresó «${a.titulo}»: ${comentario.trim()}`, a.id, 'aprobacion');
  actualizar(id, { estatus: 'en_curso' }, uId);
  return { ok: true };
}
function avisarRaci(a, antes, uId) {
  const nuevos = (campo) => (a[campo] || []).filter((p) => !(antes?.[campo] || []).includes(p));
  if (a.aprobador && a.aprobador !== antes?.aprobador) {
    log(a, uId, `puso a ${persona(a.aprobador)?.corto} como Aprobador`);
    if (a.aprobador !== uId) avisar(a.aprobador, `${persona(uId)?.corto} te puso como Aprobador de «${a.titulo}». Te llegará cuando esté lista para aprobar.`, a.id, 'raci');
  }
  nuevos('consultados').forEach((p) => { if (p !== uId) avisar(p, `Te van a consultar en «${a.titulo}» (${persona(uId)?.corto} te puso en Consultados).`, a.id, 'raci'); });
  if (a.raciValidado && !antes?.raciValidado) log(a, uId, 'validó el RACI');
}

export const insumosPendientes = (a) => (a?.insumos || []).filter((n) => !n.recibido);
// Lo que otros esperan de mí: tareas suyas detenidas por las mías e insumos que me piden.
export function teEsperan(uId) {
  const mias = new Set(estado.actividades.filter((x) => !x.archivada && !x.borrado && x.estatus !== 'hecho' && mismaPersona(x.responsable, uId)).map((x) => x.id));
  const tareas = estado.actividades.filter((x) => !x.archivada && !x.borrado && x.estatus !== 'hecho' && x.responsable !== uId)
    .map((x) => ({ a: x, por: dependenciasDe(x).filter((d) => mias.has(d)).map(act) })).filter((x) => x.por.length);
  const insumos = estado.actividades.filter((x) => !x.archivada && !x.borrado && x.estatus !== 'hecho')
    .flatMap((x) => insumosPendientes(x).filter((n) => n.de === uId).map((n) => ({ a: x, n })));
  return { tareas, insumos };
}
export function estatusVisible(a) {
  if (a.estatus !== 'hecho' && dependenciaAbierta(a)) return 'bloqueado';
  return a.estatus;
}
// En espera de OC (spec 28 nov): proyecto con «En espera de cliente» + On Hold. Sus tareas no tienen fecha, no cuentan como
// vencidas ni en el % a tiempo. Las de Pre-venta NO entran en espera. Se marca en una copia: nunca se guarda en la nube.
export function enEsperaOC(a) {
  const p = a.proyecto && estado.proyectos.find((x) => x.id === a.proyecto);
  return !!(p && p.esperaOC && p.tipo !== 'preventa');
}
export function vigentes() {
  return estado.actividades.filter((a) => !a.archivada).map((a) => (a.estatus !== 'hecho' && enEsperaOC(a) ? { ...a, sinFecha: true, esperaOC: true } : a));
}

// ---------- Validación ----------
// ---------- Fechas por fase (3 dic) ----------
// Si la fase de la tarea tiene fechas (Organizar fases), la fecha límite debe caer dentro de ellas.
const fmtDiaFase = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' });
const diaFase = (d) => fmtDiaFase.format(new Date(d + 'T12:00:00')).replace(/\./g, '');
export function rangoDeFase(pid, nombre) {
  if (!pid || !nombre) return null;
  const f = fasesProyecto(pid).find((x) => x.nombre === nombre);
  return f && (f.inicio || f.fin) ? { inicio: f.inicio || null, fin: f.fin || null } : null;
}
export function textoRangoFase(r) { return r ? `${r.inicio ? diaFase(r.inicio) : '…'} – ${r.fin ? diaFase(r.fin) : '…'}` : ''; }
// Devuelve el motivo si la fecha queda fuera de su fase; null si está bien (o no hay fechas que revisar).
export function fueraDeFase(a) {
  if (!a?.fecha || a.sinFecha || !a.fasePlan) return null;
  const r = rangoDeFase(a.proyecto, a.fasePlan); if (!r) return null;
  if (r.inicio && a.fecha < r.inicio) return `La fase «${a.fasePlan}» empieza el ${diaFase(r.inicio)}; pon una fecha dentro de ${textoRangoFase(r)} o cambia la fase.`;
  if (r.fin && a.fecha > r.fin) return `La fase «${a.fasePlan}» termina el ${diaFase(r.fin)}; pon una fecha dentro de ${textoRangoFase(r)} o cambia la fase.`;
  return null;
}

// antes: la tarea como estaba guardada. La regla de la fase solo se revisa si cambió la fecha o la fase
// (o si es nueva), para no trabar cambios menores en tareas que ya venían fuera de rango.
export function validar(a, antes) {
  const e = {};
  if (!a.titulo || !a.titulo.trim()) e.titulo = 'Escribe un título.';
  if (!a.responsable) e.responsable = 'Elige quién la hace.';
  if (!a.fecha) e.fecha = 'Pon la fecha límite.';
  if (!a.cliente) e.cliente = 'Elige un cliente o «Interno Spark225».';
  if (!a.proyecto) e.proyecto = 'Elige un proyecto.';
  if (!a.esfuerzo) e.esfuerzo = 'Elige el tamaño.';
  if (a.bloque && !a.bloque.inicio) e.bloque = 'Pon la hora de inicio o quita el bloque.';
  if (a.repeticion?.tipo === 'cada_n' && !(a.repeticion.cada >= 1)) e.repeticion = 'Indica cada cuántos días.';
  if (a.dependeDe && a.dependeDe === a.id) e.dependeDe = 'No puede depender de sí misma.';
  const ciclo = a.id && dependenciasDe(a).map(act).find((d) => d && creariaCiclo(a.id, d.id));
  if (ciclo) e.dependeDe = `«${ciclo.titulo}» ya espera a esta tarea; no pueden esperarse entre sí.`;
  if (!e.fecha && a.estatus === 'hecho' && antes?.estatus !== 'hecho' && a.sinFecha) e.fecha = 'Ponle fecha antes de terminarla: elige una arriba.';
  // Carlos 7 dic: ninguna tarea se cierra sin fecha de cierre (Notion «Fecha Entrega REAL»). Solo al cerrarla o si la quitan.
  if (a.estatus === 'hecho' && !a.entregaReal && (!antes || antes.estatus !== 'hecho' || antes.entregaReal)) e.entregaReal = 'Pon la fecha de cierre.';
  if (!e.fecha && (!antes || antes.fecha !== a.fecha || antes.fasePlan !== a.fasePlan || !!antes.sinFecha !== !!a.sinFecha)) { const f = fueraDeFase(a); if (f) e.fecha = f; }
  return e;
}

// ---------- Acciones ----------
export function nuevaVacia(uId, extra = {}) {
  return {
    id: null, titulo: '', estatus: 'pendiente', responsable: uId, colaboradores: [], cliente: null, proyecto: null,
    fecha: hoyISO(), prioridad: 'media', esfuerzo: null, bloque: null, repeticion: { tipo: 'no', cada: 7 }, dependeDe: null,
    foco: null, checklist: [], enlaces: [], notas: '', asignadaPor: uId, ...extra,
  };
}

export function crear(borrador, uId) {
  const { acuerdo: kid, ...resto } = borrador; // «acuerdo» solo liga la tarea con su minuta; no se guarda en la tarea
  const a = { ...resto, id: uid('a'), creada: ahora(), archivada: null, cerrada: null, fechaOriginal: borrador.fecha, historial: [] };
  if (kid && a.minuta) ligarAcuerdo(a.minuta, kid, a.id, uId);
  log(a, uId, 'creó la actividad');
  if (a.responsable !== uId) avisar(a.responsable, `${persona(uId)?.corto} te asignó «${a.titulo}».`, a.id, 'asignacion');
  avisarEtiquetas(a, null, uId);
  if (a.insumos?.length) avisarInsumos(a, [], uId);
  if (a.aprobador || a.consultados?.length) avisarRaci(a, null, uId);
  estado.actividades = [...estado.actividades, a];
  guardar();
  return a;
}

// Guarda cambios de edición. Si cambia la fecha límite, exige motivo (se valida en la interfaz).
export function actualizar(id, cambios, uId, motivoFecha) {
  const a = act(id); if (!a) return;
  // RACI: con Aprobador, «Terminada» pasa a «En revisión» y espera su aprobación.
  if (cambios.estatus === 'hecho' && a.estatus !== 'hecho' && requiereAprobacion({ ...a, ...cambios }, uId)) {
    cambios = { ...cambios, estatus: 'esperando', aprobacion: { estado: 'pendiente', pidio: uId, cuando: ahora() } };
    const ap = cambios.aprobador !== undefined ? cambios.aprobador : a.aprobador;
    avisar(ap, `${persona(uId)?.corto} terminó «${a.titulo}» y espera tu aprobación.`, a.id, 'aprobacion');
    log(a, uId, `la mandó a aprobación de ${persona(ap)?.corto}`);
  }
  const antes = { ...a };
  Object.assign(a, cambios);
  if ((cambios.fecha || cambios.sinFecha === false) && 'sinFecha' in a) delete a.sinFecha; // ya tiene fecha compromiso
  if (cambios.fecha && cambios.fecha !== antes.fecha) {
    log(a, uId, antes.sinFecha || !antes.fecha ? `le puso fecha límite ${cambios.fecha}` : `movió la fecha límite de ${antes.fecha} a ${cambios.fecha}`, motivoFecha);
    if (a.foco && cambios.fecha > hoyISO()) a.foco = null; // el foco es solo para hoy
  }
  if (cambios.responsable && cambios.responsable !== antes.responsable) {
    log(a, uId, `reasignó a ${persona(cambios.responsable)?.corto}`);
    if (cambios.responsable !== uId) avisar(cambios.responsable, `${persona(uId)?.corto} te asignó «${a.titulo}».`, a.id, 'asignacion');
  }
  if (cambios.titulo && cambios.titulo !== antes.titulo) log(a, uId, 'cambió el título');
  // 30 dic: que ningún cambio quede sin registro.
  const otro = (k) => cambios[k] !== undefined && JSON.stringify(cambios[k] ?? null) !== JSON.stringify(antes[k] ?? null);
  if (otro('cliente')) log(a, uId, `la pasó a ${estado.clientes.find((c) => c.id === cambios.cliente)?.nombre || 'otro cliente'}`);
  if (otro('proyecto')) { const pr = estado.proyectos.find((p) => p.id === cambios.proyecto); if (pr && pr.nombre !== 'General') log(a, uId, `la movió al proyecto «${pr.nombre}»`); }
  if (otro('colaboradores')) {
    const ya = new Set(antes.colaboradores || []), van = new Set(a.colaboradores || []);
    const nombres = (l) => l.map((id) => persona(id)?.corto).filter(Boolean).join(', ');
    const suma = nombres([...van].filter((id) => !ya.has(id))), quita = nombres([...ya].filter((id) => !van.has(id) && id !== a.responsable));
    if (suma) log(a, uId, `agregó a ${suma}`);
    if (quita) log(a, uId, `quitó a ${quita}`);
  }
  if (otro('notas')) log(a, uId, 'cambió la descripción');
  if (otro('checklist')) log(a, uId, 'cambió los pasos');
  if (otro('enlaces')) log(a, uId, 'cambió los archivos y enlaces');
  if (otro('esfuerzo')) log(a, uId, 'cambió el tamaño');
  if (cambios.fasePlan !== undefined && cambios.fasePlan !== antes.fasePlan) log(a, uId, cambios.fasePlan ? `la movió a la fase «${cambios.fasePlan}»` : 'le quitó la fase');
  if (cambios.frente !== undefined && cambios.frente !== antes.frente) log(a, uId, cambios.frente ? `la movió al frente «${cambios.frente}»` : 'le quitó el frente');
  if (cambios.prioridad !== undefined && cambios.prioridad !== antes.prioridad) log(a, uId, cambios.prioridad ? `puso prioridad ${cambios.prioridad}` : 'quitó la prioridad');
  if (cambios.colaboradores || cambios.notas !== undefined) avisarEtiquetas(a, antes, uId);
  if (cambios.dependencias) {
    const ya = new Set(dependenciasDe(antes)); const ahoraL = dependenciasDe(a);
    ahoraL.filter((d) => !ya.has(d)).forEach((d) => log(a, uId, `la ligó a «${act(d)?.titulo || d}» (espera a que termine)`));
    [...ya].filter((d) => !ahoraL.includes(d)).forEach((d) => log(a, uId, `ya no espera a «${act(d)?.titulo || d}»`));
    a.dependeDe = null; // todo vive en «dependencias»
  }
  if (cambios.insumos) avisarInsumos(a, antes.insumos || [], uId);
  if (cambios.aprobador !== undefined || cambios.consultados || cambios.raciValidado !== undefined) avisarRaci(a, antes, uId);
  if (cambios.estatus && cambios.estatus !== antes.estatus) aplicarEstatus(a, antes.estatus, cambios.estatus, uId);
  estado.actividades = [...estado.actividades];
  guardar();
}

function avisarInsumos(a, antes, uId) {
  const previo = new Map(antes.map((n) => [n.id, n]));
  for (const n of a.insumos || []) {
    const p = previo.get(n.id);
    if (!p) {
      log(a, uId, `pidió «${n.texto}»${n.de ? ` a ${persona(n.de)?.corto}` : n.externo ? ` a ${n.externo}` : ''}`);
      if (n.de && n.de !== uId) avisar(n.de, `${persona(uId)?.corto} necesita de ti: «${n.texto}» para «${a.titulo}».`, a.id, 'insumo');
    } else if (n.recibido && !p.recibido) {
      log(a, uId, `marcó como recibido «${n.texto}»`);
      if (n.pidio && n.pidio !== uId) avisar(n.pidio, `${persona(uId)?.corto} marcó como recibido «${n.texto}» en «${a.titulo}».`, a.id, 'insumo');
    }
  }
  for (const p of antes) if (!(a.insumos || []).some((n) => n.id === p.id)) log(a, uId, `quitó «${p.texto}» de lo que necesita`);
}
// Al terminar una tarea, quien la esperaba se entera (y sabe si todavía espera otras).
function avisarDesbloqueo(a, uId) {
  for (const x of detieneA(a.id)) {
    const faltan = dependenciasAbiertas(x).filter((d) => d.id !== a.id);
    const texto = faltan.length ? `«${a.titulo}» terminó; «${x.titulo}» todavía espera ${faltan.length === 1 ? `a «${faltan[0].titulo}»` : `${faltan.length} tareas`}.` : `Ya puedes empezar «${x.titulo}»: «${a.titulo}» terminó.`;
    log(x, uId, `«${a.titulo}» terminó`);
    if (x.responsable && x.responsable !== uId) avisar(x.responsable, texto, x.id, 'desbloqueo');
  }
}

function aplicarEstatus(a, de, a_, uId) {
  log(a, uId, `cambió el estatus a ${nombreEstatus(a_)}`);
  if (a_ === 'hecho') {
    a.cerrada = ahora();
    if (!a.entregaReal) { a.entregaReal = hoyISO(); a.cierreAuto = true; } // «Fecha Entrega REAL» de Notion; se puede elegir en la tarea
    if (a.asignadaPor && a.asignadaPor !== uId) avisar(a.asignadaPor, `${persona(uId)?.corto} cerró «${a.titulo}».`, a.id, 'cierre');
    if (a.repeticion && a.repeticion.tipo !== 'no') crearSiguiente(a, uId);
    avisarDesbloqueo(a, uId);
    (a.informados || []).forEach((p) => { if (p !== uId) avisar(p, `Para tu información: «${a.titulo}» se terminó.`, a.id, 'raci'); });
  } else if (de === 'hecho') {
    if (a.aprobacion) a.aprobacion = null; // si se reabre, la siguiente vez se vuelve a aprobar
    a.cerrada = null;
    if (a.cierreAuto) { a.entregaReal = null; a.cierreAuto = false; } // si la eligieron a mano, se respeta
  }
}

function siguienteFecha(fecha, r) {
  if (r.tipo === 'diaria') return sumarDiasHabiles(fecha, 1);
  if (r.tipo === 'semanal') return sumarDias(fecha, 7);
  if (r.tipo === 'mensual') { const d = new Date(fecha + 'T12:00:00'); d.setMonth(d.getMonth() + 1); return hoyISO(d); }
  if (r.tipo === 'cada_n') return sumarDias(fecha, Math.max(1, r.cada | 0));
  return null;
}
function crearSiguiente(a, uId) {
  const f = siguienteFecha(a.fecha, a.repeticion);
  if (!f) return;
  const ya = estado.actividades.some((x) => x.serie === (a.serie || a.id) && x.fecha === f && !x.archivada);
  if (ya) return;
  const n = {
    ...a, id: uid('a'), serie: a.serie || a.id, estatus: 'pendiente', fecha: f, fechaOriginal: f, foco: null,
    cerrada: null, archivada: null, creada: ahora(), checklist: a.checklist.map((c) => ({ ...c, id: uid('c'), hecho: false })), historial: [],
  };
  log(n, uId, 'se creó por repetición');
  estado.actividades.push(n);
}

export function cambiarEstatus(id, nuevo, uId) {
  const a = act(id); if (!a || a.estatus === nuevo) return { ok: true };
  if (nuevo === 'bloqueado') return { ok: false, pideMotivo: true, motivo: '¿Por qué queda en espera? Es obligatorio.' };
  const dep = dependenciaAbierta(a);
  if (dep && (nuevo === 'en_curso' || nuevo === 'hecho')) return { ok: false, motivo: `Espera a «${dep.titulo}».` };
  // Daily 4 dic: ninguna tarea se termina sin fecha (sin fecha no se puede medir si llegó a tiempo).
  if (nuevo === 'hecho' && (a.sinFecha || !a.fecha)) return { ok: false, sinFecha: true, motivo: 'Ponle fecha antes de terminarla.' };
  actualizar(id, { estatus: nuevo }, uId);
  return { ok: true, repite: nuevo === 'hecho' && a.repeticion?.tipo !== 'no' };
}

// Un clic en el anillo avanza: Pendiente → En curso → Hecho → Pendiente. Esperando o Bloqueado → En curso.
export function siguienteEstatus(e) {
  return { pendiente: 'en_curso', en_curso: 'hecho', hecho: 'pendiente', esperando: 'en_curso', bloqueado: 'en_curso' }[e] || 'pendiente';
}

// Foco de una persona (28 dic): lo ve quien está a cargo (también desde su cuenta espejo) y el colaborador que le puso la estrella.
// Las estrellas de antes no guardaban quién la puso (focoDe): esas las ven todos los que están en la tarea.
export function enFocoDe(a, uId, hoy = hoyISO()) {
  if (a.foco !== hoy) return false;
  if (mismaPersona(a.responsable, uId)) return true;
  return participa(a, uId) && (!a.focoDe || mismaPersona(a.focoDe, uId));
}
// Lugares ocupados del foco de quien marca la estrella (o de quien está a cargo, si quien la marca no participa).
export function focoLleno(a, uId) {
  const quien = participa(a, uId) ? uId : a.responsable;
  return vigentes().filter((x) => x.id !== a.id && x.estatus !== 'hecho' && enFocoDe(x, quien)).length >= 3;
}
export function alternarFoco(id, uId) {
  const a = act(id); if (!a) return { ok: false };
  const hoy = hoyISO();
  if (a.foco === hoy) { a.foco = null; a.focoDe = null; guardar(); return { ok: true, on: false }; }
  if (focoLleno(a, uId)) return { ok: false, motivo: 'Ya hay 3 actividades en foco hoy. Quita una primero.' };
  a.foco = hoy; a.focoDe = uId; log(a, uId, 'la marcó como foco de hoy'); guardar();
  return { ok: true, on: true };
}

export function archivar(id, uId) {
  const a = act(id); if (!a) return;
  a.archivada = ahora(); log(a, uId, 'la archivó');
  estado.actividades.forEach((x) => { if (x.dependeDe === id) x.dependeDe = null; if (x.dependencias?.includes(id)) x.dependencias = x.dependencias.filter((d) => d !== id); });
  guardar();
}
export function restaurar(id, uId) { const a = act(id); if (!a) return; a.archivada = null; log(a, uId, 'la restauró'); guardar(); }
export function borrarDefinitivo(id, uId) {
  if (!esAdmin(uId)) return { ok: false, motivo: 'Solo un admin puede borrar para siempre.' };
  estado.actividades = estado.actividades.filter((a) => a.id !== id);
  guardar();
  return { ok: true };
}

// Aviso de algo importante que llegó a tu correo (junta por aceptar, notas de Gemini). Una sola vez por «clave».
export function avisoImportante(uId, clave, texto, extra = {}) {
  if (!uId || estado.avisos.some((n) => n.clave === clave && n.para === uId)) return false;
  estado.avisos = [{ id: uid('n'), para: uId, cuando: ahora(), leido: false, tipo: 'importante', clave, texto, ...extra }, ...estado.avisos].slice(0, 60);
  guardar();
  return true;
}
// Spark Studio tiene sus propios avisos (tipo «studio»): cada espacio marca como leídos solo los suyos.
export function marcarAvisosLeidos(uId, studio = false) { estado.avisos.forEach((n) => { if (n.para === uId && (n.tipo === 'studio') === studio) n.leido = true; }); guardar(); }

export function horasEstimadas(a) { return ({ S: 1, M: 3, L: 6 })[a.esfuerzo] || 0; }

// ---------- Inicio personalizable y espacio personal ----------
export function layoutDe(uId) { return estado.layouts[uId] || LAYOUT_INICIAL; }
export function guardarLayout(uId, lista) { estado.layouts = { ...estado.layouts, [uId]: lista }; guardar(); }
export function personalDe(uId) { return estado.personal[uId] || { archivos: [], pendientes: [], nota: '' }; }
export function guardarPersonal(uId, cambios) { estado.personal = { ...estado.personal, [uId]: { ...personalDe(uId), ...cambios } }; guardar(); }

// Mover con arrastrar: a otra hora, a otro día o fuera de la mecha.
export function mover(id, { fecha, bloque }, uId, motivo) {
  const a = act(id); if (!a) return;
  const cambios = {};
  if (fecha && fecha !== a.fecha) cambios.fecha = fecha;
  if (bloque !== undefined) cambios.bloque = bloque;
  if (Object.keys(cambios).length) actualizar(id, cambios, uId, motivo);
}
export function visiblePara(a, uId) { return (a.cliente !== 'personal' && !a.personal) || mismaPersona(a.responsable, uId); }
// Filtro por cliente del Inicio (cada persona guarda el suyo).
export function enFiltroInicio(a, uId) { const c = prefsDe(uId).inicioCliente; return !c || a.cliente === c; }

// ---------- Preferencias de vista por persona ----------
export function prefsDe(uId) { return { vista: 'dia', acomodo: 'derecha', ...(estado.prefs[uId] || {}) }; }
export function guardarPrefs(uId, cambios) { estado.prefs = { ...estado.prefs, [uId]: { ...prefsDe(uId), ...cambios } }; guardar(); }

// ---------- Eventos para el historial (chat, facturas, mapa) ----------
function evento(quien, que, extra = {}) { estado.eventos = [{ id: uid('v'), cuando: ahora(), quien, que, ...extra }, ...(estado.eventos || [])].slice(0, 300); }

// Historial global de solo lectura: cambios de actividades + eventos del sistema.
export function historialGlobal() {
  const deActs = estado.actividades.flatMap((a) => (a.historial || []).map((h) => ({ ...h, actividad: a.id, titulo: a.titulo, cliente: a.cliente })));
  return [...deActs, ...(estado.eventos || [])].sort((x, y) => y.cuando.localeCompare(x.cuando));
}

// ---------- Correo (simulado hasta conectar Gmail) ----------
export function marcarCorreo(id, leido = true) { const m = estado.correos.find((x) => x.id === id); if (m) { m.leido = leido; guardar(); } }
export function correoAActividad(id, uId) {
  const m = estado.correos.find((x) => x.id === id); if (!m) return null;
  m.leido = true; m.actividad = true;
  const a = crear(nuevaVacia(uId, { titulo: m.asunto, cliente: m.cliente, proyecto: 'g-' + m.cliente, esfuerzo: 'S', notas: `Desde el correo de ${m.de}` }), uId);
  return a;
}

// ---------- Chat interno ----------
export function enviarMensaje(canal, de, cuerpo) {
  const msj = { id: uid('x'), canal, de, cuando: ahora(), ...cuerpo };
  estado.chat.mensajes = [...estado.chat.mensajes, msj];
  marcarLeidoCanal(canal, de, false);
  if (msj.tipo === 'factura') { evento(de, `envió la factura ${msj.archivo} a ${persona(msj.para)?.corto}`); avisar(msj.para, `${persona(de)?.corto} te envió una factura.`, null, 'factura'); }
  guardar();
  return msj;
}
export function marcarLeidoCanal(canal, uId, guardarYa = true) {
  estado.chat.leidos = { ...estado.chat.leidos, [uId]: { ...(estado.chat.leidos[uId] || {}), [canal]: ahora() } };
  if (guardarYa) guardar();
}
export function sinLeerChat(uId) {
  const l = estado.chat.leidos[uId] || {};
  return estado.chat.mensajes.filter((m) => m.de !== uId && estado.chat.canales.find((c) => c.id === m.canal)?.miembros.includes(uId) && (!l[m.canal] || m.cuando > l[m.canal])).length;
}
export function canalDirecto(a, b) {
  const id = 'dm-' + [a, b].sort().join('-');
  if (!estado.chat.canales.some((c) => c.id === id)) { estado.chat.canales = [...estado.chat.canales, { id, miembros: [a, b] }]; guardar(); }
  return id;
}
export const ESTATUS_FACTURA = ['enviada', 'recibida', 'pagada'];
export function avanzarFactura(msjId, uId) {
  const m = estado.chat.mensajes.find((x) => x.id === msjId); if (!m) return { ok: false };
  if (m.para !== uId && persona(uId)?.permiso !== 'dueno') return { ok: false, motivo: 'Solo quien la recibe la puede marcar.' };
  const i = ESTATUS_FACTURA.indexOf(m.estatus);
  if (i >= ESTATUS_FACTURA.length - 1) return { ok: false };
  m.estatus = ESTATUS_FACTURA[i + 1];
  evento(uId, `marcó la factura ${m.archivo} como ${m.estatus}`);
  if (m.de !== uId) avisar(m.de, `Tu factura ${m.archivo} está ${m.estatus}.`, null, 'factura');
  estado.chat.mensajes = [...estado.chat.mensajes];
  guardar();
  return { ok: true };
}

// ---------- Clientes ----------
export const clienteDe = (id) => estado.clientes.find((c) => c.id === id);
export function crearCliente(d, uId) {
  const base = d.nombre.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cliente';
  let id = base, k = 2;
  while (clienteDe(id)) id = base + '-' + k++;
  const c = { id, nombre: d.nombre.trim(), color: d.color, responsable: d.responsable, salud: d.salud || 'bien', etapa: d.etapa || 'activo',
    satisfaccion: d.satisfaccion ? [{ fecha: hoyISO(), valor: d.satisfaccion }] : [] };
  estado.clientes = [...estado.clientes, c];
  estado.proyectos = [...estado.proyectos, { id: 'g-' + id, nombre: 'General', cliente: id, responsable: d.responsable, entrega: null }];
  evento(uId, `agregó el cliente ${c.nombre}`, { cliente: id });
  guardar();
  return c;
}
export function actualizarCliente(id, cambios, uId) {
  const c = clienteDe(id); if (!c) return;
  if (cambios.salud && cambios.salud !== c.salud) evento(uId, `marcó a ${c.nombre} como «${{ bien: 'Va bien', atencion: 'Atención', riesgo: 'En riesgo' }[cambios.salud]}»`, { cliente: id });
  Object.assign(c, cambios);
  estado.clientes = [...estado.clientes];
  guardar();
}
// Una calificación por día: si ya hay una de hoy, se reemplaza.
export function calificar(id, valor, uId) {
  const c = clienteDe(id); if (!c) return;
  const hoy = hoyISO();
  c.satisfaccion = [...c.satisfaccion.filter((s) => s.fecha !== hoy), { fecha: hoy, valor }];
  evento(uId, `calificó la satisfacción de ${c.nombre}`, { cliente: id });
  estado.clientes = [...estado.clientes];
  guardar();
}

// ---------- Proyectos ----------
export function crearProyecto(d, uId) {
  const p = { id: uid('p'), nombre: d.nombre.trim(), cliente: d.cliente, responsable: d.responsable, entrega: d.entrega || null };
  estado.proyectos = [...estado.proyectos, p];
  evento(uId, `creó el proyecto ${p.nombre}`, { cliente: d.cliente });
  if (d.responsable && d.responsable !== uId) avisar(d.responsable, `${persona(uId)?.corto} te puso a cargo del proyecto «${p.nombre}».`, null, 'asignacion');
  guardar();
  return p;
}
export function avanceProyecto(pid) {
  const l = vigentes().filter((a) => a.proyecto === pid);
  return { total: l.length, hechas: l.filter((a) => a.estatus === 'hecho').length };
}

// ---------- Minutas desde el correo ----------
// Cuando llega la transcripción de una junta, se arma la minuta sola y queda visible para todo el equipo.
// Hoy es simulado: al conectar Gmail + Supabase, un proceso lee el correo y extrae los acuerdos con IA.
const PLANTILLAS_JUNTA = [
  { cliente: 'solumed', titulo: 'Seguimiento Solumed', resumen: 'Se revisaron los resultados de la semana y el siguiente reporte.',
    acuerdos: [['Preparar el reporte de la semana', 'adan', 2], ['Proponer dos piezas nuevas', 'paco', 3]] },
  { cliente: 'endodx', titulo: 'Junta con Endodx', resumen: 'El cliente confirmó fechas y pidió ver avances el viernes.',
    acuerdos: [['Enviar avances antes del viernes', 'adan', 2], ['Ajustar la parrilla de contenido', 'paco', 1]] },
  { cliente: 'novartis', titulo: 'Alcance con Novartis', resumen: 'Se definió el siguiente paso del alcance y quién lo presenta.',
    acuerdos: [['Enviar el alcance revisado', 'carlos', 3], ['Armar la presentación', 'adan', 2]] },
];
export function simularTranscripcion(uId) {
  const t = PLANTILLAS_JUNTA[(estado.minutas.length) % PLANTILLAS_JUNTA.length];
  const H = hoyISO();
  const mid = uid('mi'), cid = uid('m');
  estado.correos = [{ id: cid, de: 'Notas de reunión', cliente: t.cliente, asunto: 'Transcripción · ' + t.titulo, cuando: ahora(), leido: false, tipo: 'transcripcion', minuta: mid }, ...estado.correos];
  const m = { id: mid, cliente: t.cliente, titulo: t.titulo, fecha: ahora(), correo: cid, asistentes: estado.personas.map((p) => p.id), resumen: t.resumen,
    acuerdos: t.acuerdos.map(([texto, responsable, dias]) => ({ id: uid('k'), texto, responsable, fecha: sumarDiasHabiles(H, dias), tarea: null })) };
  estado.minutas = [m, ...estado.minutas];
  evento(uId, `recibió la minuta «${m.titulo}»`, { cliente: t.cliente });
  estado.personas.forEach((p) => avisar(p.id, `Nueva minuta: ${m.titulo}.`, null, 'minuta'));
  guardar();
  return m;
}
// Un acuerdo de la minuta se vuelve tarea con un toque (ya trae responsable, fecha y cliente).
export function acuerdoATarea(mid, kid, uId) {
  const m = estado.minutas.find((x) => x.id === mid); const k = m?.acuerdos.find((x) => x.id === kid);
  if (!k || k.tarea) return null;
  const a = crear(nuevaVacia(k.responsable, { titulo: k.texto, cliente: m.cliente, proyecto: 'g-' + m.cliente, fecha: k.fecha, esfuerzo: 'S', asignadaPor: uId, notas: [k.detalle, `De la minuta «${m.titulo}»`].filter(Boolean).join('\n') }), uId);
  k.tarea = a.id;
  estado.minutas = [...estado.minutas];
  guardar();
  return a;
}

// =====================================================================
// Modo nube (Supabase): mismos datos en memoria, se suben en segundo plano.
// =====================================================================
import { cargarTodo, subirDocs, subirAjustes, escucharCambios, actualizarMiPerfil } from './nube.js?v=202612301600';

// Colecciones que la base acepta solo después de su SQL; si aún no, se quedan en este navegador sin frenar lo demás.
const COLECCIONES_RH = new Set(['hitos', 'riesgos', 'areas', 'documentos', 'reportes', 'objetivos', 'equipo', 'studio_marcas', 'studio_recursos', 'studio_piezas', 'studio_encargos', 'studio_estudios']);
const COLECCIONES = ['actividades', 'clientes', 'proyectos', 'minutas', 'avisos', 'eventos', 'hitos', 'riesgos', 'areas', 'documentos', 'reportes', 'objetivos', 'equipo', 'studio_marcas', 'studio_recursos', 'studio_piezas', 'studio_encargos', 'studio_estudios', 'cpg_planes', 'cpg_anuncios', 'cpg_semanas'];
const COL_CPG = new Set(['cpg_planes', 'cpg_anuncios', 'cpg_semanas']);
const SIN_BORRADO = new Set(['avisos', 'eventos']); // se recortan en memoria; no se borran en la nube
export const nube = { activa: false, yo: null, estado: 'listo', pendientes: 0, ultimoError: '' };
const oyentesNube = new Set();
export const escucharNube = (f) => { oyentesNube.add(f); return () => oyentesNube.delete(f); };
const avisarNube = () => oyentesNube.forEach((f) => f({ ...nube }));
let foto = new Map();
let fotoAjustes = '';
let temporizador = null;
let reintento = 0;
let dejarDeEscuchar = null;

// Quién puede ver cada documento (las reglas de Supabase lo hacen cumplir).
function visibleParaDoc(col, d) {
  if (col === 'avisos') return [...new Set([d.para, nube.yo])]; // quien lo crea también debe poder leerlo (regla de Supabase al guardar)
  // Privacidad (spec 28 nov · sección 6): se hace cumplir en la base (visible_para + RLS), no solo en pantalla.
  if (col === 'actividades' && (d.personal || estado.clientes.find((c) => c.id === d.cliente)?.privado)) return conEspejos([d.responsable]);
  if (col === 'minutas' && minutaPrivada(d)) return conEspejos([...(d.asistentes || []), nube.yo]);
  if (col === 'mensajes') return estado.chat.canales.find((c) => c.id === d.canal)?.miembros || null;
  if (col === 'documentos' && d.soloDireccion) return [...new Set([...estado.personas.filter((p) => p.permiso === 'admin' || p.permiso === 'dueno').map((p) => p.id), nube.yo])];
  if (col === 'canales') return d.id === 'general' ? null : d.miembros;
  if (COL_CPG.has(col)) return accesoCpg(col === 'cpg_planes' ? d : (estado.cpg_planes || []).find((p) => p.id === d.plan));
  return null;
}
function documentos() {
  const l = [];
  COLECCIONES.forEach((col) => (estado[col] || []).forEach((d) => l.push([col, d])));
  (estado.chat?.canales || []).forEach((d) => l.push(['canales', d]));
  (estado.chat?.mensajes || []).forEach((d) => l.push(['mensajes', d]));
  return l;
}
function ajustesPropios() {
  const y = nube.yo;
  return { layout: estado.layouts[y] || null, personal: estado.personal[y] || null, prefs: estado.prefs[y] || null, leidos: estado.chat?.leidos?.[y] || null };
}
function tomarFoto() {
  foto = new Map(documentos().map(([col, d]) => [col + ':' + d.id, JSON.stringify(d)]));
  fotoAjustes = JSON.stringify(ajustesPropios());
}

// 16 dic · arranque rápido: lo confirmado por la nube se guarda en este navegador (IndexedDB) y al recargar se
// muestra al instante; luego se baja solo lo que cambió desde la última vez (columna «actualizado»). Una vez al día
// se baja todo para limpiar lo que ya no te toca ver. Se guarda la «foto» (lo que la nube confirmó), nunca ediciones sin subir.
const CACHE_DB = 'portal-datos';
const COMPLETA_CADA = 12 * 3600 * 1000;
let enLote = false; let selloDatos = null; let ultimaCompleta = 0; let docsFM = []; let perfilesNube = []; let ajustesNube = {};
const idbDatos = (modo, fn) => new Promise((ok, mal) => {
  const r = indexedDB.open(CACHE_DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('cache');
  r.onerror = () => mal(r.error);
  r.onsuccess = () => { const db = r.result; const t = db.transaction('cache', modo); const q = fn(t.objectStore('cache')); t.oncomplete = () => { db.close(); ok(q?.result); }; t.onerror = () => { db.close(); mal(t.error); }; };
});
let guardadoCache = null;
function guardarCacheLuego() {
  clearTimeout(guardadoCache);
  guardadoCache = setTimeout(() => {
    if (!nube.activa || !nube.yo || soloLectura) return;
    const docs = [...foto].map(([k, s]) => { const [coleccion, ...r] = k.split(':'); return [coleccion, r.join(':'), s]; });
    idbDatos('readwrite', (st) => st.put({ v: 1, yo: nube.yo, sello: selloDatos, completa: ultimaCompleta, docs, fm: docsFM, perfiles: perfilesNube, ajustes: ajustesNube }, nube.yo)).catch(() => {});
  }, 1500);
}
export function borrarCacheDatos() { return idbDatos('readwrite', (st) => st.clear()).catch(() => {}); }
const maxSello = (rows, previo) => rows.reduce((m, r) => (r.actualizado && (!m || r.actualizado > m) ? r.actualizado : m), previo || null);
const COL_FM = { fm_trimestres: 'trimestres', fm_prioridades: 'prioridades', fm_reportes: 'reportes', fm_ajustes: 'ajustes' };
const focusmapDe = (rows) => {
  const conId = (col) => rows.filter((d) => d.coleccion === col).map((d) => ({ ...d.datos, id: d.id }));
  return { trimestres: conId('fm_trimestres'), prioridades: conId('fm_prioridades'), reportes: conId('fm_reportes'), ajustes: conId('fm_ajustes')[0] || null };
};
function montar(perfil, perfiles, docs, ajustes) {
  const por = (col) => docs.filter((d) => d.coleccion === col).map((d) => d.datos);
  const y = perfil.id;
  perfilesNube = perfiles; ajustesNube = ajustes || {};
  docsFM = docs.filter((d) => COL_FM[d.coleccion]).map(({ coleccion, id, datos }) => ({ coleccion, id, datos }));
  const e = {
    version: 5, creado: hoyISO(), papeleraDias: 30, nube: true,
    // El médico (cuenta más limitada) no sale en las listas del equipo; solo se ve a sí mismo como persona.
    medicos: perfiles.filter((p) => p.permiso === 'medico').map(({ id, nombre, corto, puesto, color, foto }) => ({ id, nombre, corto, puesto, color, foto: foto || null, permiso: 'medico' })),
    personas: perfiles.filter((p) => p.permiso !== 'pendiente' && (p.permiso !== 'medico' || p.id === y) && !/^puente-studio@/.test(p.email || '')) /* el puente de Claude no es parte del equipo */.map(({ id, nombre, corto, puesto, permiso, color, email, foto, comparte_notion_de, poderes, suspendido, creado, bienvenida }) => ({ id, nombre, corto, puesto, permiso, color, email, foto: foto || null, espejoDe: comparte_notion_de || null, poderes: poderes || [], suspendido: !!suspendido, creado: creado || null, bienvenida: bienvenida || null })),
    pendientes: perfiles.filter((p) => p.permiso === 'pendiente'),
    clientes: por('clientes'), proyectos: por('proyectos'), actividades: por('actividades'), minutas: por('minutas').sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')),
    avisos: por('avisos').sort((a, b) => b.cuando.localeCompare(a.cuando)), eventos: por('eventos').sort((a, b) => b.cuando.localeCompare(a.cuando)),
    correos: [], areas: por('areas'), documentos: por('documentos'), hitos: por('hitos'), riesgos: por('riesgos'), reportes: por('reportes'), objetivos: por('objetivos'), equipo: por('equipo'),
    // Portal Studio (14 dic): marcas con su branding y perfiles, y la Biblioteca de recursos (los archivos van en Storage).
    studio_marcas: por('studio_marcas'), studio_recursos: por('studio_recursos').sort((a, b) => (b.creado || '').localeCompare(a.creado || '')),
    studio_piezas: por('studio_piezas'), studio_encargos: por('studio_encargos'), studio_estudios: por('studio_estudios'),
    cpg_planes: por('cpg_planes'), cpg_anuncios: por('cpg_anuncios'), cpg_semanas: por('cpg_semanas'),
    // Focus Map: solo lectura, para los reportes (se edita en su propia app).
    // (sus documentos guardan el id fuera de «datos», igual que la app original)
    focusmap: focusmapDe(docsFM),
    chat: { canales: por('canales'), mensajes: por('mensajes').sort((a, b) => a.cuando.localeCompare(b.cuando)), leidos: ajustes.leidos ? { [y]: ajustes.leidos } : {} },
    layouts: ajustes.layout ? { [y]: ajustes.layout } : {},
    personal: ajustes.personal ? { [y]: ajustes.personal } : {},
    prefs: ajustes.prefs ? { [y]: ajustes.prefs } : {},
  };
  estado = purgar(reparar(e));
  nube.sinCPG = false;
  nube.activa = true; nube.yo = y; nube.estado = 'listo'; nube.ultimoError = '';
  tomarFoto();
  recuperarCpgLocal();
  detenerEscucha();
  dejarDeEscuchar = escucharCambios(aplicarRemoto);
  removeEventListener('online', subirAhora); addEventListener('online', subirAhora);
}
export async function conectarNube(perfil) {
  const y = perfil.id;
  let cache = null;
  try { cache = await idbDatos('readonly', (st) => st.get(y)); } catch (_) { cache = null; }
  if (cache?.v === 1 && cache.yo === y && cache.sello && cache.docs?.length) {
    // Al instante con lo guardado; la nube se pone al día en segundo plano.
    const docs = cache.docs.map(([coleccion, id, s]) => ({ coleccion, id, datos: JSON.parse(s) })).concat(cache.fm || []);
    montar(perfil, cache.perfiles || [perfil], docs, cache.ajustes || {});
    selloDatos = cache.sello; ultimaCompleta = cache.completa || 0;
    nube.estado = 'sincronizando';
    oyentes.forEach((f) => f(estado)); avisarNube();
    ponerseAlDia(Date.now() - ultimaCompleta > COMPLETA_CADA);
    return estado;
  }
  const { perfiles, docs, ajustes } = await cargarTodo();
  montar(perfil, perfiles, docs, ajustes);
  selloDatos = maxSello(docs); ultimaCompleta = Date.now();
  oyentes.forEach((f) => f(estado)); avisarNube();
  guardarCacheLuego();
  return estado;
}
// Baja lo que cambió (o todo, si toca la revisión completa) y lo aplica como si llegara en tiempo real:
// si tienes una edición sin subir de un documento, gana la tuya.
let alDia = null;
export function ponerseAlDia(completa = false) {
  if (alDia || !nube.activa) return alDia;
  const desde = !completa && selloDatos ? new Date(new Date(selloDatos).getTime() - 120000).toISOString() : null;
  alDia = cargarTodo(desde).then(({ perfiles, docs, ajustes }) => {
    if (!nube.activa) return;
    perfilesNube = perfiles; refrescarPersonas(perfiles);
    enLote = true;
    try {
    if (!desde) {
      // Revisión completa: lo que ya no llega (borrado o ya no visible para ti) se quita, salvo lo nuevo tuyo sin subir.
      const llegan = new Set(docs.map((d) => d.coleccion + ':' + d.id));
      for (const k of [...foto.keys()]) if (!llegan.has(k)) { const [coleccion, ...r] = k.split(':'); aplicarRemoto({ coleccion, id: r.join(':'), borrado: true }); }
      ultimaCompleta = Date.now();
    }
    for (const d of docs) aplicarRemoto(d);
    } finally { enLote = false; }
    // Ajustes (widgets, preferencias): solo si no los cambiaste en este rato.
    if (JSON.stringify(ajustesPropios()) === fotoAjustes) {
      const y = nube.yo; ajustesNube = ajustes || {};
      if (ajustes.layout) estado.layouts = { ...estado.layouts, [y]: ajustes.layout };
      if (ajustes.personal) estado.personal = { ...estado.personal, [y]: ajustes.personal };
      if (ajustes.prefs) estado.prefs = { ...estado.prefs, [y]: ajustes.prefs };
      if (ajustes.leidos) estado.chat = { ...estado.chat, leidos: { ...estado.chat.leidos, [y]: ajustes.leidos } };
      fotoAjustes = JSON.stringify(ajustesPropios());
    }
    selloDatos = maxSello(docs, selloDatos);
    if (nube.estado === 'sincronizando') nube.estado = 'listo';
    oyentes.forEach((f) => f(estado)); avisarNube();
    guardarCacheLuego();
  }).catch((err) => {
    if (nube.estado === 'sincronizando') { nube.estado = 'listo'; nube.ultimoError = 'No se pudo actualizar: ' + String(err?.message || err); avisarNube(); }
  }).finally(() => { alDia = null; });
  return alDia;
}
function detenerEscucha() { if (dejarDeEscuchar) { dejarDeEscuchar(); dejarDeEscuchar = null; } }
function detenerNube() {
  detenerEscucha(); clearTimeout(temporizador); removeEventListener('online', subirAhora);
  nube.activa = false; nube.yo = null; foto = new Map();
}
export function refrescarPersonas(perfiles) {
  estado.medicos = perfiles.filter((p) => p.permiso === 'medico').map(({ id, nombre, corto, puesto, color, foto }) => ({ id, nombre, corto, puesto, color, foto: foto || null, permiso: 'medico' }));
  estado.personas = perfiles.filter((p) => p.permiso !== 'pendiente' && (p.permiso !== 'medico' || p.id === nube.yo)).map(({ id, nombre, corto, puesto, permiso, color, email, foto, comparte_notion_de, poderes, suspendido, creado, bienvenida }) => ({ id, nombre, corto, puesto, permiso, color, email, foto: foto || null, espejoDe: comparte_notion_de || null, poderes: poderes || [], suspendido: !!suspendido, creado: creado || null, bienvenida: bienvenida || null }));
  estado.pendientes = perfiles.filter((p) => p.permiso === 'pendiente');
  oyentes.forEach((f) => f(estado));
}

function programarSubida() {
  clearTimeout(temporizador);
  temporizador = setTimeout(subirAhora, 350);
}
async function subirAhora() {
  if (!nube.activa) return;
  const filas = [];
  const vistos = new Set();
  for (const [col, d] of documentos()) {
    const k = col + ':' + d.id; vistos.add(k);
    // 'equipo' lo llena Notion (Team y la capa privada, con su visible_para). Desde el Portal solo se suben
    // los documentos de administración; así nunca se reescribe la visibilidad de algo privado.
    if (col === 'equipo' && !equipoEditable(d.id)) continue;
    const s = JSON.stringify(d);
    if (foto.get(k) !== s) filas.push({ coleccion: col, id: d.id, datos: d, visible_para: visibleParaDoc(col, d), borrado: false, _k: k, _s: s });
  }
  for (const [k, s] of foto) {
    const [col, ...r] = k.split(':');
    if (!vistos.has(k) && !SIN_BORRADO.has(col) && !(col === 'equipo' && !equipoEditable(r.join(':')))) { const d = JSON.parse(s); filas.push({ coleccion: col, id: r.join(':'), datos: d, visible_para: visibleParaDoc(col, d), borrado: true, _k: k, _s: null }); }
  }
  // Cuenta de médico: solo sube lo que la base le permite (sus tareas, avisos y eventos); lo demás se ignora
  // para que un cambio automático no bloquee el guardado de lo suyo.
  if (estado.personas.find((p) => p.id === nube.yo)?.permiso === 'medico') {
    const ok = (f) => !f.borrado && (f.coleccion === 'avisos' || f.coleccion === 'eventos' || (f.coleccion === 'actividades' && (f.datos.medicos || []).includes(nube.yo)));
    filas.splice(0, filas.length, ...filas.filter(ok));
  }
  // CPG va aparte: si la base todavía no acepta sus colecciones, se queda en este navegador y no frena lo demás.
  const deCpg = filas.filter((f) => COL_CPG.has(f.coleccion));
  if (deCpg.length) {
    filas.splice(0, filas.length, ...filas.filter((f) => !COL_CPG.has(f.coleccion)));
    guardarCpgLocal();
    if (!nube.sinCPG) {
      try {
        await subirDocs(deCpg.map(({ _k, _s, ...f }) => f));
        deCpg.forEach((f) => (f._s === null ? foto.delete(f._k) : foto.set(f._k, f._s)));
        quitarCpgLocal(); guardarCacheLuego();
      } catch (err) {
        if (/coleccion_check/.test(String(err?.message || err))) nube.sinCPG = true;
        else { nube.estado = 'error'; nube.ultimoError = String(err?.message || err); clearTimeout(temporizador); reintento = Math.min(reintento + 1, 6); temporizador = setTimeout(subirAhora, 2000 * 2 ** reintento); avisarNube(); if (!filas.length) return; }
      }
    }
  }
  const aj = JSON.stringify(ajustesPropios());
  nube.pendientes = filas.length + (aj !== fotoAjustes ? 1 : 0);
  if (!nube.pendientes) { nube.estado = 'listo'; avisarNube(); return; }
  nube.estado = 'guardando'; avisarNube();
  try {
    if (filas.length) {
      try { await subirDocs(filas.map(({ _k, _s, ...f }) => f)); }
      catch (err) {
        // Si la base aún no acepta organigrama y documentos, se guarda todo lo demás y eso queda en este navegador.
        if (!/coleccion_check/.test(String(err?.message || err))) throw err;
        nube.sinRH = true;
        const otras = filas.filter((f) => !COLECCIONES_RH.has(f.coleccion));
        if (otras.length) await subirDocs(otras.map(({ _k, _s, ...f }) => f));
        filas.splice(0, filas.length, ...otras);
      }
    }
    if (aj !== fotoAjustes) await subirAjustes(nube.yo, JSON.parse(aj));
    filas.forEach((f) => (f._s === null ? foto.delete(f._k) : foto.set(f._k, f._s)));
    fotoAjustes = aj;
    reintento = 0; nube.estado = 'listo'; nube.pendientes = 0; nube.ultimoError = ''; errorGuardado = false;
    guardarCacheLuego();
  } catch (err) {
    // Sin internet o error del servidor: se reintenta solo, sin perder nada de lo que está en pantalla.
    reintento = Math.min(reintento + 1, 6);
    nube.estado = 'error'; nube.ultimoError = String(err?.message || err); errorGuardado = true;
    clearTimeout(temporizador);
    temporizador = setTimeout(subirAhora, 2000 * 2 ** reintento);
  }
  avisarNube();
  oyentes.forEach((f) => f(estado));
}
// ---------- CPG: copia en este navegador de lo que aún no está en la nube ----------
const claveCpg = () => 'portal-cpg-local-' + nube.yo;
function guardarCpgLocal() {
  try { localStorage.setItem(claveCpg(), JSON.stringify([...COL_CPG].flatMap((col) => (estado[col] || []).filter((d) => foto.get(col + ':' + d.id) !== JSON.stringify(d)).map((d) => [col, d])))); }
  catch (_) { errorGuardado = true; }
}
function quitarCpgLocal() {
  // Si se editó algo mientras subía, eso sigue pendiente: se vuelve a guardar en vez de borrarlo.
  const falta = [...COL_CPG].some((col) => (estado[col] || []).some((d) => foto.get(col + ':' + d.id) !== JSON.stringify(d)));
  if (falta) return guardarCpgLocal();
  try { localStorage.removeItem(claveCpg()); } catch (_) { /* nada */ }
}
function recuperarCpgLocal() {
  let l = []; try { l = JSON.parse(localStorage.getItem(claveCpg()) || '[]'); } catch (_) { l = []; }
  for (const [col, d] of l) {
    if (!COL_CPG.has(col) || !d?.id) continue;
    const enNube = estado[col].find((x) => x.id === d.id);
    if (enNube && (enNube.actualizado || '') >= (d.actualizado || '')) continue;
    estado[col] = [...estado[col].filter((x) => x.id !== d.id), d];
  }
  if (l.length && !soloLectura) programarSubida();
}
export const reintentarSubida = () => { reintento = 0; subirAhora(); };

// Un cambio de otra persona: se aplica si no tengo una edición propia sin subir del mismo documento.
function aplicarRemoto(fila) {
  if (!fila || !nube.activa) return;
  const { coleccion: col, id, datos, borrado } = fila;
  const k = col + ':' + id;
  if (fila.actualizado) selloDatos = maxSello([fila], selloDatos);
  if (!borrado && datos && foto.get(k) === JSON.stringify(datos)) return; // ya lo tengo igual
  const actual = documentos().find(([c, d]) => c === col && d.id === id)?.[1];
  if (actual && JSON.stringify(actual) !== foto.get(k)) return; // tengo cambios propios pendientes: ganan los míos al subir
  if (COL_FM[col]) { // Focus Map: solo lectura
    docsFM = docsFM.filter((d) => !(d.coleccion === col && d.id === id));
    if (!borrado) docsFM.push({ coleccion: col, id, datos });
    estado.focusmap = focusmapDe(docsFM); guardarCacheLuego(); if (!enLote) oyentes.forEach((f) => f(estado)); return;
  }
  const lista = col === 'canales' ? estado.chat.canales : col === 'mensajes' ? estado.chat.mensajes : estado[col];
  if (!lista) return;
  const i = lista.findIndex((d) => d.id === id);
  let nueva = [...lista];
  if (borrado) { if (i >= 0) nueva.splice(i, 1); foto.delete(k); }
  else { if (i >= 0) nueva[i] = datos; else nueva = col === 'avisos' || col === 'eventos' || col === 'minutas' ? [datos, ...nueva] : [...nueva, datos]; foto.set(k, JSON.stringify(datos)); }
  if (col === 'canales') estado.chat = { ...estado.chat, canales: nueva };
  else if (col === 'mensajes') estado.chat = { ...estado.chat, mensajes: nueva };
  else estado[col] = nueva;
  guardarCacheLuego();
  if (!enLote) oyentes.forEach((f) => f(estado));
}

// ---------- Correo real (Gmail): se muestra, no se guarda en la nube ----------
export function ponerCorreos(lista) {
  const conMinuta = new Set(estado.minutas.map((m) => m.correo));
  estado.correos = lista.map((c) => ({ ...c, minuta: conMinuta.has(c.id) ? estado.minutas.find((m) => m.correo === c.id).id : c.minuta || null }));
  oyentes.forEach((f) => f(estado));
}
// Una transcripción real se vuelve minuta (una sola vez por correo) y la ve todo el equipo.
export function minutaDeCorreo(correo, { resumen, acuerdos, organizador, asistentes, encontrado }, uId) {
  const ya = estado.minutas.find((m) => m.correo === correo.id);
  if (ya) return ya;
  // La misma junta llega en varios correos (a cada asistente, y en español e inglés: «Daily Standup Meeting» y
  // «Daily Standup Meeting Nov 25, 2026»). Si ya hay una minuta con el mismo título, del mismo día y con los mismos
  // acuerdos, se usa esa y solo se suman los asistentes.
  const huella = huellaMinuta(correo.asunto, correo.cuando);
  const igual = estado.minutas.find((m) => !m.fuente && m.correo && huellaMinuta(m.titulo, m.fecha) === huella);
  if (igual) {
    const todos = [...new Set([...(igual.asistentes || []), organizador, ...(asistentes || []), uId].filter(Boolean))];
    if (todos.length !== (igual.asistentes || []).length) { igual.asistentes = todos; estado.minutas = [...estado.minutas]; }
    estado.correos = estado.correos.map((c) => (c.id === correo.id ? { ...c, minuta: igual.id } : c));
    guardar();
    return igual;
  }
  const H = hoyISO();
  const m = {
    id: 'mi-' + correo.gmail, cliente: correo.cliente, titulo: limpiarTitulo(correo.asunto),
    fecha: correo.cuando, correo: correo.id, asistentes: [...new Set([organizador, ...(asistentes || []), uId].filter(Boolean))], organizador: organizador || uId, asistentesCalendario: encontrado ? 'si' : 'no', resumen, origen: correo.url,
    acuerdos: acuerdos.map((k) => ({ id: uid('k'), texto: k.texto, detalle: k.detalle || '', responsable: k.responsable, fecha: sumarDiasHabiles(H, 2), tarea: null })),
  };
  estado.minutas = [m, ...estado.minutas];
  estado.correos = estado.correos.map((c) => (c.id === correo.id ? { ...c, minuta: m.id } : c));
  evento(uId, `agregó la minuta «${m.titulo}»`, { cliente: m.cliente });
  // Solo a quienes asistieron (privacidad por asistentes).
  m.asistentes.filter((id) => id !== uId).forEach((id) => avisar(id, `Nueva minuta: ${m.titulo}.`, null, 'minuta'));
  guardar();
  return m;
}

// «Notas: “Daily Standup Meeting”, 25 nov 2026» → «Daily Standup Meeting»
function limpiarTitulo(asunto) {
  return asunto.replace(/^(notas|transcripci[oó]n|notes|meeting notes)\s*[:·-]\s*/i, '').replace(/[“”"«»]/g, '')
    .replace(/,\s*\d{1,2}\s+\w{3,10}\.?\s+\d{4}\s*$/, '') // «…, 25 nov 2026»
    .replace(/\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},\s*\d{4}\s*$/i, '') // «… Nov 25, 2026»
    .replace(/\s*·\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\s*$/i, '') // «… · Dec 1»
    .trim().slice(0, 90) || asunto;
}
// Misma junta = mismo título limpio y mismo día (hora de México). Antes también pedía los mismos acuerdos, pero la IA
// resume distinto las notas de cada asistente y la junta quedaba dos veces (8 dic).
const tituloJunta = (titulo) => limpiarTitulo(titulo || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const diaMx = (fecha) => (fecha ? new Date(fecha).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' }) : '');
function huellaMinuta(titulo, fecha) { return tituloJunta(titulo) + '|' + diaMx(fecha); }
export function quitarMinuta(id) { estado.minutas = estado.minutas.filter((m) => m.id !== id); guardar(); }

// ---------- Entrega a tiempo y semáforo (satisfacción calculada) ----------
// Cuenta las tareas con fecha en los últimos 30 días (sin contar hoy). A tiempo = se cerró en su fecha o antes.
// Si la fecha se movió por el cliente o por algo externo, vale la fecha nueva; si se movió por algo interno, la original.
// Peso por relevancia: Alta 3, Media 2, Baja 1. Semáforo: 95 % o más va bien, 85–94 % atención, menos de 85 % en riesgo.
export const PESO_PRIORIDAD = { alta: 3, media: 2, baja: 1 };
const MOTIVOS_SIN_CULPA = ['Lo pidió el cliente', 'Dependencia externa'];
export const VENTANA_DIAS = 30;
export function fechaCompromiso(a) {
  const movidaPorDentro = (a.historial || []).some((h) => /^movió la fecha/.test(h.que || '') && !MOTIVOS_SIN_CULPA.includes(h.motivo));
  return movidaPorDentro && a.fechaOriginal ? a.fechaOriginal : a.fecha;
}
export function evaluarEntrega(a, hoy = hoyISO()) {
  const limite = fechaCompromiso(a);
  // La fecha real de entrega (Notion «Fecha Entrega REAL») manda; si no hay, cuenta cuándo se cerró.
  const cerrada = a.estatus === 'hecho' ? (a.entregaReal || (a.cerrada || '').slice(0, 10) || null) : null;
  if (a.sinFecha) return null; // sin fecha compromiso en Notion: no se puede medir
  if (a.descartada) return null; // descartada con motivo: se cerró sin entregarse, no cuenta para la entrega a tiempo
  if (!cerrada && limite >= hoy) return null; // aún no vence: no cuenta
  if (a.estatus === 'hecho' && a.cerradaAprox && !a.entregaReal) return null; // llegó terminada de Notion sin fecha real: «Sin fecha real», no cuenta
  return { aTiempo: !!cerrada && cerrada <= limite, limite, cerrada, peso: PESO_PRIORIDAD[a.prioridad] || 2, diasTarde: cerrada ? Math.max(0, diasEntreISO(limite, cerrada)) : diasEntreISO(limite, hoy) };
}
function diasEntreISO(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / DIA_MS); }
export function cumplimiento(filtro = () => true, hoy = hoyISO(), dias = reglas().ventanaDias) {
  const desde = sumarDias(hoy, -dias);
  const evaluadas = [];
  for (const a of estado.actividades) {
    if (a.archivada || a.cliente === 'personal' || !filtro(a)) continue;
    const ev = enEsperaOC(a) && a.estatus !== 'hecho' ? null : evaluarEntrega(a, hoy);
    if (!ev || ev.limite < desde) continue;
    evaluadas.push({ a, ...ev });
  }
  const total = evaluadas.reduce((s, x) => s + x.peso, 0);
  const bien = evaluadas.filter((x) => x.aTiempo).reduce((s, x) => s + x.peso, 0);
  const pct = total ? Math.round((bien / total) * 100) : null;
  return { pct, salud: saludPorPct(pct), evaluadas, tarde: evaluadas.filter((x) => !x.aTiempo).sort((x, y) => y.peso - x.peso || y.diasTarde - x.diasTarde), nATiempo: evaluadas.filter((x) => x.aTiempo).length };
}
export function saludPorPct(pct) { const r = reglas(); return pct === null ? null : pct >= r.metaATiempo ? 'bien' : pct >= r.umbralAtencion ? 'atencion' : 'riesgo'; }
export const cumplimientoCliente = (cid, hoy) => cumplimiento((a) => a.cliente === cid, hoy);

// ---------- Organigrama y documentos (Recursos Humanos) ----------
const AREAS_BASE = [
  { id: 'direccion', nombre: 'Dirección', orden: 0, raiz: true, busca: /direcci|director|ceo|socio/i },
  { id: 'marketing', nombre: 'Growth y Marketing', orden: 1, busca: /growth|marketing|performance|ads|medios/i },
  { id: 'diseno', nombre: 'Diseño y Creativo', orden: 2, busca: /dise|creativ|arte|video/i },
  { id: 'cuentas', nombre: 'Cuentas y Proyectos', orden: 3, busca: /cuenta|proyect|ejecutiv/i },
  { id: 'admin', nombre: 'Administración', orden: 4, busca: /admin|finanz|factur|contab/i },
];
// Si nadie ha armado el organigrama, se propone uno con el puesto de cada quien.
export function areasVigentes() {
  if (estado.areas?.length) return [...estado.areas].sort((a, b) => a.orden - b.orden);
  return AREAS_BASE.map(({ busca, ...a }) => ({ ...a, personas: estado.personas.filter((p) => busca.test(p.puesto || '')).map((p) => p.id), propuesta: true }));
}
export function guardarAreas(lista, uId) {
  estado.areas = lista.map(({ propuesta, ...a }, i) => ({ ...a, orden: i }));
  evento(uId, 'actualizó el organigrama');
  guardar();
}
export function guardarDocumento(d, uId) {
  const nuevo = !d.id;
  const doc = { ...d, id: d.id || uid('d'), actualizado: ahora(), subidoPor: d.subidoPor || uId };
  estado.documentos = nuevo ? [...(estado.documentos || []), doc] : estado.documentos.map((x) => (x.id === doc.id ? doc : x));
  if (nuevo) evento(uId, `agregó el documento «${doc.titulo}»`);
  guardar();
  return doc;
}
export function quitarDocumento(id, uId) {
  const d = estado.documentos.find((x) => x.id === id); if (!d) return;
  estado.documentos = estado.documentos.filter((x) => x.id !== id);
  evento(uId, `quitó el documento «${d.titulo}»`);
  guardar();
}

// ---------- Perfil propio (foto, color, nombre corto, puesto) ----------
export async function cambiarMiPerfil(uId, cambios) {
  const antes = persona(uId); if (!antes) return;
  estado.personas = estado.personas.map((p) => (p.id === uId ? { ...p, ...cambios } : p));
  oyentes.forEach((f) => f(estado));
  if (!nube.activa) { guardar(); return; }
  try { await actualizarMiPerfil(uId, cambios); }
  catch (err) {
    estado.personas = estado.personas.map((p) => (p.id === uId ? antes : p));
    oyentes.forEach((f) => f(estado));
    throw new Error(/foto/.test(String(err?.message)) ? 'Falta activar las fotos en la base (un paso de una vez).' : 'No se pudo guardar tu perfil.');
  }
}

// El Focus Map vive en focusmap/index.html (la app original) y lee sus propias colecciones directo de la base.
// Aquí solo se lee (para los reportes); al cargar desde la nube llega en estado.focusmap.
export function datosFocusMap() { return estado.focusmap || { trimestres: [], prioridades: [], reportes: [], ajustes: null }; }

// ---------- Reportes por área (los arma el Portal con los datos; cada quien edita textos y gráficas) ----------
export function reportesGuardados() { return [...(estado.reportes || [])].sort((a, b) => (b.editado || '').localeCompare(a.editado || '')); }
export function crearReporte(d, uId) {
  const r = { ...d, id: uid('r'), autor: uId, creado: ahora(), editado: ahora() };
  estado.reportes = [...(estado.reportes || []), r];
  evento(uId, `creó el reporte «${r.titulo}»`);
  guardar();
  return r;
}
export function actualizarReporte(id, cambios, uId) {
  estado.reportes = (estado.reportes || []).map((r) => (r.id === id ? { ...r, ...cambios, editado: ahora(), editadoPor: uId } : r));
  guardar();
}
export function quitarReporte(id, uId) {
  const r = (estado.reportes || []).find((x) => x.id === id); if (!r) return;
  estado.reportes = estado.reportes.filter((x) => x.id !== id);
  evento(uId, `quitó el reporte «${r.titulo}»`);
  guardar();
}

// ---------- Proyectos: salud con la regla de Notion y reasignación ----------
// Rojo: 6+ tareas vencidas o más de 35 días sin actualización ejecutiva (sin fecha = sin señal).
// Amarillo: 3 a 5 vencidas, más de 21 días sin señal, sin responsable, con decisión requerida o sin tareas vivas.
// Sin evaluar: por iniciar o terminado. Programa: agrupa a otros proyectos (la salud es de sus unidades).
export function saludProyecto(p, hoy = hoyISO()) {
  const tareas = vigentes().filter((a) => a.proyecto === p.id);
  const vivas = tareas.filter((a) => a.estatus !== 'hecho');
  const vencidas = vivas.filter((a) => !a.sinFecha && a.fecha < hoy);
  // Los proyectos que no vienen de Notion usan su última actividad como señal.
  let senal = p.fechaActualizacion || null;
  if (!p.deNotion) {
    const movs = tareas.flatMap((a) => [(a.creada || '').slice(0, 10), ...(a.historial || []).map((h) => (h.cuando || '').slice(0, 10))]).filter(Boolean);
    senal = [senal, ...movs].filter(Boolean).sort().pop() || null;
  }
  const dias = senal ? Math.round((new Date(hoy + 'T12:00:00') - new Date(senal + 'T12:00:00')) / DIA_MS) : null;
  const base = { vivas: vivas.length, vencidas: vencidas.length, dias, razones: [] };
  if (p.unidades > 0 || estado.proyectos.some((x) => x.programa === p.id)) return { ...base, salud: 'programa', razones: ['Agrupa a sus unidades; cada una tiene su salud'] };
  const fase = p.fase || 'en_curso';
  if (fase === 'terminado' || fase === 'por_iniciar' || fase === 'en_evaluacion') return { ...base, salud: 'sin_evaluar', razones: [fase === 'terminado' ? 'Proyecto terminado' : fase === 'en_evaluacion' ? 'En evaluación' : 'Aún no arranca'] };
  const rojo = [], amarillo = [];
  const R = reglas();
  if (vencidas.length >= R.rojoVencidas) rojo.push(`${vencidas.length} tareas vencidas`);
  if (dias === null) rojo.push('Sin actualización ejecutiva');
  else if (dias > R.diasRojo) rojo.push(`${dias} días sin actualización`);
  if (vencidas.length >= R.amarilloVencidas && vencidas.length < R.rojoVencidas) amarillo.push(`${vencidas.length} tareas vencidas`);
  if (dias !== null && dias > R.diasAmarillo && dias <= R.diasRojo) amarillo.push(`${dias} días sin actualización`);
  if (!p.responsable) amarillo.push('Sin responsable');
  if (p.decision) amarillo.push('Hay una decisión requerida');
  if (!vivas.length) amarillo.push('Sin tareas vivas');
  if (rojo.length) return { ...base, salud: 'en_riesgo', razones: [...rojo, ...amarillo] };
  if (amarillo.length) return { ...base, salud: 'atencion', razones: amarillo };
  return { ...base, salud: 'en_control', razones: ['Todo al día'] };
}
// Cuando alguien deja el equipo o cambia de cuenta: sus tareas abiertas pasan a otra persona (se quedan en su proyecto).
export function reasignarTareas(de, a, uId) {
  const abiertas = estado.actividades.filter((x) => !x.archivada && x.estatus !== 'hecho' && x.responsable === de);
  abiertas.forEach((x) => actualizar(x.id, { responsable: a, colaboradores: (x.colaboradores || []).filter((c) => c !== a) }, uId));
  evento(uId, `reasignó ${abiertas.length} tareas de ${persona(de)?.corto} a ${persona(a)?.corto}`);
  guardar();
  return abiertas.length;
}

// «Se va del equipo» (3 dic): todo el trabajo abierto de una persona, para repartirlo de una vez.
// Las terminadas y archivadas no se tocan (quedan a su nombre como historial).
export function trabajoDe(pid) {
  const abiertas = vigentes().filter((a) => a.estatus !== 'hecho');
  return {
    responsable: abiertas.filter((a) => a.responsable === pid),
    colabora: abiertas.filter((a) => a.responsable !== pid && (a.colaboradores || []).includes(pid)),
    proyectos: estado.proyectos.filter((p) => p.responsable === pid && p.fase !== 'terminado' && !p.archivado),
    clientes: estado.clientes.filter((c) => c.responsable === pid && !c.archivado),
  };
}
// destinos: { idTarea: idPersona }. quitarColabora: lo saca de las tareas donde solo colabora.
// Un solo aviso por persona que recibe trabajo (no uno por tarea).
export function salidaEquipo(de, destinos, quitarColabora, uId, motivo) {
  const quien = persona(de)?.corto || de;
  const porDestino = {};
  let movidas = 0, quitadas = 0;
  for (const [id, a_] of Object.entries(destinos)) {
    const a = act(id); if (!a || !a_ || a.responsable !== de) continue;
    a.responsable = a_;
    a.colaboradores = (a.colaboradores || []).filter((c) => c !== a_ && c !== de);
    log(a, uId, `reasignó a ${persona(a_)?.corto} (${quien} dejó el equipo)`, motivo);
    porDestino[a_] = (porDestino[a_] || 0) + 1; movidas++;
  }
  if (quitarColabora) {
    for (const a of estado.actividades) {
      if (a.archivada || a.estatus === 'hecho' || a.responsable === de || !(a.colaboradores || []).includes(de)) continue;
      a.colaboradores = a.colaboradores.filter((c) => c !== de);
      log(a, uId, `quitó a ${quien} de colaboradores (dejó el equipo)`, motivo);
      quitadas++;
    }
  }
  for (const [para, n] of Object.entries(porDestino)) {
    if (para !== uId) avisar(para, `Recibiste ${n} ${n === 1 ? 'tarea' : 'tareas'} de ${quien}, que dejó el equipo. Ya están en tu lista.`, null, 'asignacion');
  }
  evento(uId, `repartió el trabajo de ${quien}: ${movidas} tareas reasignadas, salió de ${quitadas} como colaborador`);
  estado.actividades = [...estado.actividades];
  guardar();
  return { movidas, quitadas };
}

// ---------- Objetivos 2027 (banner de Inicio) ----------
// Un documento «vigente» y una copia por cada publicación (historial: fecha, usuario y valores).
// Solo el Administrador publica (la base lo hace cumplir con la política del SQL 23).
export function objetivosVigentes() { return (estado.objetivos || []).find((o) => o.id === 'vigente') || null; }
export function historialObjetivos() { return (estado.objetivos || []).filter((o) => o.id !== 'vigente').sort((a, b) => (b.publicado || '').localeCompare(a.publicado || '')); }
export function publicarObjetivos(valores, uId) {
  if (!esAdmin(uId)) return { ok: false, motivo: 'Solo el Administrador publica los objetivos.' };
  const cuando = ahora();
  const doc = { ...valores, id: 'vigente', publicado: cuando, publicadoPor: uId };
  const copia = { ...doc, id: 'pub-' + cuando.replace(/[^0-9]/g, '').slice(0, 14) };
  estado.objetivos = [...(estado.objetivos || []).filter((o) => o.id !== 'vigente'), doc, copia];
  evento(uId, 'publicó los Objetivos 2027');
  guardar();
  return { ok: true };
}

// ---------- Rediseño (spec 28 nov): etapa y semáforo de cada cliente ----------
// Etapa: manda el campo «Etapa» de Notion; mientras Dirección no lo llene, se usa la etapa que ya tenía el Portal.
export function etapaCliente(c) {
  if (!c) return null;
  if (c.etapa === 'interna' || c.id === 'interno') return 'interna';
  if (c.archivado) return 'archivado'; // archivado solo en el Portal (2 dic)
  if (c.etapaNotion) return c.etapaNotion;
  if (c.estadoPortal === 'terminado') return 'terminado'; // «Terminado» puesto desde el Portal mientras la sincronización no lo traiga
  return c.etapa === 'propuesta' || c.etapa === 'prospecto' ? 'potencial' : c.etapa || 'activo';
}
// Semáforo: el peor estado de sus proyectos activos. Riesgo manda sobre Espera; Espera solo si nada está en Riesgo.
export const SEMAFORO = { riesgo: { simbolo: '■', nombre: 'Riesgo' }, espera: { simbolo: '◼', nombre: 'Espera cliente' }, atencion: { simbolo: '◆', nombre: 'Atención' }, control: { simbolo: '●', nombre: 'En control' } };
export function semaforoProyecto(p, hoy = hoyISO()) {
  if (p.esperaOC || p.esperaCliente) return 'espera';
  const s = saludProyecto(p, hoy).salud;
  return s === 'en_riesgo' ? 'riesgo' : s === 'atencion' ? 'atencion' : 'control';
}
export function semaforoCliente(cid, hoy = hoyISO()) {
  const activos = estado.proyectos.filter((p) => p.cliente === cid && p.fase !== 'terminado' && !String(p.id).startsWith('g-')
    && !(p.unidades > 0 || estado.proyectos.some((x) => x.programa === p.id)));
  const estados = activos.map((p) => ({ p, s: semaforoProyecto(p, hoy) }));
  const orden = ['riesgo', 'espera', 'atencion', 'control'];
  const peor = orden.find((o) => estados.some((e) => e.s === o)) || 'control';
  return { estado: peor, proyectos: estados };
}

// ---------- Mi trabajo (spec 28 nov · Fase 3): decidir, reprogramar con aprobación, On Hold y descartar ----------
export const DIAS_DECIDIR = 21;
// Manager de cada quien: la base Team aún no llega al Portal; la spec dice que hoy es Dirección para todos = el perfil dueño.
// Quien es dueño (Founder/CEO) no tiene manager y no necesita aprobación.
export function managerDe(uId) {
  const p = persona(uId); if (!p) return null;
  // Primero la base Team (Manager); si no hay dato, la regla provisional de la spec: el perfil dueño.
  const t = equipoDe(uId);
  if (t) return t.manager && !mismaPersona(t.manager, uId) ? t.manager : null;
  const yo = p.espejoDe || p.id;
  if (p.permiso === 'dueno' || persona(yo)?.permiso === 'dueno') return null;
  return estado.personas.find((x) => x.permiso === 'dueno' && !x.espejoDe && x.id !== yo)?.id || null;
}
export const esManager = (uId) => estado.personas.some((p) => p.id !== uId && !p.espejoDe && mismaPersona(managerDe(p.id), uId));
const aplicadas = (a) => (a.reprogramaciones || []).filter((r) => r.estado === 'aplicada' || r.estado === 'aprobada');
export const vecesReprogramada = (a) => aplicadas(a).length;
export const reprogramacionPendiente = (a) => (a.reprogramaciones || []).find((r) => r.estado === 'pendiente') || null;
export function diasTarde(a, hoy = hoyISO()) { return a.sinFecha || !a.fecha || a.fecha >= hoy ? 0 : Math.round((new Date(hoy + 'T12:00:00') - new Date(a.fecha + 'T12:00:00')) / DIA_MS); }
// Más de 21 días vencida: pide decidir (aplica a todos, incluido el Founder). No aplica a espera de OC.
export function porDecidir(a, hoy = hoyISO()) { return a.estatus !== 'hecho' && !a.esperaOC && !reprogramacionPendiente(a) && diasTarde(a, hoy) > reglas().diasDecidir; }

// Reprogramar: la primera vez se aplica de inmediato; de la segunda en adelante queda pendiente hasta que la aprueba el manager.
export function reprogramar(id, nueva, motivo, uId) {
  const a = act(id); if (!a) return { ok: false };
  if (!nueva || !motivo?.trim()) return { ok: false, motivo: 'Pon la nueva fecha y el motivo.' };
  const mgr = managerDe(a.responsable);
  const registro = { id: uid('r'), antes: a.sinFecha ? null : a.fecha, nueva, motivo: motivo.trim(), quien: uId, cuando: ahora() };
  if (vecesReprogramada(a) >= 1 && mgr && !veEquipo(uId)) { // Dirección es quien aprueba: su cambio entra directo
    a.reprogramaciones = [...(a.reprogramaciones || []), { ...registro, estado: 'pendiente' }];
    log(a, uId, `pidió mover la fecha a ${nueva} (espera aprobación)`, motivo.trim());
    avisar(mgr, `${persona(uId)?.corto} pide reprogramar «${a.titulo}» al ${nueva}.`, a.id, 'aprobacion');
    estado.actividades = [...estado.actividades]; guardar();
    return { ok: true, pendiente: true };
  }
  a.reprogramaciones = [...(a.reprogramaciones || []), { ...registro, estado: 'aplicada', aprobador: null }];
  actualizar(id, { fecha: nueva, motivo: motivo.trim() }, uId, motivo.trim());
  return { ok: true, pendiente: false };
}
export function resolverReprogramacion(id, aprobar, comentario, uId) {
  const a = act(id); const r = a && reprogramacionPendiente(a); if (!r) return { ok: false };
  if (!mismaPersona(managerDe(a.responsable), uId) && !esAdmin(uId)) return { ok: false, motivo: 'Solo el manager del responsable aprueba.' };
  a.reprogramaciones = a.reprogramaciones.map((x) => (x.id === r.id ? { ...x, estado: aprobar ? 'aprobada' : 'rechazada', aprobador: uId, resuelta: ahora(), comentario: comentario || null } : x));
  if (aprobar) actualizar(id, { fecha: r.nueva, motivo: r.motivo }, uId, `${r.motivo} (aprobó ${persona(uId)?.corto})`);
  else { log(a, uId, `rechazó mover la fecha a ${r.nueva}`, comentario || undefined); estado.actividades = [...estado.actividades]; guardar(); }
  if (a.responsable !== uId) avisar(a.responsable, `${persona(uId)?.corto} ${aprobar ? 'aprobó' : 'rechazó'} reprogramar «${a.titulo}»${comentario ? ': ' + comentario : ''}.`, a.id, 'aprobacion');
  return { ok: true };
}
export function aprobacionesDe(uId) {
  return vigentes().filter((a) => reprogramacionPendiente(a) && mismaPersona(managerDe(a.responsable), uId));
}
export function ponerEnEspera(id, motivo, uId) {
  if (!motivo?.trim()) return { ok: false, motivo: '¿Por qué queda en espera? Es obligatorio.' };
  actualizar(id, { estatus: 'bloqueado', motivo: motivo.trim() }, uId);
  const a = act(id); if (a) { log(a, uId, 'la puso en espera', motivo.trim()); guardar(); }
  return { ok: true };
}
// Descartar no borra: la cierra en Done con «Descartada» y motivo.
export function descartar(id, motivo, uId) {
  if (!motivo?.trim()) return { ok: false, motivo: 'El motivo es obligatorio.' };
  actualizar(id, { estatus: 'hecho', descartada: true, motivo: motivo.trim() }, uId);
  const a = act(id); if (a) { log(a, uId, 'la descartó', motivo.trim()); guardar(); }
  return { ok: true };
}

// ---------- Revisión de minutas (spec 28 nov · Fase 5) ----------
// Cada acuerdo se Acepta, Reformula, Modifica o Descarta. Se puede guardar como borrador y seguir después.
// Revisa el organizador; si en 24 h no la revisa, pasa al siguiente asistente de Spark225. Los demás la ven en solo lectura.
export function asistentesSpark(m) { return (m.asistentes || []).filter((id) => estado.personas.some((p) => p.id === id)); }
export function organizadorDe(m) { return m.organizador || asistentesSpark(m)[0] || null; }
export function revisorDe(m, cuando = Date.now()) {
  if (m.revisorFijo) return m.revisorFijo; // lo fijó el Administrador
  const orden = [...new Set([organizadorDe(m), ...asistentesSpark(m)].filter(Boolean))];
  if (!orden.length) return null;
  const turnos = Math.floor(Math.max(0, cuando - new Date(m.fecha).getTime()) / ((reglas().relevoHoras || 24) * 3600000));
  return orden[Math.min(turnos, orden.length - 1)];
}
export const puedeRevisar = (m, uId) => !m.archivada && (mismaPersona(revisorDe(m), uId) || esAdmin(uId));
export const porRevisar = (m) => !m.archivada && (m.acuerdos || []).some((k) => acuerdoPendiente(m, k)) && !minutaDuplicada(m);
export function avanceRevision(m) { const l = m.acuerdos || []; return { hechos: l.filter((k) => k.tarea || (k.decision && (!['reformular', 'modificar'].includes(k.decision) || k.confirmado))).length, total: l.length }; }
export function decidirAcuerdo(mid, kid, cambios, uId) {
  const m = estado.minutas.find((x) => x.id === mid); const k = m?.acuerdos.find((x) => x.id === kid);
  if (!k || !puedeRevisar(m, uId)) return { ok: false, motivo: 'Solo quien revisa la minuta puede decidir sus acuerdos.' };
  Object.assign(k, cambios);
  m.revision = { ...(m.revision || {}), estado: 'borrador', por: uId, actualizada: ahora() };
  estado.minutas = [...estado.minutas]; guardar();
  return { ok: true };
}
// Crea las tareas de los acuerdos aceptados, reformulados o modificados y archiva la minuta (pasa a Master Minutas).
export function archivarMinuta(mid, uId) {
  const m = estado.minutas.find((x) => x.id === mid);
  if (!m || !puedeRevisar(m, uId)) return { ok: false, motivo: 'Solo quien revisa la minuta puede archivarla.' };
  const sinDecidir = m.acuerdos.filter((k) => !k.tarea && !k.decision);
  if (sinDecidir.length) return { ok: false, motivo: `Faltan ${sinDecidir.length} acuerdos por revisar.` };
  // Spec 2 dic: lo reformulado o modificado solo se crea cuando se confirmaron los cambios.
  const sinConfirmar = m.acuerdos.filter((k) => !k.tarea && ['reformular', 'modificar'].includes(k.decision) && !k.confirmado);
  if (sinConfirmar.length) return { ok: false, motivo: `Faltan ${sinConfirmar.length} ${sinConfirmar.length === 1 ? 'acuerdo' : 'acuerdos'} por confirmar.` };
  let creadas = 0;
  for (const k of m.acuerdos) {
    if (k.tarea || k.decision === 'descartar') continue;
    const c = k.cambios || {};
    const cliente = c.cliente || m.cliente;
    const proyecto = c.proyecto || k.proyecto || m.proyecto || 'g-' + cliente;
    const a = crear(nuevaVacia(c.responsable || k.responsable, {
      titulo: (k.decision === 'reformular' && k.textoNuevo?.trim()) || k.texto, cliente, proyecto, fecha: c.fecha || k.fecha,
      prioridad: c.prioridad || k.prioridad || 'media', esfuerzo: 'S', asignadaPor: uId, origen: 'Minuta', minuta: m.id,
      notas: [k.detalle, `De la minuta «${m.titulo}»`].filter(Boolean).join('\n'),
    }), uId);
    k.tarea = a.id; creadas++;
  }
  m.archivada = ahora();
  m.revision = { ...(m.revision || {}), estado: 'archivada', por: uId, actualizada: ahora() };
  evento(uId, `revisó la minuta «${m.titulo}» y creó ${creadas} tareas`, { cliente: m.cliente });
  estado.minutas = [...estado.minutas]; guardar();
  return { ok: true, creadas };
}

// ---------- Minutas por persona (Daily 4 dic) ----------
// Cada quien acepta o rechaza SUS acuerdos (los que tienen su nombre); los que no traen a alguien del equipo los decide
// quien revisa la minuta. Aceptar abre la tarea para llenar todos sus campos y se crea al guardarla.
// La minuta deja de salirte cuando ya decidiste lo tuyo o la cierras; se archiva sola cuando ya no queda nada abierto.
const responsableEquipo = (k) => (k.responsable && estado.personas.some((p) => p.id === k.responsable) ? k.responsable : null);
export const acuerdoAbierto = (k) => !k.tarea && k.decision !== 'descartar';
export function acuerdoEsMio(m, k, uId) { const r = responsableEquipo(k); return r ? mismaPersona(r, uId) : mismaPersona(revisorDe(m), uId); }
// WhatsApp 6 dic: cada quien decide SOLO lo suyo, también el Administrador. Lo que no es tuyo no lo tocas: al cerrar la minuta
// solo se te quita a ti y a los demás les sigue saliendo lo suyo.
export const puedeDecidir = (m, k, uId) => !m.archivada && acuerdoPendiente(m, k) && acuerdoEsMio(m, k, uId);
// Si cerraste una copia de la misma junta, las otras copias tampoco te salen.
export const cerradaPara = (m, uId) => [m, ...hermanasDe(m)].some((o) => Object.keys(o.cerradaPor || {}).some((x) => mismaPersona(x, uId)));
// La misma junta a veces llega dos veces (las notas le llegan a cada asistente y la IA las resume distinto):
// se muestra una sola. Gana la que ya trae más trabajo (acuerdos decididos), luego la de más acuerdos (feedback Carlos 8 dic:
// revisó una copia y al otro día le salió la otra como nueva).
const claveJunta = (m) => tituloJunta(m.titulo) + '|' + diaMx(m.fecha);
export function hermanasDe(m) {
  if (!m || m.fuente === 'notion') return [];
  const c = claveJunta(m);
  return estado.minutas.filter((o) => o.id !== m.id && o.fuente !== 'notion' && claveJunta(o) === c);
}
const pesoMinuta = (m) => [(m.acuerdos || []).filter((k) => k.tarea || k.decision === 'descartar').length, (m.acuerdos || []).length];
export function minutaDuplicada(m) {
  if (m.fuente === 'notion') return false;
  const [d, n] = pesoMinuta(m);
  return hermanasDe(m).some((o) => { const [od, on] = pesoMinuta(o); return od > d || (od === d && (on > n || (on === n && o.id < m.id))); });
}
// ¿El acuerdo ya es una tarea? (feedback Carlos 8 dic: la minuta proponía el 100 % aunque ya estuviera en sus tareas.)
// Busca entre las tareas de su responsable de los últimos 45 días una con título parecido. No cuenta las de esta misma minuta.
const VACIAS = new Set('para con por que los las del una uno unos unas como este esta estos estas sobre entre hacer tener desde hasta cada todo todos todas mas pero sus nuestra nuestro the and for with from that this will into'.split(' '));
const palabras = (t) => new Set(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !VACIAS.has(w)));
let indiceTareas = { de: null, lista: [] };
function tareasRecientes() {
  if (indiceTareas.de === estado.actividades) return indiceTareas.lista;
  const desde = new Date(Date.now() - 45 * DIA_MS).toISOString().slice(0, 10);
  const lista = estado.actividades.filter((a) => !a.archivada && a.titulo && ((a.creada || '').slice(0, 10) >= desde || (a.fecha || '') >= desde || a.estatus !== 'hecho'))
    .map((a) => ({ a, w: palabras(a.titulo), t: String(a.titulo).toLowerCase().trim() }));
  indiceTareas = { de: estado.actividades, lista };
  return lista;
}
export function tareaExistente(m, k) {
  if (!k || k.tarea || k.decision === 'descartar' || k.esOtra) return null;
  const resp = responsableEquipo(k) || revisorDe(m);
  const w = palabras(k.texto), t = String(k.texto || '').toLowerCase().trim();
  if (!t) return null;
  let mejor = null, puntos = 0;
  for (const x of tareasRecientes()) {
    if (x.a.minuta === m.id || (resp && !participa(x.a, resp))) continue;
    if (x.t === t) return x.a;
    let comun = 0; w.forEach((p) => { if (x.w.has(p)) comun++; });
    const p = comun / Math.max(1, Math.min(w.size, x.w.size));
    if (comun >= 2 && p >= 0.6 && p > puntos) { mejor = x.a; puntos = p; }
  }
  return mejor;
}
// Abierto y además sin tarea parecida: es lo único que se pide decidir.
export const acuerdoPendiente = (m, k) => acuerdoAbierto(k) && !tareaExistente(m, k);
// «Es otra»: el acuerdo se parece a una tarea pero no es la misma; vuelve a pedirse.
export function marcarEsOtra(mid, kid) {
  const m = estado.minutas.find((x) => x.id === mid); const k = m?.acuerdos.find((x) => x.id === kid);
  if (!k) return; k.esOtra = true; estado.minutas = [...estado.minutas]; guardar();
}
export const misAcuerdosAbiertos = (m, uId) => (m.acuerdos || []).filter((k) => acuerdoPendiente(m, k) && acuerdoEsMio(m, k, uId));
export const minutaPendientePara = (m, uId) => !m.archivada && !cerradaPara(m, uId) && !minutaDuplicada(m) && misAcuerdosAbiertos(m, uId).length > 0;
// Borrador de la tarea de un acuerdo: lo que trae la minuta; el panel pide lo que falte (proyecto, tamaño, fecha).
export function borradorDeAcuerdo(mid, kid, uId) {
  const m = estado.minutas.find((x) => x.id === mid); const k = m?.acuerdos.find((x) => x.id === kid);
  if (!k) return null;
  const resp = responsableEquipo(k) || uId;
  return { ...nuevaVacia(resp), titulo: k.texto, cliente: m.cliente || 'interno', proyecto: k.proyecto || m.proyecto || null, fecha: k.fecha || hoyISO(),
    prioridad: k.prioridad || 'media', esfuerzo: 'S', asignadaPor: uId, origen: 'Minuta', minuta: m.id, acuerdo: k.id,
    notas: [k.detalle, `De la minuta «${m.titulo}»`].filter(Boolean).join('\n') };
}
function cierreAutomatico(m, uId) {
  if (m.archivada || (m.acuerdos || []).some((k) => acuerdoPendiente(m, k))) return;
  m.archivada = ahora(); m.revision = { ...(m.revision || {}), estado: 'archivada', por: uId, actualizada: ahora() };
  evento(uId, `cerró la minuta «${m.titulo}»`, { cliente: m.cliente });
}
function ligarAcuerdo(mid, kid, tid, uId) {
  const m = estado.minutas.find((x) => x.id === mid); const k = m?.acuerdos.find((x) => x.id === kid);
  if (!k || k.tarea) return;
  Object.assign(k, { tarea: tid, decision: 'aceptar', decidio: { por: uId, cuando: ahora() } });
  cierreAutomatico(m, uId);
  estado.minutas = [...estado.minutas];
}
export function rechazarAcuerdo(mid, kid, uId, deshacer = false) {
  const m = estado.minutas.find((x) => x.id === mid); const k = m?.acuerdos.find((x) => x.id === kid);
  if (!k || k.tarea) return { ok: false, motivo: 'Ese acuerdo ya tiene tarea.' };
  if (!deshacer && !puedeDecidir(m, k, uId)) return { ok: false, motivo: 'Este acuerdo lo decide su responsable.' };
  if (deshacer && !acuerdoEsMio(m, k, uId) && !mismaPersona(k.decidio?.por, uId) && !esAdmin(uId)) return { ok: false, motivo: 'Solo quien lo rechazó puede deshacerlo.' };
  if (deshacer) { k.decision = null; k.decidio = null; if (m.archivada && m.revision?.estado === 'archivada' && !m.revision?.sinTareas) { m.archivada = null; m.revision = { ...m.revision, estado: 'borrador' }; } }
  else { k.decision = 'descartar'; k.decidio = { por: uId, cuando: ahora() }; cierreAutomatico(m, uId); }
  estado.minutas = [...estado.minutas]; guardar();
  return { ok: true };
}
// «Ya terminé con esta minuta»: deja de salirte. Lo tuyo que no aceptaste queda rechazado.
export function cerrarMinutaPara(mid, uId) {
  const m = estado.minutas.find((x) => x.id === mid); if (!m) return { ok: false };
  let rechazadas = 0;
  (m.acuerdos || []).forEach((k) => { if (acuerdoPendiente(m, k) && acuerdoEsMio(m, k, uId)) { k.decision = 'descartar'; k.decidio = { por: uId, cuando: ahora(), alCerrar: true }; rechazadas++; } });
  m.cerradaPor = { ...(m.cerradaPor || {}), [uId]: ahora() };
  cierreAutomatico(m, uId);
  estado.minutas = [...estado.minutas]; guardar();
  return { ok: true, rechazadas };
}

// ---------- Privacidad (Fase 6) ----------
// Una persona y su cuenta espejo son la misma: si una puede ver algo, la otra también.
export function conEspejos(ids) {
  const set = new Set(ids.filter(Boolean));
  estado.personas.forEach((p) => { if (p.espejoDe && set.has(p.espejoDe)) set.add(p.id); if (p.espejoDe && set.has(p.id)) set.add(p.espejoDe); });
  return [...set];
}
// Minuta privada: la del correo a la que no asistió todo el equipo. Solo la ven sus asistentes (Portal y base).
// Las de Master Minutas de Notion ya son de todo el equipo en Notion; el Portal no amplía quién las ve.
export function minutaPrivada(m) {
  if (!m || m.fuente === 'notion') return false;
  const equipo = estado.personas.filter((p) => !p.espejoDe && p.permiso !== 'pendiente').map((p) => p.id);
  const vino = new Set(conEspejos(m.asistentes || []));
  return !equipo.every((id) => vino.has(id));
}

// Completa organizador y asistentes de una minuta con lo que dice el calendario (una sola vez por minuta).
// Al guardarse, minutaPrivada() decide si queda solo para sus asistentes (visible_para) o para todo el equipo.
export function completarAsistentes(mid, { organizador, asistentes, encontrado }) {
  const m = estado.minutas.find((x) => x.id === mid); if (!m) return;
  m.asistentesCalendario = encontrado ? 'si' : 'no';
  if (encontrado) {
    m.asistentes = [...new Set([organizador, ...(asistentes || []), ...(m.asistentes || [])].filter(Boolean))];
    if (organizador) m.organizador = organizador;
  }
  estado.minutas = [...estado.minutas]; guardar();
}

// ---------- Equipo (base Team de Notion) y configuración de scorecards (Fase 7) ----------
export const configEquipo = () => (estado.equipo || []).find((d) => d.id === 'config') || null;
export function equipoDe(uId) {
  const p = persona(uId); if (!p) return null;
  const ids = conEspejos([uId]);
  return (estado.equipo || []).find((d) => d.id !== 'config' && d.perfil && ids.includes(d.perfil)) || null;
}
export function posicionesDe(uId) { return equipoDe(uId)?.posicion || []; }
export function areasDePersona(uId) {
  const cfg = configEquipo(); if (!cfg) return [];
  return [...new Set(posicionesDe(uId).map((x) => cfg.posiciones?.[x]?.area).filter(Boolean))];
}
export function scorecardDe(uId) {
  const cfg = configEquipo(); if (!cfg) return null;
  const k = posicionesDe(uId).map((x) => cfg.posiciones?.[x]?.scorecard).find(Boolean);
  return k ? { id: k, ...cfg.scorecards[k] } : null;
}
// Personas del área: quienes tienen esa Posición en Team (activas) y, aparte, el histórico (inactivas).
export function miembrosArea(area) {
  const cfg = configEquipo(); if (!cfg) return { hoy: [], historico: [] };
  const del = (estado.equipo || []).filter((d) => d.id !== 'config' && (d.posicion || []).some((x) => cfg.posiciones?.[x]?.area === area));
  return { hoy: del.filter((d) => d.activo !== false && d.perfil).map((d) => d.perfil), historico: del.filter((d) => d.activo === false) };
}
export const reportesDirectos = (uId) => estado.personas.filter((p) => !p.espejoDe && p.id !== uId && mismaPersona(managerDe(p.id), uId)).map((p) => p.id);
// Capa privada de Mi página (llega solo a quien puede verla: persona, su manager y el Founder).
export function privadoDe(uId, tipo) { return (estado.equipo || []).filter((d) => d.tipo === tipo && mismaPersona(d.persona, uId)); }
// Última captura de cada KPI de una persona.
export function capturasActuales(uId) {
  const m = new Map();
  privadoDe(uId, 'captura').sort((a, b) => (a.periodo || '').localeCompare(b.periodo || '')).forEach((c) => { if (c.kpi) m.set(c.kpi, c); });
  return m;
}

// ---------- Poderes (Fase A0) ----------
// 'administrador' y 'programador' son aparte del puesto; la base los hace cumplir (tiene_poder + RLS).
export const tienePoder = (uId, p) => !!persona(uId)?.poderes?.includes(p);
export const conPoderes = (uId) => tienePoder(uId, 'administrador') || tienePoder(uId, 'programador');

// ---------- Contenido y operación (Fase A2) ----------
const EQUIPO_EDITABLE = new Set(['anuncio', 'mantenimiento', 'config']);
// Los 'ui-' (menú y tema del Modo programador) también se suben; la base exige poder de programador (SQL 29).
function equipoEditable(id) { return EQUIPO_EDITABLE.has(id) || String(id).startsWith('ui-'); }
const docEquipo = (id) => (estado.equipo || []).find((d) => d.id === id) || null;
function ponerDocEquipo(id, datos) {
  estado.equipo = [...(estado.equipo || []).filter((d) => d.id !== id), { ...datos, id }];
  guardar();
}
// Configuración de scorecards, posiciones por área y recursos (Fase A3). Solo el Administrador; la base también lo exige.
export function guardarConfigEquipo(datos, uId) {
  if (!esAdmin(uId)) return { ok: false, motivo: 'Solo el Administrador.' };
  ponerDocEquipo('config', { ...datos, id: 'config', editado: ahora(), editadoPor: uId });
  return { ok: true };
}
// Anuncio para todos: una franja arriba hasta la fecha que se elija (cada quien la puede cerrar).
export const anuncioVigente = () => { const a = docEquipo('anuncio'); return a && a.activo && a.texto && (!a.hasta || a.hasta >= hoyISO()) ? a : null; };
export const anuncioActual = () => docEquipo('anuncio');
export function publicarAnuncio(datos, uId) {
  if (!esAdmin(uId)) return { ok: false, motivo: 'Solo el Administrador.' };
  ponerDocEquipo('anuncio', { ...datos, id: 'anuncio', publicado: ahora(), por: uId, version: uid('an') });
  return { ok: true };
}
// Modo mantenimiento: quien no tiene poderes ve un aviso en lugar del Portal (es un cierre de pantalla, no de la base).
export const mantenimiento = () => { const m = docEquipo('mantenimiento'); return m && m.activo ? m : null; };
export function ponerMantenimiento(activo, mensaje, uId) {
  if (!esAdmin(uId)) return { ok: false, motivo: 'Solo el Administrador.' };
  ponerDocEquipo('mantenimiento', { id: 'mantenimiento', activo: !!activo, mensaje: mensaje || '', cuando: ahora(), por: uId });
  return { ok: true };
}
// Acciones masivas sobre tareas (cada una pasa por las funciones normales, así llega a Notion y queda en su historial).
export function masivoReasignar(ids, a, uId) { let n = 0; ids.forEach((id) => { const x = act(id); if (x && x.responsable !== a) { actualizar(id, { responsable: a, colaboradores: (x.colaboradores || []).filter((c) => c !== a) }, uId); n++; } }); return n; }
export function masivoFecha(ids, fecha, motivo, uId) { let n = 0; ids.forEach((id) => { const x = act(id); if (x && fecha && (x.sinFecha || x.fecha !== fecha)) { actualizar(id, { fecha }, uId, motivo); n++; } }); return n; }
export function masivoArchivar(ids, uId) { let n = 0; ids.forEach((id) => { if (act(id)) { archivar(id, uId); n++; } }); return n; }
// Minutas: cambiar a quién le toca revisar, archivar sin crear tareas y reabrir.
export function cambiarRevisor(mid, pid, uId) {
  const m = estado.minutas.find((x) => x.id === mid); if (!m || !esAdmin(uId)) return { ok: false };
  m.revisorFijo = pid; if (!(m.asistentes || []).includes(pid)) m.asistentes = [...(m.asistentes || []), pid];
  m.revision = { ...(m.revision || {}), reasignadaPor: uId, reasignada: ahora() };
  estado.minutas = [...estado.minutas]; guardar(); return { ok: true };
}
export function archivarSinTareas(mid, uId) {
  const m = estado.minutas.find((x) => x.id === mid); if (!m || !esAdmin(uId)) return { ok: false };
  m.archivada = ahora(); m.revision = { ...(m.revision || {}), estado: 'archivada', por: uId, sinTareas: true, actualizada: ahora() };
  estado.minutas = [...estado.minutas]; guardar(); return { ok: true };
}
export function reabrirMinuta(mid, uId) {
  const m = estado.minutas.find((x) => x.id === mid); if (!m || !esAdmin(uId)) return { ok: false };
  m.archivada = null; m.revision = { ...(m.revision || {}), estado: 'borrador', reabiertaPor: uId, reabierta: ahora() };
  estado.minutas = [...estado.minutas]; guardar(); return { ok: true };
}


// ---------- Modo programador · Fase P1: menú y tema sin código ----------
// Tres piezas en la colección 'equipo': ui-borrador (lo que se edita y se ve en vista previa),
// ui-publicado (lo que ve todo el equipo) y ui-v-… (una copia por cada versión publicada).
export const MENU_BASE = [
  { id: 'inicio', etq: 'Inicio', href: '#/', ico: 'inicio' },
  { id: 'mi', etq: 'Mi página', href: '#/mi', ico: 'persona' },
  { id: 'enfoque', etq: 'Focus Map', href: '#/tablero/enfoque', ico: 'foco' },
  { id: 'clientes', etq: 'Clientes', href: '#/clientes', ico: 'clientes' },
  { id: 'proyectos', etq: 'Iniciativas estratégicas', corta: 'Iniciativas', href: '#/proyectos', ico: 'proyectos' }, // spec 2 dic: solo trabajo interno
  { id: 'pipeline', etq: 'Pipeline', href: '#/pipeline', ico: 'columnas' },
  { id: 'reportes', etq: 'Reportes', href: '#/reportes', ico: 'documento' },
  { id: 'operacion', etq: 'Operación', href: '#/operacion', ico: 'grafica' }, // Daily 4 dic: tablero tipo Strategic Operations. Weekly 7 dic: lo usa todo el equipo, no solo administradores
  { id: 'areas', etq: 'Áreas', grupo: true },
  { id: 'consulta', etq: 'Consulta', grupo: true },
];
export const TEMA_BASE = { acento: '#E8743B', menuFondo: '#0F1A2A', nombre: 'Spark225', subtitulo: 'Portal de colaboradores', logo: '', menuAncho: 236, densidad: 'comoda' };
const limpio = (x) => JSON.parse(JSON.stringify(x));
// Une lo guardado con la base: lo nuevo del código aparece aunque la versión guardada sea vieja.
export function normalizarUI(u) {
  const guard = u?.menu || [];
  // Un nombre guardado igual al viejo («Proyectos») no tapa el nuevo «Iniciativas estratégicas» (2 dic).
  const propio = (b) => { const g = guard.find((x) => x.id === b.id) || {}; return b.id === 'proyectos' && g.etq === 'Proyectos' ? { ...g, etq: b.etq } : g; };
  const base = MENU_BASE.map((b) => ({ ...b, ...propio(b), href: b.href, grupo: b.grupo }));
  const orden = guard.map((g) => g.id);
  const extras = guard.filter((g) => g.id.startsWith('l-'));
  // Lo nuevo del código que la versión guardada no conoce va junto a la opción que lo precede en la base.
  const pos = (m) => { const i = orden.indexOf(m.id); if (i >= 0) return i; const k = MENU_BASE.findIndex((b) => b.id === m.id); for (let j = k - 1; j >= 0; j--) { const q = orden.indexOf(MENU_BASE[j].id); if (q >= 0) return q + 0.5; } return 999; };
  const todos = [...base, ...extras].sort((a, b) => pos(a) - pos(b));
  return { menu: todos.map((m) => ({ roles: 'todos', oculto: false, ...m })), tema: { ...TEMA_BASE, ...(u?.tema || {}) },
    composicion: u?.composicion || {}, bloques: u?.bloques || {}, paginas: u?.paginas || [], reglas: u?.reglas || {}, textos: u?.textos || {} };
}
const piezasUI = (d) => ({ menu: limpio(d?.menu || []), tema: limpio(d?.tema || {}), composicion: limpio(d?.composicion || {}), bloques: limpio(d?.bloques || {}), paginas: limpio(d?.paginas || []), reglas: limpio(d?.reglas || {}), textos: limpio(d?.textos || {}) });
export const uiPublicado = () => docEquipo('ui-publicado');
export const uiBorrador = () => docEquipo('ui-borrador');
// La que se aplica: en modo programador, el borrador (vista previa); para los demás, lo publicado.
// Se calcula una vez por cambio del documento (lo usan reglas que corren por cada tarea).
const cacheUI = new Map();
export function uiActiva(modo) {
  const doc = modo === 'programador' ? (uiBorrador() || uiPublicado()) : uiPublicado();
  const k = modo === 'programador' ? 'p' : 'n';
  const c = cacheUI.get(k);
  if (c && c.doc === doc) return c.ui;
  const ui = normalizarUI(doc); cacheUI.set(k, { doc, ui }); return ui;
}
export const borradorPendiente = () => { const b = uiBorrador(); if (!b) return false; const p = uiPublicado(); return JSON.stringify(normalizarUI(b)) !== JSON.stringify(normalizarUI(p)); };
export function guardarBorradorUI(ui, uId) {
  if (!tienePoder(uId, 'programador')) return { ok: false, motivo: 'Solo con modo programador.' };
  const n = normalizarUI(ui);
  ponerDocEquipo('ui-borrador', { id: 'ui-borrador', menu: n.menu.map(({ href, grupo, ...m }) => (m.id.startsWith('l-') ? { ...m, href } : m)), tema: n.tema,
    composicion: limpio(n.composicion), bloques: limpio(n.bloques), paginas: limpio(n.paginas), reglas: limpio(n.reglas), textos: limpio(n.textos), editado: ahora(), por: uId });
  return { ok: true };
}
export const versionesUI = () => (estado.equipo || []).filter((d) => String(d.id).startsWith('ui-v-')).sort((a, b) => (b.publicado || '').localeCompare(a.publicado || ''));
export function publicarUI(nota, uId) {
  if (!tienePoder(uId, 'programador')) return { ok: false, motivo: 'Solo con modo programador.' };
  const b = uiBorrador(); if (!b) return { ok: false, motivo: 'No hay borrador.' };
  const num = versionesUI().length + 1;
  const datos = { ...piezasUI(b), version: num, publicado: ahora(), por: uId, nota: nota || '' };
  ponerDocEquipo('ui-v-' + String(num).padStart(4, '0'), { ...datos, id: 'ui-v-' + String(num).padStart(4, '0') });
  ponerDocEquipo('ui-publicado', { ...datos, id: 'ui-publicado' });
  return { ok: true, version: num };
}
// Lleva una versión al borrador para revisarla en vista previa; se vuelve real al publicar.
export function restaurarVersionUI(id, uId) {
  if (!tienePoder(uId, 'programador')) return { ok: false, motivo: 'Solo con modo programador.' };
  const v = docEquipo(id); if (!v) return { ok: false, motivo: 'No existe esa versión.' };
  ponerDocEquipo('ui-borrador', { id: 'ui-borrador', ...piezasUI(v), editado: ahora(), por: uId, desde: v.version });
  return { ok: true };
}
export function descartarBorradorUI(uId) {
  if (!tienePoder(uId, 'programador')) return { ok: false, motivo: 'Solo con modo programador.' };
  const p = uiPublicado();
  ponerDocEquipo('ui-borrador', { id: 'ui-borrador', ...piezasUI(p), editado: ahora(), por: uId });
  return { ok: true };
}

// ---------- Modo programador · Fase P2: bloques y páginas ----------
// composicion[pagina] = [{ id, oculto, roles }] en orden; los ids 'b-…' son bloques propios (definidos en bloques[id]).
// Las secciones del código que no estén en la lista guardada aparecen al final, así nada se pierde.
export function composicionDe(ui, pagina, secciones) {
  const guard = ui.composicion?.[pagina] || [];
  const ids = new Set(secciones);
  const lista = guard.filter((x) => ids.has(x.id) || (x.id.startsWith('b-') && ui.bloques?.[x.id]));
  secciones.forEach((id) => { if (!lista.some((x) => x.id === id)) lista.push({ id }); });
  return lista.map((x) => ({ roles: 'todos', oculto: false, ...x }));
}
export const paginaPorSlug = (ui, slug) => (ui.paginas || []).find((p) => p.slug === slug) || null;
// Tareas para los bloques «lista de tareas» y «contador»: respeta privacidad y tareas personales.
export function tareasDeBloque(f, uId) {
  const hoy = hoyISO();
  const fin = (() => { const d = new Date(hoy + 'T12:00:00'); d.setDate(d.getDate() + 7); return d.toISOString().slice(0, 10); })();
  return vigentes().filter((a) => !a.personal && a.cliente !== 'personal' && visiblePara(a, uId)
    && (f.estado === 'hechas' ? a.estatus === 'hecho' : a.estatus !== 'hecho')
    && (!f.cliente || a.cliente === f.cliente)
    && (!f.persona || (f.persona === 'yo' ? participa(a, uId) : mismaPersona(a.responsable, f.persona)))
    && (f.estado !== 'vencidas' || (!a.sinFecha && a.fecha < hoy))
    && (f.estado !== 'hoy' || a.fecha === hoy)
    && (f.estado !== 'semana' || (!a.sinFecha && a.fecha >= hoy && a.fecha <= fin))
    && (f.estado !== 'espera' || a.estatus === 'bloqueado'))
    .sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
}

// ---------- Modo programador · Fase P3: reglas y textos sin código ----------
export const REGLAS_BASE = { diasDecidir: 21, metaATiempo: 95, umbralAtencion: 85, ventanaDias: 30, rojoVencidas: 6, amarilloVencidas: 3, diasAmarillo: 21, diasRojo: 35, relevoHoras: 24, diasEsperaRiesgo: 60 };
export const REGLAS_INFO = {
  diasDecidir: { t: 'Días vencida para pedir decisión', d: 'Pasado este número, la tarea pide Reprogramar, On Hold o Descartar.', min: 1, max: 180 },
  metaATiempo: { t: 'Meta de entrega a tiempo (%)', d: 'Verde desde aquí.', min: 50, max: 100 },
  umbralAtencion: { t: 'Amarillo desde (%)', d: 'Debajo de esto es rojo.', min: 0, max: 99 },
  ventanaDias: { t: 'Ventana del semáforo de clientes (días)', d: 'Cuántos días hacia atrás cuenta la entrega a tiempo.', min: 7, max: 180 },
  rojoVencidas: { t: 'Proyecto en rojo con (tareas vencidas)', d: 'Desde este número de vencidas.', min: 1, max: 50 },
  amarilloVencidas: { t: 'Proyecto en amarillo con (tareas vencidas)', d: 'Desde este número y hasta antes del rojo.', min: 1, max: 50 },
  diasAmarillo: { t: 'Amarillo sin actualización ejecutiva (días)', d: 'Más de estos días sin actualización.', min: 1, max: 120 },
  diasRojo: { t: 'Rojo sin actualización ejecutiva (días)', d: 'Más de estos días sin actualización.', min: 1, max: 180 },
  relevoHoras: { t: 'Relevo de quien revisa una minuta (horas)', d: 'Si no la revisa en este tiempo, pasa al siguiente asistente.', min: 1, max: 168 },
  diasEsperaRiesgo: { t: 'En espera de OC pasa a riesgo (días)', d: 'Pendiente: se aplica cuando Notion tenga la fecha «en espera desde».', min: 7, max: 365, pendiente: true },
};
// Textos de la interfaz que se pueden cambiar sin código (el valor de base es el de siempre).
export const DICCIONARIO = {
  'menu.nueva': { base: 'Nueva tarea', donde: 'Botón naranja del menú' },
  'inicio.buscar': { base: 'Buscar tareas, clientes, minutas…', donde: 'Buscador del Inicio' },
  'inicio.hoy': { base: 'Hoy', donde: 'Título de la sección Hoy' },
  'inicio.decidir': { base: 'Por decidir · más de {n} días vencidas', donde: 'Aviso en Hoy ({n} = días de la regla)' },
  'inicio.vacio': { base: 'Nada vencido ni para hoy.', donde: 'Hoy sin pendientes' },
  'inicio.verTodo': { base: 'Ver todo en Mi trabajo', donde: 'Pie de Hoy' },
  'inicio.lqp': { base: 'Lo que está pasando', donde: 'Título en Inicio' },
  'inicio.minutas': { base: 'Minutas por revisar', donde: 'Título en Inicio' },
  'inicio.aTiempo': { base: 'A tiempo · 90 d', donde: 'Indicador del Inicio' },
  'inicio.cerradas': { base: 'Cerradas esta semana', donde: 'Indicador del Inicio' },
  'inicio.vencidas': { base: 'Vencidas ejecutables', donde: 'Indicador del Inicio' },
  'inicio.activos': { base: 'Clientes activos', donde: 'Tarjeta del Inicio' },
  'inicio.potenciales': { base: 'Clientes potenciales', donde: 'Tarjeta del Inicio' },
  'inicio.internos': { base: 'Proyectos de clientes', donde: 'Tarjeta del Inicio' },
  'mi.trabajo': { base: 'Mi trabajo', donde: 'Pestaña de Mi página' },
  'mi.desempeno': { base: 'Mi desempeño', donde: 'Pestaña de Mi página' },
};
// En modo programador, reglas y textos salen del borrador (vista previa); para los demás, de lo publicado.
let modoUI = null;
export function ponerModoUI(m) { modoUI = m || null; }
export function reglas() {
  const r = uiActiva(modoUI).reglas || {};
  const out = { ...REGLAS_BASE };
  for (const k of Object.keys(REGLAS_BASE)) { const n = Number(r[k]); if (r[k] !== '' && r[k] != null && Number.isFinite(n)) out[k] = n; }
  return out;
}
export function tx(clave, vars) {
  const t = uiActiva(modoUI).textos?.[clave] || DICCIONARIO[clave]?.base || clave;
  return vars ? t.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? '')) : t;
}

// Textos de ayuda que repiten las reglas: siempre con los valores vigentes (modo programador › Reglas).
export function txtSemaforo() { const r = reglas(); return `Verde: ${r.metaATiempo} % o más · amarillo: ${r.umbralAtencion} a ${r.metaATiempo - 1} % · rojo: menos de ${r.umbralAtencion} %`; }
export function txtSaludProyecto() {
  const r = reglas();
  return `Rojo: ${r.rojoVencidas} o más tareas vencidas o más de ${r.diasRojo} días sin actualización ejecutiva. Amarillo: ${r.amarilloVencidas} a ${r.rojoVencidas - 1} vencidas, más de ${r.diasAmarillo} días sin actualización, sin responsable, con una decisión requerida o sin tareas vivas.`;
}

// ---------- Fecha por Día del plan (Fase 1 del rediseño) ----------
// Con el proyecto en curso (activo) y su Fecha de arranque, cada tarea con «Día del plan» (D+N) y sin fecha toma
// arranque + N días naturales. No se pisa ninguna fecha que ya exista. La fecha llega a Notion por la cola de salida.
// Solo la aplican el Administrador o el responsable del proyecto (el dueño comercial).
export function tareasPorFechar(p) {
  if (!p?.fechaArranque || (p.fase || 'en_curso') !== 'en_curso' || p.esperaOC) return [];
  return vigentes().filter((a) => a.proyecto === p.id && a.estatus !== 'hecho' && Number.isFinite(Number(a.diaPlan)) && a.diaPlan !== null && (a.sinFecha || !a.fecha));
}
export const puedeFecharPlan = (p, uId) => esAdmin(uId) || mismaPersona(p?.responsable, uId);
export function fecharPorPlan(pid, uId) {
  const p = estado.proyectos.find((x) => x.id === pid);
  if (!p || !puedeFecharPlan(p, uId)) return { ok: false, motivo: 'Solo el Administrador o el responsable del proyecto.' };
  const l = tareasPorFechar(p);
  l.forEach((a) => {
    const f = sumarDias(p.fechaArranque, Number(a.diaPlan));
    a.fecha = f; delete a.sinFecha;
    log(a, uId, `puso la fecha ${f} por Día del plan (D+${a.diaPlan} desde el arranque ${p.fechaArranque})`);
  });
  if (l.length) { estado.actividades = [...estado.actividades]; guardar(); }
  return { ok: true, n: l.length };
}

// Plan del proyecto (2 dic): fases y frentes que existen en las tareas, en orden. Se usan para mover tareas de fase o de frente.
const FASES_PLAN_BASE = ['0. Movilización', '1. Estrategia y diseño', '2. Construcción integrada', '3. Validación y Go Live', '4. Operación inicial', '5. Optimización y consolidación', 'Completado previo al plan', 'Pendiente de definición'];
const FRENTES_BASE = ['Gobierno y estrategia', 'Insumos y cumplimiento', 'Ecosistema web y UX', 'Contenido y comunicación médica', 'CRM · WhatsApp · IA', 'Telemedicina y alianzas', 'Paid media', 'Datos · medición · reporting', 'Capacitación y operación', 'Lanzamiento y optimización', 'SEO/GEO'];
export function opcionesPlan() {
  const renom = estado.planNombres || {};
  const usa = (base, campo) => [...new Set([...base.map((x) => renom[campo]?.[x] || x), ...vigentes().map((a) => a[campo]).filter(Boolean)])];
  return { fases: usa(FASES_PLAN_BASE, 'fasePlan').sort((a, b) => ordenFasePlan(a) - ordenFasePlan(b)), frentes: usa(FRENTES_BASE, 'frente') };
}
export function ordenFasePlan(f) { return f === 'Completado previo al plan' ? -1 : f === 'Pendiente de definición' ? 98 : /^\d/.test(f) ? parseInt(f, 10) : 50; }
// Recuerda un cambio de nombre hecho en esta sesión para que la opción vieja no reaparezca en las listas.
export function recordarNombrePlan(campo, de, a) { estado.planNombres = { ...(estado.planNombres || {}), [campo]: { ...((estado.planNombres || {})[campo] || {}), [de]: a } }; }

// ---------- Fases de cada proyecto (3 dic): orden, nombres y fechas propios ----------
// Se guardan en el proyecto como fases: [{ nombre, inicio, fin }]. Si el proyecto aún no las organizó,
// salen de las tareas, ordenadas por el número del nombre. Una fase que usa una tarea y no está en la lista va al final.
export function fasesProyecto(pid) {
  const p = estado.proyectos.find((x) => x.id === pid);
  const usadas = [...new Set(vigentes().filter((a) => a.proyecto === pid && a.fasePlan).map((a) => a.fasePlan))];
  const propias = (p?.fases || []).filter((f) => f && f.nombre);
  const nombres = new Set(propias.map((f) => f.nombre));
  const extra = usadas.filter((f) => !nombres.has(f)).sort((a, b) => ordenFasePlan(a) - ordenFasePlan(b)).map((nombre) => ({ nombre, inicio: null, fin: null }));
  return [...propias.map((f) => ({ nombre: f.nombre, inicio: f.inicio || null, fin: f.fin || null })), ...extra];
}
// Aplica de una vez lo que se editó en «Organizar fases».
// filas: [{ nombre, orig, inicio, fin }] en el orden nuevo (orig = nombre anterior, null si es nueva).
// quitar: [{ nombre, destino }]: las tareas de esa fase pasan a destino (null = Sin fase).
// Pre-venta desde el Portal (Daily 4 dic): una cuenta nueva de un cliente actual sale en
// Pipeline › Clientes actuales. Manda «Tipo» de Notion si existe; si no, este valor del Portal (la sincronización lo conserva).
export const tipoEfectivo = (p) => p?.tipo || p?.tipoPortal || (cuentaDe(p)?.estado === 'prospecto' ? 'preventa' : null);
export function ponerTipoProyecto(pid, tipo, uId) {
  const p = estado.proyectos.find((x) => x.id === pid); if (!p || p.tipo) return { ok: false, motivo: 'El tipo de este proyecto se cambia en Notion.' };
  p.tipoPortal = tipo || null;
  evento(uId, tipo === 'preventa' ? `pasó «${p.nombre}» a pre-venta` : `marcó «${p.nombre}» como proyecto en ejecución`, { cliente: p.cliente });
  estado.proyectos = [...estado.proyectos]; guardar();
  return { ok: true };
}
export function organizarFases(pid, filas, quitar, uId) {
  const p = estado.proyectos.find((x) => x.id === pid); if (!p) return { movidas: 0 };
  const tareas = vigentes().filter((a) => a.proyecto === pid);
  const renombre = new Map(filas.filter((f) => f.orig && f.orig !== f.nombre).map((f) => [f.orig, f.nombre]));
  const destino = new Map(quitar.map((q) => [q.nombre, renombre.get(q.destino) || q.destino || null]));
  let movidas = 0;
  tareas.forEach((a) => {
    if (!a.fasePlan) return;
    const nueva = destino.has(a.fasePlan) ? destino.get(a.fasePlan) : renombre.get(a.fasePlan);
    if (nueva !== undefined && nueva !== a.fasePlan) { actualizar(a.id, { fasePlan: nueva }, uId); movidas++; }
  });
  p.fases = filas.map((f) => ({ nombre: f.nombre, inicio: f.inicio || null, fin: f.fin || null }));
  estado.proyectos = [...estado.proyectos];
  evento(uId, `organizó las fases de ${p.nombre}`, { cliente: p.cliente });
  guardar();
  return { movidas };
}

// ---------- Cuenta de médico (3 dic): ve y marca solo las tareas donde lo pusieron como médico ----------
export const medicos = () => estado.medicos || [];
export function tareasMedico(uId) { return vigentes().filter((a) => (a.medicos || []).includes(uId)); }
export function listoMedico(id, uId, listo) {
  const a = act(id); if (!a) return;
  a.medicoListo = { ...(a.medicoListo || {}), [uId]: listo ? ahora() : null };
  log(a, uId, listo ? 'marcó como lista su parte (médico)' : 'reabrió su parte (médico)');
  if (listo) [a.responsable, a.asignadaPor].filter((x, i, l) => x && x !== uId && l.indexOf(x) === i)
    .forEach((p) => avisar(p, `${persona(uId)?.corto || 'El médico'} terminó su parte de «${a.titulo}».`, a.id, 'cierre'));
  estado.actividades = [...estado.actividades];
  guardar();
}
export function comentarMedico(id, uId, texto) {
  const a = act(id); const t = (texto || '').trim(); if (!a || !t) return;
  log(a, uId, 'dejó un comentario', t.slice(0, 600));
  [a.responsable, a.asignadaPor].filter((x, i, l) => x && x !== uId && l.indexOf(x) === i)
    .forEach((p) => avisar(p, `${persona(uId)?.corto || 'El médico'} comentó en «${a.titulo}»: ${t.slice(0, 120)}`, a.id, 'mencion'));
  estado.actividades = [...estado.actividades];
  guardar();
}

// ---------- Cuentas (Daily 4 dic): Cliente › Cuenta › Proyecto › Tarea ----------
// Las cuentas viven dentro del cliente (cliente.cuentas) y cada proyecto apunta a la suya (proyecto.cuenta).
// La sincronización con Notion conserva ambos campos. Una cuenta «prospecto» es una cuenta nueva que aún no ganamos:
// sus proyectos salen en Pipeline › Clientes actuales.
export const ESTADOS_CUENTA = [
  { id: 'activa', nombre: 'Activa' }, { id: 'prospecto', nombre: 'Prospecto' }, { id: 'pausa', nombre: 'En pausa' }, { id: 'sin_relacion', nombre: 'Sin relación activa' },
];
export const cuentasDe = (cid) => estado.clientes.find((c) => c.id === cid)?.cuentas || [];
export const cuentaDe = (p) => (p?.cuenta ? cuentasDe(p.cliente).find((k) => k.id === p.cuenta) || null : null);
export const puedeOrganizarCliente = (c, uId) => !!c && (esAdmin(uId) || mismaPersona(c.responsable, uId));
export function guardarCuentas(cid, cuentas, asignacion, uId) {
  const c = estado.clientes.find((x) => x.id === cid);
  if (!puedeOrganizarCliente(c, uId)) return { ok: false, motivo: 'Solo el Administrador o el responsable del cliente organizan sus cuentas.' };
  const limpias = cuentas.filter((k) => (k.nombre || '').trim()).map((k) => ({ id: k.id || uid('k'), nombre: k.nombre.trim().slice(0, 60), estado: k.estado || 'activa', responsable: k.responsable || null }));
  const ids = new Set(limpias.map((k) => k.id));
  Object.assign(c, { cuentas: limpias });
  estado.clientes = [...estado.clientes];
  let movidos = 0;
  estado.proyectos.forEach((p) => {
    if (p.cliente !== cid) return;
    const nueva = Object.prototype.hasOwnProperty.call(asignacion || {}, p.id) ? asignacion[p.id] : p.cuenta;
    const valida = nueva && ids.has(nueva) ? nueva : null;
    if ((p.cuenta || null) !== valida) { p.cuenta = valida; movidos++; }
  });
  estado.proyectos = [...estado.proyectos];
  evento(uId, `organizó las cuentas de ${c.nombre}`, { cliente: cid });
  guardar();
  return { ok: true, movidos };
}
// Propuesta inicial: cada programa (Programa padre en Notion) se vuelve una cuenta con sus unidades.
export function cuentasSugeridas(cid) {
  const ps = estado.proyectos.filter((p) => p.cliente === cid && !String(p.id).startsWith('g-'));
  const programas = ps.filter((p) => ps.some((u) => u.programa === p.id));
  const cuentas = programas.map((p) => ({ id: uid('k'), nombre: p.nombre, estado: p.fase === 'terminado' ? 'sin_relacion' : 'activa', responsable: p.responsable || null, de: p.id }));
  const asignacion = {};
  ps.forEach((p) => { const k = cuentas.find((x) => x.de === p.id || x.de === p.programa); if (k) asignacion[p.id] = k.id; });
  return { cuentas: cuentas.map(({ de, ...k }) => k), asignacion };
}

// Mover un proyecto (Daily 4 dic): a otro cliente, otra cuenta o dentro de otro proyecto. Sus tareas se van con él
// (cada una pasa por actualizar(), así su cliente también cambia en Notion). El cambio del proyecto en Notion lo hace el servidor.
export function moverProyectoLocal(pid, { cliente, cuenta, programa }, uId) {
  const p = estado.proyectos.find((x) => x.id === pid); if (!p) return { ok: false, motivo: 'No encontré el proyecto.' };
  const antes = p.cliente;
  Object.assign(p, { cliente, cuenta: cuenta || null, programa: programa || null });
  const hijos = estado.proyectos.filter((u) => u.programa === pid);
  hijos.forEach((u) => { if (u.cliente !== cliente) { u.cliente = cliente; u.cuenta = cuenta || null; } });
  estado.proyectos = [...estado.proyectos];
  const ids = new Set([pid, ...hijos.map((u) => u.id)]);
  let tareas = 0;
  if (antes !== cliente) estado.actividades.filter((a) => ids.has(a.proyecto) && a.cliente !== cliente).forEach((a) => { actualizar(a.id, { cliente }, uId); tareas++; });
  evento(uId, `movió «${p.nombre}»`, { cliente });
  guardar();
  return { ok: true, tareas };
}

// ---------- Tablero de operación (Daily 4 dic · equivalente a Strategic Operations de Notion) ----------
// Una sola fuente para los números y sus listas: cada indicador abre exactamente las tareas que cuenta.
const ultimoMovimiento = (a) => [a.creada, a.cerrada, ...(a.historial || []).map((h) => h.cuando)].filter(Boolean).sort().pop() || '';
export function huecosDe(a) {
  const h = [];
  if (!a.responsable || !estado.personas.some((p) => p.id === a.responsable)) h.push('responsable');
  if (a.sinFecha || !a.fecha) h.push('fecha');
  if (!a.proyecto || String(a.proyecto).startsWith('g-')) h.push('proyecto');
  if (!a.prioridad) h.push('prioridad');
  return h;
}
export function datosOperacion(uId, hoy = hoyISO()) {
  const todas = vigentes().filter((a) => a.cliente !== 'personal' && visiblePara(a, uId));
  const abiertas = todas.filter((a) => a.estatus !== 'hecho');
  const hace7 = sumarDias(hoy, -7), en7 = sumarDias(hoy, 7);
  const limite7 = new Date(Date.now() - 7 * DIA_MS).toISOString();
  return {
    activas: abiertas,
    vencidas: abiertas.filter((a) => !a.sinFecha && a.fecha < hoy),
    revision: abiertas.filter((a) => a.estatus === 'esperando'),
    estancadas: abiertas.filter((a) => ultimoMovimiento(a) < limite7),
    proximas: abiertas.filter((a) => !a.sinFecha && a.fecha >= hoy && a.fecha <= en7),
    cerradas: todas.filter((a) => a.estatus === 'hecho' && (a.entregaReal || (a.cerrada || '').slice(0, 10)) >= hace7),
    huecos: abiertas.filter((a) => huecosDe(a).length),
    alta: abiertas.filter((a) => a.prioridad === 'alta'),
  };
}

// Renombrar un proyecto (WhatsApp de Carlos, 4 dic). Si viene de Notion, la función colaborador cambia antes el título allá.
export function renombrarProyectoLocal(pid, nombre, uId) {
  const p = estado.proyectos.find((x) => x.id === pid); const n = String(nombre || '').trim();
  if (!p) return { ok: false, motivo: 'No encontré el proyecto.' };
  if (!n) return { ok: false, motivo: 'Escribe el nombre.' };
  if (!esAdmin(uId) && !mismaPersona(p.responsable, uId)) return { ok: false, motivo: 'Solo el Administrador o el responsable del proyecto lo renombran.' };
  const antes = p.nombre; p.nombre = n.slice(0, 200); p.nombreCompleto = p.nombre;
  evento(uId, `renombró «${antes}» como «${p.nombre}»`, { cliente: p.cliente });
  estado.proyectos = [...estado.proyectos]; guardar();
  return { ok: true };
}

// ---------- Aviso de tarea duplicada ----------
// Busca tareas abiertas del mismo cliente con un título igual o muy parecido, para avisar antes de crear otra.
const VACIAS_DUP = new Set(['para', 'con', 'del', 'las', 'los', 'una', 'uno', 'que', 'por', 'sus', 'mas', 'como', 'esta', 'este', 'sobre', 'entre', 'hacia']);
const palabrasDe = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ')
  .split(/\s+/).filter((w) => w.length > 2 && !VACIAS_DUP.has(w));
export function posiblesDuplicadas({ titulo, cliente }, excluirId) {
  const nuevas = palabrasDe(titulo);
  if (!nuevas.length) return [];
  const junta = nuevas.join(' ');
  return estado.actividades.filter((a) => {
    if (a.id === excluirId || a.archivada || a.estatus === 'hecho') return false;
    if (cliente && a.cliente !== cliente) return false;
    const otras = palabrasDe(a.titulo);
    if (!otras.length) return false;
    const otraJ = otras.join(' ');
    if (junta === otraJ || (junta.length > 8 && otraJ.includes(junta)) || (otraJ.length > 8 && junta.includes(otraJ))) return true;
    const s = new Set(otras); const comunes = [...new Set(nuevas)].filter((w) => s.has(w)).length;
    return comunes >= 2 && comunes / Math.min(new Set(nuevas).size, s.size) >= 0.7;
  }).slice(0, 4);
}

// ---------- Portal Studio (14 dic 2026) ----------
// Marcas: branding y perfiles por cliente. Recursos: lo que se genera o se sube, con su archivo en Storage.
export function guardarMarca(m, uId) {
  const lista = estado.studio_marcas || [];
  const nueva = { ...m, id: m.id || uid('mk'), actualizado: ahora(), por: uId, creado: m.creado || ahora() };
  const i = lista.findIndex((x) => x.id === nueva.id);
  estado.studio_marcas = i >= 0 ? lista.map((x, j) => (j === i ? nueva : x)) : [...lista, nueva];
  guardar();
  return nueva;
}
export function borrarMarca(id) { estado.studio_marcas = (estado.studio_marcas || []).filter((m) => m.id !== id); guardar(); }
export function nuevoIdStudio(p) { return uid(p); }
export function agregarRecurso(r, uId) {
  const nuevo = { ...r, id: r.id || uid('rc'), creado: ahora(), por: uId };
  estado.studio_recursos = [nuevo, ...(estado.studio_recursos || [])];
  guardar();
  return nuevo;
}
export function cambiarRecurso(id, cambios) { estado.studio_recursos = (estado.studio_recursos || []).map((r) => (r.id === id ? { ...r, ...cambios } : r)); guardar(); }
export function quitarRecurso(id) { estado.studio_recursos = (estado.studio_recursos || []).filter((r) => r.id !== id); guardar(); }
// Bloque 2 (Redes): piezas de la parrilla y encargos para el puente de Claude.
export function guardarStudio(col, d, uId) {
  const lista = estado[col] || [];
  const nuevo = { ...d, id: d.id || uid(col === 'studio_piezas' ? 'pz' : 'en'), creado: d.creado || ahora(), actualizado: ahora(), por: d.por || uId };
  const i = lista.findIndex((x) => x.id === nuevo.id);
  estado[col] = i >= 0 ? lista.map((x, j) => (j === i ? nuevo : x)) : [...lista, nuevo];
  guardar();
  return nuevo;
}
export function quitarStudio(col, id) { estado[col] = (estado[col] || []).filter((x) => x.id !== id); guardar(); }
export function avisoStudio(para, texto, ruta) {
  if (!para) return;
  estado.avisos = [{ id: uid('n'), para, cuando: ahora(), leido: false, tipo: 'studio', texto, ruta }, ...estado.avisos].slice(0, 60);
  guardar();
}

// ---------- Módulo CPG (30 dic 2026) ----------
// Lo ven Dirección (administradores), las personas del área CPG y a quien se le comparta el plan. Lo hace cumplir la base (visible_para).
export function accesoCpg(plan) {
  return conEspejos([...estado.personas.filter((p) => p.permiso === 'admin' || p.permiso === 'dueno').map((p) => p.id), ...miembrosArea('cpg').hoy, ...(plan?.acceso || []), plan?.aprueba, plan?.por, nube.yo]);
}
export const enAreaCpg = (uId) => esAdmin(uId) || miembrosArea('cpg').hoy.some((p) => mismaPersona(p, uId));
export function guardarCpg(col, d, uId) {
  if (!COL_CPG.has(col)) throw new Error('Colección de CPG desconocida: ' + col);
  const nuevo = { ...d, id: d.id || uid({ cpg_planes: 'pl', cpg_anuncios: 'ad', cpg_semanas: 'sm' }[col]), creado: d.creado || ahora(), actualizado: ahora(), por: d.por || uId };
  const lista = estado[col] || [];
  estado[col] = lista.some((x) => x.id === nuevo.id) ? lista.map((x) => (x.id === nuevo.id ? nuevo : x)) : [...lista, nuevo];
  guardar();
  return nuevo;
}
export function quitarCpg(col, id) { if (COL_CPG.has(col)) { estado[col] = estado[col].filter((x) => x.id !== id); guardar(); if (nube.activa && !soloLectura) guardarCpgLocal(); } }
// Al cambiar con quién se comparte, sus anuncios y semanas se vuelven a subir con el permiso nuevo.
export function compartirCpg(plan, acceso, uId) {
  const sello = ahora();
  ['cpg_anuncios', 'cpg_semanas'].forEach((col) => { estado[col] = estado[col].map((x) => (x.plan === plan.id ? { ...x, actualizado: sello } : x)); });
  return guardarCpg('cpg_planes', { ...plan, acceso }, uId);
}
export function avisoCpg(para, texto, ruta) {
  if (!para || nube.sinCPG) return; // sin la base, la otra persona todavía no lo puede abrir
  estado.avisos = [{ id: uid('n'), para, cuando: ahora(), leido: false, tipo: 'cpg', texto, ruta }, ...estado.avisos].slice(0, 60);
  guardar();
}
