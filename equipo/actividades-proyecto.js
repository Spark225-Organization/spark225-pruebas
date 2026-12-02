// Pestaña «Actividades» de la página del proyecto.
// Las tareas se agrupan como se pida (fase del plan, frente de trabajo, estatus, persona o prioridad),
// se ven en lista o en tablero y se filtran por persona o área. Fase y frente vienen de Notion
// («Fase del plan» y «Frente de trabajo»). Arriba va la ruta del plan: cada fase con su avance.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { hoyISO, ESTATUS, PRIORIDADES } from './datos.js?v=202612021900';
import { estatusVisible, prefsDe, guardarPrefs, areasVigentes } from './store.js?v=202612021900';
import { I, Anillo, Avatar, fechaRelativa } from './ui.js?v=202612021900';
import { Kanban, TarjetaBase } from './vistas-notion.js?v=202612021900';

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

export function ActividadesProyecto({ p, tareas, ctx, yo, per }) {
  const hoy = hoyISO();
  const guardado = prefsDe(yo).actProyecto || {};
  const conPlan = tareas.some((a) => a.fasePlan || a.frente);
  const [agrupar, setAgrupar] = useState(guardado.agrupar && (conPlan || !['fase', 'frente'].includes(guardado.agrupar)) ? guardado.agrupar : conPlan ? 'fase' : 'estatus');
  const [modo, setModo] = useState(guardado.modo || 'lista');
  const [persona, setPersona] = useState('');
  const [area, setArea] = useState('');
  const [fase, setFase] = useState('');
  const [hechas, setHechas] = useState(false);
  const guardar = (c) => guardarPrefs(yo, { actProyecto: { ...(prefsDe(yo).actProyecto || {}), ...c } });
  const elegirAgrupar = (v) => { setAgrupar(v); guardar({ agrupar: v }); };
  const elegirModo = (v) => { setModo(v); guardar({ modo: v }); };

  const areas = areasVigentes().filter((a) => (a.personas || []).length);
  const deArea = area && (areas.find((a) => a.id === area)?.personas || []);
  const gente = [...new Set(tareas.flatMap((a) => [a.responsable, ...(a.colaboradores || [])]).filter(Boolean))].map(per).filter(Boolean).sort((a, b) => (a.corto || '').localeCompare(b.corto || ''));
  const enPersona = (a, ids) => ids.includes(a.responsable) || (a.colaboradores || []).some((c) => ids.includes(c));

  // Filtros de persona y área (sin el de fase): la ruta del plan cuenta sobre esto.
  const base = tareas.filter((a) => (!persona || enPersona(a, [persona])) && (!deArea || enPersona(a, deArea)));
  const visibles = base.filter((a) => (hechas || a.estatus !== 'hecho') && (!fase || (a.fasePlan || SIN_FASE) === fase));

  // Grupos según «Ver por».
  const llave = llaveDe[agrupar];
  const mapa = new Map();
  visibles.forEach((a) => { const k = llave(a); mapa.set(k, [...(mapa.get(k) || []), a]); });
  let grupos = [...mapa.entries()].map(([k, lista]) => ({ k, lista }));
  const nombreDe = (k) => (agrupar === 'estatus' ? ESTATUS.find((e) => e.id === k)?.nombre || k
    : agrupar === 'persona' ? (k ? per(k)?.corto || per(k)?.nombre || k : 'Sin responsable')
    : agrupar === 'prioridad' ? (k ? PRI[k] || k : 'Sin prioridad') : k);
  if (agrupar === 'fase') grupos.sort((a, b) => ordenFase(a.k) - ordenFase(b.k));
  else if (agrupar === 'estatus') grupos.sort((a, b) => ESTATUS.findIndex((e) => e.id === a.k) - ESTATUS.findIndex((e) => e.id === b.k));
  else if (agrupar === 'prioridad') grupos.sort((a, b) => (PRIORIDADES.find((x) => x.id === a.k)?.orden ?? 9) - (PRIORIDADES.find((x) => x.id === b.k)?.orden ?? 9));
  else grupos.sort((a, b) => (a.k === '' || a.k === SIN_FRENTE) - (b.k === '' || b.k === SIN_FRENTE) || b.lista.length - a.lista.length || nombreDe(a.k).localeCompare(nombreDe(b.k)));
  // Avance de cada grupo con todas sus tareas (aunque se oculten las terminadas).
  const avance = (k) => { const todas = base.filter((a) => llave(a) === k && (!fase || (a.fasePlan || SIN_FASE) === fase)); return { total: todas.length, hechas: todas.filter((a) => a.estatus === 'hecho').length }; };

  // Lo que se lee junto a cada tarea: el otro eje del plan.
  const extra = (a) => (agrupar === 'fase' ? a.frente : agrupar === 'frente' ? a.fasePlan && corta(a.fasePlan) : a.frente || (a.fasePlan && corta(a.fasePlan)));
  const fechaDe = (a) => (a.sinFecha && a.estatus !== 'hecho' ? html`<span class="num cl-f tenue">Sin fecha</span>`
    : html`<span class=${'num cl-f' + (a.estatus !== 'hecho' && a.fecha < hoy ? ' rojo' : '')}>${fechaRelativa(a.estatus === 'hecho' && a.entregaReal ? a.entregaReal : a.fecha)}</span>`);
  const orden = (l) => [...l].sort((a, b) => (a.estatus === 'hecho') - (b.estatus === 'hecho') || (!!a.sinFecha) - (!!b.sinFecha) || (a.fecha || '').localeCompare(b.fecha || '') || (a.diaPlan ?? 999) - (b.diaPlan ?? 999));

  // Ruta del plan: solo si las tareas traen fase.
  const fases = [...new Set(base.map((a) => a.fasePlan || SIN_FASE))].sort((a, b) => ordenFase(a) - ordenFase(b));
  const ruta = conPlan && fases.some((f) => f !== SIN_FASE) && html`<ol class="ap-ruta" aria-label="Ruta del plan">${fases.map((f) => {
    const l = base.filter((a) => (a.fasePlan || SIN_FASE) === f);
    const h = l.filter((a) => a.estatus === 'hecho').length, sf = l.filter((a) => a.estatus !== 'hecho' && a.sinFecha).length;
    const pct = l.length ? Math.round((h / l.length) * 100) : 0;
    return html`<li key=${f}><button class=${'ap-paso' + (fase === f ? ' activo' : '') + (pct === 100 ? ' listo' : '')} aria-pressed=${fase === f} onClick=${() => setFase(fase === f ? '' : f)}
      title=${fase === f ? 'Quitar el filtro' : 'Ver solo esta fase'}>
      <span class="ap-paso-n">${/^\d/.test(f) ? f.match(/^\d+/)[0] : f === 'Completado previo al plan' ? '✓' : '?'}</span>
      <span class="ap-paso-t">${corta(f)}</span>
      <span class="ap-barra"><i style=${`width:${pct}%`}></i></span>
      <small>${h}/${l.length} hechas${sf ? ` · ${sf} sin fecha` : ''}</small></button></li>`;
  })}</ol>`;

  const barra = html`<div class="ap-barra-f">
    <div class="ap-ctrl"><span class="ap-et">Ver por</span><div class="segmentado chico" role="group" aria-label="Ver por">${AGRUPAR.filter((g) => conPlan || !['fase', 'frente'].includes(g.id)).map((g) => html`<button key=${g.id} aria-pressed=${agrupar === g.id} title=${g.ayuda} onClick=${() => elegirAgrupar(g.id)}>${g.nombre}</button>`)}</div></div>
    <div class="segmentado chico" role="group" aria-label="Cómo verlo">${[['lista', 'Lista', 'lista'], ['tablero', 'Tablero', 'columnas']].map(([k, t, ico]) => html`<button key=${k} aria-pressed=${modo === k} onClick=${() => elegirModo(k)}>${I(ico)}<span>${t}</span></button>`)}</div>
    <select class="control chico" aria-label="Persona" value=${persona} onChange=${(e) => setPersona(e.target.value)}><option value="">Todas las personas</option>${gente.map((g) => html`<option key=${g.id} value=${g.id}>${g.id === yo ? 'Yo' : g.corto || g.nombre}</option>`)}</select>
    ${areas.length > 1 && html`<select class="control chico" aria-label="Área" value=${area} onChange=${(e) => setArea(e.target.value)}><option value="">Todas las áreas</option>${areas.map((a) => html`<option key=${a.id} value=${a.id}>${a.nombre}</option>`)}</select>`}
    <label class="ls-hechas"><input type="checkbox" checked=${hechas} onChange=${() => setHechas(!hechas)} />Ver terminadas</label>
  </div>`;

  if (!tareas.length) return html`<div class="ls-vacia"><p>Este proyecto aún no tiene tareas.</p><button class="btn prim" onClick=${() => ctx.crear('tarea', { cliente: p.cliente, proyecto: p.id })}>Agregar tarea</button></div>`;

  const filtrosActivos = persona || area || fase;
  const vacio = html`<div class="ls-vacia"><p>${filtrosActivos ? 'Nada con estos filtros.' : 'Todo está terminado.'}</p>${filtrosActivos ? html`<button class="btn" onClick=${() => { setPersona(''); setArea(''); setFase(''); }}>Quitar filtros</button>` : !hechas && html`<button class="btn" onClick=${() => setHechas(true)}>Ver terminadas</button>`}</div>`;

  let cuerpo;
  if (!visibles.length) cuerpo = vacio;
  else if (modo === 'tablero') {
    cuerpo = html`<${Kanban} columnas=${grupos.map((g) => ({ id: g.k || 'sin', nombre: nombreDe(g.k), lista: orden(g.lista) }))}
      tarjeta=${(a) => html`<${TarjetaBase} key=${a.id} color=${a.estatus === 'hecho' ? 'var(--verde)' : a.prioridad === 'alta' ? 'var(--chispa)' : null} arriba=${extra(a)} titulo=${a.titulo} onClick=${() => ctx.abrir(a.id)}
        abajo=${html`<${Avatar} p=${per(a.responsable)} /><span>${per(a.responsable)?.corto || 'Sin responsable'}</span>${fechaDe(a)}`} />`} />`;
  } else {
    const muchas = visibles.length > 60;
    cuerpo = grupos.map((g, i) => {
      const av = avance(g.k), pct = av.total ? Math.round((av.hechas / av.total) * 100) : 0;
      const sf = g.lista.filter((a) => a.estatus !== 'hecho' && a.sinFecha).length;
      return html`<details key=${g.k || 'sin'} class="ap-grupo" open=${!muchas || i === 0 || !!fase}>
        <summary>${agrupar === 'estatus' ? html`<${Anillo} estatus=${g.k} />` : agrupar === 'persona' && g.k ? html`<${Avatar} p=${per(g.k)} />` : null}
          <b>${nombreDe(g.k)}</b><span class="num ap-n">${g.lista.length}</span>
          ${av.total > 0 && html`<span class="ap-barra" title=${`${av.hechas} de ${av.total} terminadas`}><i style=${`width:${pct}%`}></i></span><small class="tenue">${pct}%</small>`}
          ${sf ? html`<small class="ap-sf">${sf} sin fecha</small>` : null}</summary>
        <ul class="ca-lista">${orden(g.lista).map((a) => html`<li key=${a.id}><button onClick=${() => ctx.abrir(a.id)}>
          ${agrupar !== 'estatus' ? html`<${Anillo} estatus=${estatusVisible(a)} />` : null}
          <span class="cl-t">${a.titulo}</span>${extra(a) && html`<span class="ap-chip">${extra(a)}</span>`}
          ${a.prioridad && html`<span class=${'pri-txt pri-' + a.prioridad}>${PRI[a.prioridad]}</span>`}<${Avatar} p=${per(a.responsable)} />${fechaDe(a)}</button></li>`)}</ul>
      </details>`;
    });
  }

  return html`<div class="ap">${ruta}${barra}${cuerpo}</div>`;
}
