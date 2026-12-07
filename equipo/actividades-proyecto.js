// Pestaña «Actividades» de la página del proyecto.
// Las tareas se agrupan como se pida (fase del plan, frente de trabajo, estatus, persona o prioridad),
// se ven en lista o en tablero y se filtran por persona o área. Fase y frente vienen de Notion
// («Fase del plan» y «Frente de trabajo»). Arriba va la ruta del plan: cada fase con su avance.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { hoyISO, ESTATUS, PRIORIDADES } from './datos.js?v=202612061900';
import { estatusVisible, prefsDe, guardarPrefs, areasVigentes, actualizar, vigentes, opcionesPlan, recordarNombrePlan, crear, nuevaVacia, archivar, restaurar, cambiarEstatus, personasUnicas, fasesProyecto, fueraDeFase, rangoDeFase, textoRangoFase, dependenciasAbiertas, insumosPendientes, organizarFases, esperaAprobacion } from './store.js?v=202612061900';
import { OrganizarFases, rangoFase } from './fases-proyecto.js?v=202612061900';
import { colaborador } from './nube.js?v=202612061900';
import { puedeAdministrar } from './estado-cuenta.js?v=202612061900';
import { I, Anillo, Avatar, fechaRelativa } from './ui.js?v=202612061900';
import { TarjetaBase } from './vistas-notion.js?v=202612061900';

const PRI = Object.fromEntries(PRIORIDADES.map((p) => [p.id, p.nombre]));
const SIN_FASE = 'Sin fase';
const SIN_FRENTE = 'Sin frente';
// Orden de las fases: lo ya hecho primero, luego 0…5 y al final lo que falta definir.
const ordenFase = (f) => (f === 'Completado previo al plan' ? -1 : f === SIN_FASE ? 99 : f === 'Pendiente de definición' ? 98 : /^\d/.test(f) ? parseInt(f, 10) : 50);
const corta = (f) => f.replace(/^\d+\.\s*/, '');

const AGRUPAR = [
  { id: 'fase', nombre: 'Fase', ayuda: 'Por fase del plan: cada fase es un hito.' },
  { id: 'frente', nombre: 'Frente', ayuda: 'Por frente de trabajo: web, SEO, pauta, contenido, CRM…' },
  { id: 'estatus', nombre: 'Estatus', ayuda: 'Por iniciar, en curso, en revisión, en pausa y terminadas.' },
  { id: 'persona', nombre: 'Persona', ayuda: 'Por responsable.' },
  { id: 'prioridad', nombre: 'Prioridad', ayuda: 'Alta, media y baja.' },
];

const llaveDe = {
  fase: (a) => a.fasePlan || SIN_FASE,
  frente: (a) => a.frente || SIN_FRENTE,
  estatus: (a) => estatusVisible(a),
  persona: (a) => a.responsable || '',
  prioridad: (a) => a.prioridad || '',
};

// «Lo que necesita»: chip con lo que detiene a la tarea (tareas ligadas abiertas e insumos sin recibir).
function chipNecesita(a) {
  if (a.estatus === 'hecho') return null;
  if (esperaAprobacion(a)) return html`<span class="ap-necesita ap-aprobar" title="Terminada; espera la aprobación del Aprobador">Por aprobar</span>`;
  const d = dependenciasAbiertas(a), n = insumosPendientes(a);
  if (!d.length && !n.length) return null;
  const t = [d.length && `Espera ${d.length}`, n.length && `Necesita ${n.length}`].filter(Boolean).join(' · ');
  const det = [...d.map((x) => `Espera a «${x.titulo}»`), ...n.map((x) => `Necesita: ${x.texto}`)].join('\n');
  return html`<span class="ap-necesita" title=${det}>${t}</span>`;
}

export function ActividadesProyecto({ p, tareas, ctx, yo, per }) {
  const hoy = hoyISO();
  const guardado = prefsDe(yo).actProyecto || {};
  // Fases de este proyecto en su orden (las organiza el admin o el responsable); lo demás va al final.
  const fasesP = fasesProyecto(p.id);
  const posFase = new Map(fasesP.map((f, i) => [f.nombre, i]));
  const ordenF = (f) => (f === SIN_FASE ? 999 : posFase.has(f) ? posFase.get(f) : 500 + ordenFase(f));
  const puedeFases = puedeAdministrar(yo) || p.responsable === yo;
  const [verFases, setVerFases] = useState(false);
  const [renF, setRenF] = useState(null); // fase que se está renombrando aquí mismo
  const conPlan = fasesP.length > 0 || tareas.some((a) => a.fasePlan || a.frente);
  const [agrupar, setAgrupar] = useState(guardado.agrupar && (conPlan || !['fase', 'frente'].includes(guardado.agrupar)) ? guardado.agrupar : conPlan ? 'fase' : 'estatus');
  const [modo, setModo] = useState(guardado.modo || 'lista');
  const [persona, setPersona] = useState('');
  const [area, setArea] = useState('');
  const [fase, setFase] = useState('');
  const [hechas, setHechas] = useState(false);
  const [prio, setPrio] = useState('');
  const [q, setQ] = useState('');
  const [ordenT, setOrdenT] = useState(guardado.orden || 'vencimiento');
  const [sobre, setSobre] = useState(null);
  // Selección para acciones en bloque, renombrar en la fila y alta rápida dentro de cada grupo (2 dic).
  const [sel, setSel] = useState(() => new Set());
  const [editando, setEditando] = useState(null);
  const [nueva, setNueva] = useState({});
  // Una tarea creada mientras ves el proyecto abre su grupo, para que se vea que sí quedó guardada.
  const [desde] = useState(() => new Date().toISOString());
  const guardar = (c) => guardarPrefs(yo, { actProyecto: { ...(prefsDe(yo).actProyecto || {}), ...c } });
  const elegirAgrupar = (v) => { setAgrupar(v); guardar({ agrupar: v }); };
  // Kanban por defecto con los estados de Master Tasks (spec 2 dic); se puede cambiar con «Ver por».
  const elegirModo = (v) => { setModo(v); guardar({ modo: v }); if (v === 'tablero' && !guardado.kanbanVisto) { setAgrupar('estatus'); guardar({ modo: v, agrupar: 'estatus', kanbanVisto: true }); } };

  const areas = areasVigentes().filter((a) => (a.personas || []).length);
  const deArea = area && (areas.find((a) => a.id === area)?.personas || []);
  const gente = [...new Set(tareas.flatMap((a) => [a.responsable, ...(a.colaboradores || [])]).filter(Boolean))].map(per).filter(Boolean).sort((a, b) => (a.corto || '').localeCompare(b.corto || ''));
  const porAsignar = tareas.filter((a) => !a.responsable && a.estatus !== 'hecho').length;
  const enPersona = (a, ids) => ids.includes(a.responsable) || (a.colaboradores || []).some((c) => ids.includes(c));

  // Filtros de persona y área (sin el de fase): la ruta del plan cuenta sobre esto.
  // Buscador: título, notas y nombre de quien la tiene, sin importar acentos ni mayúsculas.
  const plano = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const palabras = plano(q).split(/\s+/).filter(Boolean);
  const coincide = (a) => { if (!palabras.length) return true; const txt = plano([a.titulo, a.notas, ...[a.responsable, ...(a.colaboradores || [])].map((id) => per(id)?.nombre)].join(' ')); return palabras.every((w) => txt.includes(w)); };
  const base = tareas.filter((a) => coincide(a) && (!persona || (persona === '__nadie' ? !a.responsable : enPersona(a, [persona]))) && (!deArea || enPersona(a, deArea)) && (!prio || (prio === 'sin' ? !a.prioridad : a.prioridad === prio)));
  const visibles = base.filter((a) => (hechas || palabras.length || a.estatus !== 'hecho') && (!fase || (a.fasePlan || SIN_FASE) === fase));

  // Grupos según «Ver por».
  const llave = llaveDe[agrupar];
  const mapa = new Map();
  visibles.forEach((a) => { const k = llave(a); mapa.set(k, [...(mapa.get(k) || []), a]); });
  // Por fase, también salen las fases del proyecto que aún no tienen tareas (para agregarles).
  if (agrupar === 'fase' && !fase && !palabras.length) fasesP.forEach((f) => { if (!mapa.has(f.nombre)) mapa.set(f.nombre, []); });
  let grupos = [...mapa.entries()].map(([k, lista]) => ({ k, lista }));
  const nombreDe = (k) => (agrupar === 'estatus' ? ESTATUS.find((e) => e.id === k)?.nombre || k
    : agrupar === 'persona' ? (k ? per(k)?.corto || per(k)?.nombre || k : 'Por asignar')
    : agrupar === 'prioridad' ? (k ? PRI[k] || k : 'Sin prioridad') : k);
  if (agrupar === 'fase') grupos.sort((a, b) => ordenF(a.k) - ordenF(b.k));
  else if (agrupar === 'estatus') grupos.sort((a, b) => ESTATUS.findIndex((e) => e.id === a.k) - ESTATUS.findIndex((e) => e.id === b.k));
  else if (agrupar === 'prioridad') grupos.sort((a, b) => (PRIORIDADES.find((x) => x.id === a.k)?.orden ?? 9) - (PRIORIDADES.find((x) => x.id === b.k)?.orden ?? 9));
  else grupos.sort((a, b) => (a.k === '' || a.k === SIN_FRENTE) - (b.k === '' || b.k === SIN_FRENTE) || b.lista.length - a.lista.length || nombreDe(a.k).localeCompare(nombreDe(b.k)));
  // Avance de cada grupo con todas sus tareas (aunque se oculten las terminadas).
  const avance = (k) => { const todas = base.filter((a) => llave(a) === k && (!fase || (a.fasePlan || SIN_FASE) === fase)); return { total: todas.length, hechas: todas.filter((a) => a.estatus === 'hecho').length }; };

  // Lo que se lee junto a cada tarea: el otro eje del plan.
  const extra = (a) => (agrupar === 'fase' ? a.frente : agrupar === 'frente' ? a.fasePlan && corta(a.fasePlan) : a.frente || (a.fasePlan && corta(a.fasePlan)));
  const fechaDe = (a) => (a.sinFecha && a.estatus !== 'hecho' ? html`<span class="num cl-f tenue">Sin fecha</span>`
    : html`<span class=${'num cl-f' + (a.estatus !== 'hecho' && a.fecha < hoy ? ' rojo' : '')}>${fechaRelativa(a.estatus === 'hecho' && a.entregaReal ? a.entregaReal : a.fecha)}</span>`);
  const PRI_O = { alta: 0, media: 1, baja: 2 };
  const nomR = (a) => per(a.responsable)?.corto || 'zz';
  const orden = (l) => [...l].sort((a, b) => (a.estatus === 'hecho') - (b.estatus === 'hecho')
    || (ordenT === 'prioridad' ? (PRI_O[a.prioridad] ?? 9) - (PRI_O[b.prioridad] ?? 9) : ordenT === 'responsable' ? nomR(a).localeCompare(nomR(b)) : 0)
    || (!!a.sinFecha) - (!!b.sinFecha) || (a.fecha || '').localeCompare(b.fecha || '') || (a.diaPlan ?? 999) - (b.diaPlan ?? 999));

  // Ruta del plan: solo si las tareas traen fase.
  const fases = [...new Set([...fasesP.map((f) => f.nombre), ...base.map((a) => a.fasePlan || SIN_FASE)])].filter((f) => f !== SIN_FASE || base.some((a) => !a.fasePlan)).sort((a, b) => ordenF(a) - ordenF(b));
  const botonFases = puedeFases && html`<span class="ap-org-cab"><small class="tenue">Arrastra las fases para ordenarlas · lápiz para renombrar</small>
    <button class="btn chico ap-org" onClick=${() => setVerFases(true)}>${I('ajustes')}Editar fases y fechas</button></span>`;
  // Fases editadas aquí mismo (3 dic): renombrar con el lápiz y ordenar arrastrando (ruta o encabezados). Solo en este proyecto.
  const aplicarFases = (orden, renombre = {}) => {
    const filas = orden.map((f) => ({ nombre: renombre[f.nombre] || f.nombre, orig: f.nombre, inicio: f.inicio, fin: f.fin }));
    const { movidas } = organizarFases(p.id, filas, [], yo);
    return movidas;
  };
  const moverFase = (de, a) => {
    const i = fasesP.findIndex((f) => f.nombre === de), j = fasesP.findIndex((f) => f.nombre === a);
    if (i < 0 || j < 0 || i === j) return;
    const l = [...fasesP]; const [x] = l.splice(i, 1); l.splice(j, 0, x);
    aplicarFases(l); ctx.toast(`«${de}» ahora va en el paso ${j + 1}`);
  };
  const renombrarFase = (de, nuevo) => {
    setRenF(null);
    const v = (nuevo || '').trim(); if (!v || v === de) return;
    if (fasesP.some((f) => f.nombre !== de && f.nombre.toLowerCase() === v.toLowerCase())) return ctx.toast(`Ya hay una fase «${v}» en este proyecto.`);
    const n = aplicarFases(fasesP, { [de]: v });
    if (fase === de) setFase(v);
    ctx.toast(`Listo: la fase se llama «${v}»${n ? ` (${n} ${n === 1 ? 'tarea' : 'tareas'}, también en Notion)` : ''}.`);
  };
  const faseMovible = (f) => puedeFases && posFase.has(f);
  const arrastreFase = (f) => (faseMovible(f) ? { draggable: true, onDragStart: (e) => { e.stopPropagation(); e.dataTransfer.setData('text/plain', 'fase:' + f); e.dataTransfer.effectAllowed = 'move'; } } : {});
  const ruta = conPlan && fases.some((f) => f !== SIN_FASE) && html`<ol class="ap-ruta" aria-label="Ruta del plan">${fases.map((f) => {
    const l = base.filter((a) => (a.fasePlan || SIN_FASE) === f);
    const h = l.filter((a) => a.estatus === 'hecho').length, sf = l.filter((a) => a.estatus !== 'hecho' && a.sinFecha).length;
    const pct = l.length ? Math.round((h / l.length) * 100) : 0;
    return html`<li key=${f} ...${arrastreFase(f)} onDragOver=${(e) => faseMovible(f) && e.preventDefault()}
      onDrop=${(e) => { const d = e.dataTransfer.getData('text/plain'); if (d.startsWith('fase:') && faseMovible(f)) { e.preventDefault(); moverFase(d.slice(5), f); } }}><button class=${'ap-paso' + (fase === f ? ' activo' : '') + (pct === 100 ? ' listo' : '')} aria-pressed=${fase === f} onClick=${() => setFase(fase === f ? '' : f)}
      title=${fase === f ? 'Quitar el filtro' : 'Ver solo esta fase'}>
      <span class="ap-paso-n">${f === 'Completado previo al plan' ? '✓' : posFase.has(f) ? posFase.get(f) + 1 : '?'}</span>
      <span class="ap-paso-t">${corta(f)}</span>${rangoFase(fasesP[posFase.get(f)]) && html`<span class="ap-paso-r num">${rangoFase(fasesP[posFase.get(f)])}</span>`}
      <span class="ap-barra"><i style=${`width:${pct}%`}></i></span>
      <small>${h}/${l.length} hechas${sf ? ` · ${sf} sin fecha` : ''}</small></button></li>`;
  })}</ol>`;

  const barra = html`<div class="ap-barra-f">
    <label class="ap-buscar">${I('buscar')}<input type="search" placeholder="Buscar tarea, nota o persona" aria-label="Buscar en las tareas del proyecto" value=${q}
      onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => e.key === 'Escape' && setQ('')} />${q && html`<small class="tenue">${visibles.length} ${visibles.length === 1 ? 'tarea' : 'tareas'}</small>`}</label>
    <div class="ap-ctrl"><span class="ap-et">Ver por</span><div class="segmentado chico" role="group" aria-label="Ver por">${AGRUPAR.filter((g) => conPlan || !['fase', 'frente'].includes(g.id)).map((g) => html`<button key=${g.id} aria-pressed=${agrupar === g.id} title=${g.ayuda} onClick=${() => elegirAgrupar(g.id)}>${g.nombre}</button>`)}</div></div>
    <div class="segmentado chico" role="group" aria-label="Cómo verlo">${[['lista', 'Lista', 'lista'], ['tablero', 'Kanban', 'columnas']].map(([k, t, ico]) => html`<button key=${k} aria-pressed=${modo === k} onClick=${() => elegirModo(k)}>${I(ico)}<span>${t}</span></button>`)}</div>
    <select class="control chico" aria-label="Persona" value=${persona} onChange=${(e) => setPersona(e.target.value)}><option value="">Todas las personas</option>${porAsignar > 0 && html`<option value="__nadie">Por asignar (${porAsignar})</option>`}${gente.map((g) => html`<option key=${g.id} value=${g.id}>${g.id === yo ? 'Yo' : g.corto || g.nombre}</option>`)}</select>
    ${areas.length > 1 && html`<select class="control chico" aria-label="Área" value=${area} onChange=${(e) => setArea(e.target.value)}><option value="">Todas las áreas</option>${areas.map((a) => html`<option key=${a.id} value=${a.id}>${a.nombre}</option>`)}</select>`}
    <select class="control chico" aria-label="Prioridad" value=${prio} onChange=${(e) => setPrio(e.target.value)}><option value="">Todas las prioridades</option><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option><option value="sin">Sin prioridad</option></select>
    <select class="control chico" aria-label="Orden" value=${ordenT} onChange=${(e) => { setOrdenT(e.target.value); guardar({ orden: e.target.value }); }}><option value="vencimiento">Orden: Vencimiento</option><option value="prioridad">Orden: Prioridad</option><option value="responsable">Orden: Responsable</option></select>
    <label class="ls-hechas"><input type="checkbox" checked=${hechas} onChange=${() => setHechas(!hechas)} />Ver terminadas</label>
  </div>`;

  if (!tareas.length) return html`<div class="ls-vacia"><p>Este proyecto aún no tiene tareas.</p><button class="btn prim" onClick=${() => ctx.crear('tarea', { cliente: p.cliente, proyecto: p.id })}>Agregar tarea</button></div>`;

  const filtrosActivos = q || persona || area || fase || prio;
  const vacio = html`<div class="ls-vacia"><p>${q ? `Ninguna tarea coincide con «${q}».` : filtrosActivos ? 'Nada con estos filtros.' : 'Todo está terminado.'}</p>${filtrosActivos ? html`<button class="btn" onClick=${() => { setQ(''); setPersona(''); setArea(''); setFase(''); setPrio(''); }}>Quitar filtros</button>` : !hechas && html`<button class="btn" onClick=${() => setHechas(true)}>Ver terminadas</button>`}</div>`;

  // Mover una tarea a otro grupo (arrastrando): cambia la fase, el frente, el estatus, el responsable o la prioridad. Se guarda también en Notion.
  const CAMPO = { fase: 'fasePlan', frente: 'frente', estatus: 'estatus', persona: 'responsable', prioridad: 'prioridad' };
  const valorDe = (k) => (k === SIN_FASE || k === SIN_FRENTE || k === '' ? null : k);
  const mover = (id, k) => {
    const a = tareas.find((x) => x.id === id); if (!a) return;
    const campo = CAMPO[agrupar], v = valorDe(k);
    if ((a[campo] ?? null) === v || (agrupar === 'estatus' && estatusVisible(a) === k)) return;
    if (agrupar === 'persona' && !v) return ctx.toast('Una tarea siempre tiene responsable.');
    actualizar(id, { [campo]: v }, yo);
    ctx.toast(`«${a.titulo}» pasó a ${nombreDe(k)}`);
  };
  const zona = (k) => ({ onDragOver: (e) => { e.preventDefault(); if (sobre !== k) setSobre(k); }, onDragLeave: () => setSobre(null),
    onDrop: (e) => { e.preventDefault(); setSobre(null); const id = e.dataTransfer.getData('text/plain'); if (id?.startsWith('fase:')) { if (agrupar === 'fase' && faseMovible(k)) moverFase(id.slice(5), k); return; } if (id) mover(id, k); } });
  const arrastrable = (a) => ({ draggable: true, onDragStart: (e) => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move'; } });
  // Cambiar el nombre de una fase o frente: en TODA la Master Task Database y en el Portal. Solo el Administrador.
  // Las fases se renombran en «Organizar fases» (solo en este proyecto); el lápiz queda para los frentes.
  const renombrable = (k) => puedeAdministrar(yo) && agrupar === 'frente' && k && k !== SIN_FRENTE;
  const renombrar = async (k, e) => {
    e?.preventDefault(); e?.stopPropagation();
    const campo = CAMPO[agrupar], tipo = agrupar === 'fase' ? 'la fase' : 'el frente';
    const a = prompt(`Nuevo nombre para ${tipo} «${k}».\nCambia en todos los proyectos, en el Portal y en Notion.`, k);
    if (!a || !a.trim() || a.trim() === k) return;
    ctx.toast('Cambiando el nombre en Notion…');
    const r = await colaborador('renombrar_opcion', { campo, de: k, a: a.trim() }).catch((x) => ({ ok: false, error: x.message }));
    if (!r?.ok) return ctx.toast(r?.error || 'No se pudo cambiar el nombre.');
    recordarNombrePlan(campo, k, a.trim());
    if (fase === k) setFase(a.trim());
    ctx.toast(`Listo: «${k}» ahora se llama «${a.trim()}» (${r.tareas} ${r.tareas === 1 ? 'tarea' : 'tareas'}).`);
  };
  const lapizFase = (k) => agrupar === 'fase' && faseMovible(k) && html`<button class="ap-renom" title="Cambiar el nombre de esta fase (solo en este proyecto)" aria-label=${`Cambiar el nombre de la fase ${k}`} onClick=${(e) => { e.preventDefault(); e.stopPropagation(); setRenF(k); }}>${I('editar')}</button>`;
  const lapiz = (k) => lapizFase(k) || renombrable(k) && html`<button class="ap-renom" title="Cambiar el nombre en todos los proyectos" aria-label=${`Cambiar el nombre de ${k}`} onClick=${(e) => renombrar(k, e)}>${I('editar')}</button>`;

  const marcar = (id) => setSel((x) => { const n = new Set(x); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const renombrarTarea = (a, t) => { setEditando(null); const v = (t || '').trim(); if (v && v !== a.titulo) { actualizar(a.id, { titulo: v }, yo); ctx.toast('Nombre cambiado'); } };
  // Alta rápida: la tarea nace dentro del grupo (fase, frente, estatus, persona o prioridad), en este proyecto y sin fecha.
  const crearEn = (k, titulo) => {
    const t = (titulo || '').trim(); if (!t) return;
    const campo = CAMPO[agrupar], v = valorDe(k);
    const extra = { titulo: t, cliente: p.cliente, proyecto: p.id, sinFecha: true, esfuerzo: 'S', prioridad: agrupar === 'prioridad' ? v : 'media' };
    if (agrupar === 'fase' || agrupar === 'frente') extra[campo] = v;
    if (agrupar === 'fase' && !v) extra.fasePlan = null;
    if (agrupar === 'estatus' && v) extra.estatus = v;
    const a = crear(nuevaVacia(agrupar === 'persona' && v ? v : yo, extra), yo);
    setNueva((x) => ({ ...x, [k || '_']: '' }));
    ctx.toast(`Tarea creada en ${nombreDe(k)}`);
    return a;
  };
  const altaRapida = (k) => html`<form class="ap-alta" onSubmit=${(e) => { e.preventDefault(); crearEn(k, nueva[k || '_']); }}>
    ${I('mas')}<input class="control sutil" placeholder=${`Agregar tarea en ${nombreDe(k)}`} value=${nueva[k || '_'] || ''} onInput=${(e) => setNueva((x) => ({ ...x, [k || '_']: e.target.value }))} aria-label=${`Agregar tarea en ${nombreDe(k)}`} />
    ${(nueva[k || '_'] || '').trim() && html`<button class="btn chico prim">Agregar</button>`}</form>`;
  // Barra de acciones en bloque.
  const elegidas = tareas.filter((a) => sel.has(a.id));
  const enBloque = (f, msj) => { elegidas.forEach(f); ctx.toast(msj); };
  const bloque = elegidas.length > 0 && html`<div class="ap-bloque" role="toolbar" aria-label="Acciones con las tareas seleccionadas">
    <b>${elegidas.length} ${elegidas.length === 1 ? 'seleccionada' : 'seleccionadas'}</b>
    ${conPlan && html`<select class="control chico" value="" onChange=${(e) => { const v = e.target.value; if (!v) return; enBloque((a) => actualizar(a.id, { fasePlan: v === '-' ? null : v }, yo), `Movidas a ${v === '-' ? 'Sin fase' : v}`); e.target.value = ''; }}>
      <option value="">Mover a fase…</option>${fasesP.map((f) => f.nombre).map((f) => html`<option key=${f} value=${f}>${f}</option>`)}<option value="-">Sin fase</option></select>`}
    <select class="control chico" value="" onChange=${(e) => { const v = e.target.value; if (!v) return; enBloque((a) => actualizar(a.id, { responsable: v, colaboradores: (a.colaboradores || []).filter((x) => x !== v) }, yo), `Asignadas a ${per(v)?.corto}`); e.target.value = ''; }}>
      <option value="">Asignar a…</option>${personasUnicas(yo).map((x) => html`<option key=${x.id} value=${x.id}>${x.corto}</option>`)}</select>
    <select class="control chico" value="" onChange=${(e) => { const v = e.target.value; if (!v) return; let fallo = 0; elegidas.forEach((a) => { const r = cambiarEstatus(a.id, v, yo); if (!r.ok) fallo++; }); ctx.toast(fallo ? `${fallo} no se pudieron cambiar (En pausa pide motivo: hazlo una por una)` : 'Estatus cambiado'); e.target.value = ''; }}>
      <option value="">Estatus…</option>${ESTATUS.filter((x) => x.id !== 'bloqueado').map((x) => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}</select>
    <select class="control chico" value="" onChange=${(e) => { const v = e.target.value; if (!v) return; enBloque((a) => actualizar(a.id, { prioridad: v === '-' ? null : v }, yo), 'Prioridad cambiada'); e.target.value = ''; }}>
      <option value="">Prioridad…</option>${PRIORIDADES.map((x) => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}<option value="-">Sin prioridad</option></select>
    <button class="btn chico peligro" onClick=${() => { if (!confirm(`¿Mandar ${elegidas.length} ${elegidas.length === 1 ? 'tarea' : 'tareas'} a la papelera? Se pueden recuperar desde la papelera, y en Notion quedan archivadas.`)) return; const ids = elegidas.map((a) => a.id); ids.forEach((id) => archivar(id, yo)); setSel(new Set()); ctx.toast(`${ids.length} ${ids.length === 1 ? 'tarea enviada' : 'tareas enviadas'} a la papelera`); }}>${I('basura')}Papelera</button>
    <button class="enlace" onClick=${() => setSel(new Set())}>Quitar selección</button>
  </div>`;
  const todasDe = (l) => l.every((a) => sel.has(a.id));
  const marcarGrupo = (l) => setSel((x) => { const n = new Set(x); const todas = l.every((a) => n.has(a.id)); l.forEach((a) => (todas ? n.delete(a.id) : n.add(a.id))); return n; });

  let cuerpo;
  if (!visibles.length) cuerpo = vacio;
  else if (modo === 'tablero') {
    // Columnas: las que tienen tareas y, para fase y frente, también las vacías (para poder mover tareas ahí).
    const op = opcionesPlan();
    const extras = agrupar === 'fase' ? [...fasesP.map((f) => f.nombre), SIN_FASE] : agrupar === 'frente' ? [...op.frentes, SIN_FRENTE] : agrupar === 'estatus' ? ESTATUS.filter((e) => hechas || e.id !== 'hecho').map((e) => e.id) : agrupar === 'prioridad' ? [...PRIORIDADES.map((x) => x.id), ''] : [];
    const llaves = [...new Set([...grupos.map((g) => g.k), ...(fase && agrupar === 'fase' ? [] : extras)])];
    const cols = (agrupar === 'fase' ? llaves.sort((a, b) => ordenF(a) - ordenF(b)) : llaves).map((k) => ({ k, lista: orden(grupos.find((g) => g.k === k)?.lista || []) }));
    cuerpo = html`<div class="pipe-cols vn-kanban ap-tablero" style=${`--n:${cols.length}`}>${cols.map((c) => html`<section key=${c.k || 'sin'} class=${'pipe-col' + (sobre === c.k ? ' sobre' : '')} ...${zona(c.k)}>
      <h3><span class="vn-col-t">${nombreDe(c.k)}</span><span class="num">${c.lista.length}</span>${lapiz(c.k)}</h3>
      <div class="pc-lista">${c.lista.length ? c.lista.map((a) => html`<div key=${a.id} class="ap-arr" ...${arrastrable(a)}><${TarjetaBase} color=${a.estatus === 'hecho' ? 'var(--verde)' : a.prioridad === 'alta' ? 'var(--chispa)' : null} arriba=${extra(a)} titulo=${a.titulo} onClick=${() => ctx.abrir(a.id)}
        abajo=${html`<${Avatar} p=${per(a.responsable)} /><span>${per(a.responsable)?.corto || 'Por asignar'}</span>${fechaDe(a)}`} /></div>`) : html`<div class="pc-vacia">Arrastra tareas aquí</div>`}</div>
      ${altaRapida(c.k)}
    </section>`)}</div>`;
  } else {
    const muchas = visibles.length > 60;
    cuerpo = grupos.map((g, i) => {
      const av = avance(g.k), pct = av.total ? Math.round((av.hechas / av.total) * 100) : 0;
      const sf = g.lista.filter((a) => a.estatus !== 'hecho' && a.sinFecha).length;
      // Fechas por fase: rango de la fase y cuántas tareas abiertas quedan fuera de él.
      const rg = agrupar === 'fase' && g.k ? rangoDeFase(p.id, g.k) : null;
      const nf = rg ? g.lista.filter((a) => a.estatus !== 'hecho' && fueraDeFase(a)).length : 0;
      return html`<details key=${g.k || 'sin'} class=${'ap-grupo' + (sobre === g.k ? ' sobre' : '')} open=${!muchas || i === 0 || !!fase || g.lista.some((a) => (a.creada || '') > desde)} ...${zona(g.k)}>
        <summary>${agrupar === 'estatus' ? html`<${Anillo} estatus=${g.k} />` : agrupar === 'persona' && g.k ? html`<${Avatar} p=${per(g.k)} />` : null}
          <input type="checkbox" class="ap-check" checked=${todasDe(g.lista)} onClick=${(e) => e.stopPropagation()} onChange=${() => marcarGrupo(g.lista)} aria-label=${`Seleccionar todas las de ${nombreDe(g.k)}`} />
          ${renF && renF === g.k ? html`<input class="control chico ap-renfase" autofocus value=${g.k} aria-label="Nuevo nombre de la fase"
              onClick=${(e) => { e.preventDefault(); e.stopPropagation(); }} onKeyDown=${(e) => { if (e.key === ' ') e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); renombrarFase(g.k, e.target.value); } if (e.key === 'Escape') { e.preventDefault(); setRenF(null); } }}
              onBlur=${(e) => renombrarFase(g.k, e.target.value)} />`
            : html`<b ...${agrupar === 'fase' ? arrastreFase(g.k) : {}} class=${agrupar === 'fase' && faseMovible(g.k) ? 'ap-fase-asa' : ''} title=${agrupar === 'fase' && faseMovible(g.k) ? 'Arrastra para cambiar el orden' : ''}>${nombreDe(g.k)}</b>${lapiz(g.k)}`}<span class="num ap-n">${g.lista.length}</span>
          ${av.total > 0 && html`<span class="ap-barra" title=${`${av.hechas} de ${av.total} terminadas`}><i style=${`width:${pct}%`}></i></span><small class="tenue">${pct}%</small>`}
          ${sf ? html`<small class="ap-sf">${sf} sin fecha</small>` : null}
          ${rg && html`<small class="tenue num">${textoRangoFase(rg)}</small>`}${nf ? html`<small class="ap-fuera">${nf} fuera de fechas</small>` : null}</summary>
        <ul class="ca-lista">${orden(g.lista).map((a) => html`<li key=${a.id} class=${'ap-fila' + (sel.has(a.id) ? ' sel' : '')} ...${editando === a.id ? {} : arrastrable(a)}>
          <input type="checkbox" class="ap-check" checked=${sel.has(a.id)} onChange=${() => marcar(a.id)} aria-label=${`Seleccionar «${a.titulo}»`} />
          ${editando === a.id
            ? html`<input class="control ap-renombrar" value=${a.titulo} autofocus onKeyDown=${(e) => { if (e.key === 'Enter') renombrarTarea(a, e.target.value); if (e.key === 'Escape') setEditando(null); }} onBlur=${(e) => renombrarTarea(a, e.target.value)} aria-label="Nuevo nombre de la tarea" />`
            : html`<button class="ap-abrir" onClick=${() => ctx.abrir(a.id)}>
              ${agrupar !== 'estatus' ? html`<${Anillo} estatus=${estatusVisible(a)} />` : null}
              <span class="cl-t">${a.titulo}</span>${extra(a) && html`<span class="ap-chip">${extra(a)}</span>`}
              ${a.prioridad && html`<span class=${'pri-txt pri-' + a.prioridad}>${PRI[a.prioridad]}</span>`}<${Avatar} p=${per(a.responsable)} />${fechaDe(a)}${a.estatus !== 'hecho' && fueraDeFase(a) && html`<span class="ap-fuera" title=${fueraDeFase(a)}>Fuera de la fase</span>`}${chipNecesita(a)}</button>
              <button class="ap-lapiz" title="Cambiar el nombre aquí mismo" aria-label=${`Cambiar el nombre de «${a.titulo}»`} onClick=${() => setEditando(a.id)}>${I('editar')}</button>`}
        </li>`)}</ul>
        ${altaRapida(g.k)}
      </details>`;
    });
  }

  return html`<div class="ap">${(ruta || botonFases) && html`<div class="ap-ruta-cab">${botonFases}</div>`}${ruta}${barra}${cuerpo}${bloque}
    ${verFases && html`<${OrganizarFases} p=${p} yo=${yo} toast=${ctx.toast} cerrar=${() => setVerFases(false)} />`}</div>`;
}
