// Fase 4 del rediseño (spec 28–29 nov): Clientes (lista y detalle), Proyectos internos y Pipeline de pre-venta.
// Jerarquía que manda: Cliente › Programa › Unidad / subproyecto › Tarea › Responsable.
// Sin cifras financieras de Spark225 en ninguna de estas pantallas.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar, fechaRelativa, LogoCliente, Migas, haceCuanto } from './ui.js?v=202612111100';
import { hoyISO, sumarDias } from './datos.js?v=202612111100';
import { vigentes, participa, visiblePara, prefsDe, guardarPrefs, cumplimiento, etapaCliente, semaforoCliente, semaforoProyecto, saludProyecto,
  SEMAFORO, mismaPersona, personasUnicas, esAdmin, porDecidir, tipoEfectivo, acuerdoPendiente, minutaDuplicada } from './store.js?v=202612111100';
import { FilaMT, Kanban, HojaMT } from './mi-trabajo.js?v=202612111100';
import { MenuEstado, ElegirResponsable, LogoEditable } from './estado-cuenta.js?v=202612111100';
import { ProyectosDeCliente } from './proyectos-carpetas.js?v=202612111100';

const NOTION_PROYECTOS = 'https://app.notion.com/p/5089f8b5edf8442e965575cc50322587';
const ETAPAS = [
  { id: 'activo', nombre: 'Activos' }, { id: 'potencial', nombre: 'Potenciales' }, { id: 'pausado', nombre: 'Pausados' }, { id: 'terminado', nombre: 'Terminados' }, { id: 'interna', nombre: 'Cuentas internas' }, { id: 'archivado', nombre: 'Archivados' },
];
const ORDEN = { riesgo: 0, espera: 1, atencion: 2, control: 3 };
const mesCorto = (iso) => new Intl.DateTimeFormat('es-MX', { month: 'short' }).format(new Date(iso + (iso.length === 7 ? '-15' : '') + 'T12:00:00')).replace('.', '');
const esGeneral = (p) => String(p.id).startsWith('g-');
const vivasDe = (filtro) => vigentes().filter((a) => a.estatus !== 'hecho' && filtro(a));
const vencida = (a, hoy) => !a.sinFecha && a.fecha < hoy;

// Un cliente que en realidad es una unidad de otro (p. ej. la página vieja de una unidad) no aparece como cliente aparte.
export function esUnidadDeOtro(c, db) { return db.proyectos.some((p) => p.cliente !== c.id && !esGeneral(p) && ((p.nombre || '').toLowerCase() === (c.nombre || '').toLowerCase() || (p.nombreCompleto || '').toLowerCase() === (c.nombre || '').toLowerCase())); }

// NPS: por cuenta o por proyecto, nunca promediado. Sin NPS de cuenta se muestra el más bajo de sus proyectos con su nombre.
export function npsCliente(c, db) {
  if (c.nps?.valor !== undefined && c.nps?.valor !== null) return { valor: c.nps.valor, mes: c.nps.mes, de: null };
  const deProy = db.proyectos.filter((p) => p.cliente === c.id && p.nps?.valor !== undefined && p.nps?.valor !== null).sort((a, b) => a.nps.valor - b.nps.valor)[0];
  return deProy ? { valor: deProy.nps.valor, mes: deProy.nps.mes, de: deProy.nombre } : null;
}
const textoNps = (n) => (n ? `NPS ${n.valor}${n.de ? ' · ' + n.de : ''}${n.mes ? ' · ' + mesCorto(n.mes) : ''}` : 'aún sin encuesta');

// Árbol: programas (con unidades) y proyectos sueltos al primer nivel.
function arbol(cid, db) {
  const todos = db.proyectos.filter((p) => p.cliente === cid && !esGeneral(p));
  const hijos = (id) => todos.filter((p) => p.programa === id);
  const raiz = todos.filter((p) => !p.programa || !todos.some((x) => x.id === p.programa));
  return raiz.map((p) => ({ p, unidades: hijos(p.id) }));
}
function semaforoNodo(n, hoy) {
  if (!n.unidades.length) return semaforoProyecto(n.p, hoy);
  const activos = n.unidades.filter((u) => u.fase !== 'terminado').map((u) => semaforoProyecto(u, hoy));
  return ['riesgo', 'espera', 'atencion', 'control'].find((o) => activos.includes(o)) || 'control';
}
const Sema = ({ s, txt }) => html`<span class=${'cp-sema s-' + s} title=${SEMAFORO[s].nombre}>${SEMAFORO[s].simbolo}${txt ? html`<span>${SEMAFORO[s].nombre}</span>` : null}</span>`;

// ---------- Lista de clientes ----------
export function ClientesLista({ ctx }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const pr = { cpEtapa: 'activo', cpSoloYo: false, ...prefsDe(yo) };
  const poner = (c) => guardarPrefs(yo, c);
  const visibles = db.clientes.filter((c) => !c.privado && c.id !== 'personal' && !esUnidadDeOtro(c, db) && etapaCliente(c) !== 'perdido');
  const estoy = (c) => mismaPersona(c.responsable, yo) || vivasDe((a) => a.cliente === c.id && participa(a, yo)).length > 0;
  const porEtapa = (e) => visibles.filter((c) => etapaCliente(c) === e && (!pr.cpSoloYo || estoy(c)));
  const lista = porEtapa(pr.cpEtapa).map((c) => ({ c, s: semaforoCliente(c.id, hoy) })).sort((a, b) => ORDEN[a.s.estado] - ORDEN[b.s.estado] || a.c.nombre.localeCompare(b.c.nombre));
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>Clientes</h1><span class="sub">${visibles.length} cuentas</span></div>
      <label class="cp-solo"><input type="checkbox" checked=${pr.cpSoloYo} onChange=${(e) => poner({ cpSoloYo: e.target.checked })} />Solo donde estoy</label></header>
    <div class="cp-etapas" role="tablist">${ETAPAS.map((e) => html`<button key=${e.id} role="tab" aria-selected=${pr.cpEtapa === e.id} onClick=${() => poner({ cpEtapa: e.id })}>${e.nombre}<span class="num">${porEtapa(e.id).length}</span></button>`)}</div>
    <p class="cp-regla"><span class="s-control">● En control</span><span class="s-atencion">◆ Atención</span><span class="s-riesgo">■ Riesgo</span><span class="s-espera">◼ Espera cliente</span> · el cliente toma el peor estado de sus proyectos; Riesgo manda.</p>
    ${lista.length === 0 ? html`<p class="pt-vacio">No hay cuentas en esta etapa.</p>` : html`<div class="cp-grid">${lista.map(({ c, s }) => {
      const r = db.personas.find((p) => p.id === c.responsable);
      const vivas = vivasDe((a) => a.cliente === c.id);
      const venc = vivas.filter((a) => vencida(a, hoy)).length;
      const oc = vivas.filter((a) => a.esperaOC).length;
      const cu = cumplimiento((a) => a.cliente === c.id, hoy, 30);
      const peor = s.proyectos.find((x) => x.s === s.estado);
      const dato = peor ? `${peor.p.nombre} · ${s.estado === 'espera' ? 'espera de cliente' : saludProyecto(peor.p, hoy).razones[0] || 'al día'}` : 'sin proyectos activos';
      return html`<a key=${c.id} class="cp-card" href=${'#/cliente/' + c.id}>
        <div class="cp-card-cab"><${LogoCliente} c=${c} /><b>${c.nombre}</b><${Sema} s=${s.estado} />${r && html`<${Avatar} p=${r} />`}</div>
        <div class="cp-cifras">
          <span><b class="num">${cu.pct === null ? '—' : cu.pct + ' %'}</b><small>a tiempo · 30 d</small></span>
          <span><b class=${'num' + (venc ? ' rojo' : '')}>${venc}</b><small>vencidas ejecutables</small></span>
          ${oc > 0 && html`<span class="cp-oc"><b class="num">+${oc}</b><small>en espera de OC</small></span>`}
        </div>
        <p class="cp-dato">${dato}</p>
        <div class="cp-pie"><span>${textoNps(npsCliente(c, db))}</span>${estoy(c) && html`<em>Estás aquí</em>`}</div>
      </a>`;
    })}</div>`}`;
}

// ---------- Detalle de cliente ----------
export function ClienteDetalle({ id, ctx }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const c = db.clientes.find((x) => x.id === id);
  const [pest, setPest] = useState('resumen');
  if (!c) return html`<p class="pt-vacio">Ese cliente ya no está. <a href="#/clientes">Volver a Clientes</a></p>`;
  const s = semaforoCliente(c.id, hoy);
  const r = db.personas.find((p) => p.id === c.responsable);
  const nodos = arbol(c.id, db);
  const nProg = nodos.filter((n) => n.unidades.length).length, nUni = nodos.reduce((t, n) => t + n.unidades.length, 0);
  const puedeEtapa = esAdmin(yo) || mismaPersona(c.responsable, yo);
  const minutas = db.minutas.filter((m) => m.cliente === c.id && (!m.asistentes?.length || m.asistentes.some((x) => mismaPersona(x, yo))));
  const pests = [['resumen', 'Resumen'], ['proyectos', 'Proyectos'], ['minutas', 'Minutas'], ['materiales', 'Materiales']];
  return html`<div class="cp-detalle">
    <${Migas} partes=${[{ t: 'Clientes', href: '#/clientes' }, { t: c.nombre }]} />
    <header class="cp-dcab">
      <${LogoEditable} c=${c} ctx=${ctx}><${LogoCliente} c=${c} tam="xl" /></${LogoEditable}>
      <div class="cp-dtit"><h1>${c.nombre} <${Sema} s=${s.estado} txt /></h1>
        <p>${ETAPAS.find((e) => e.id === etapaCliente(c))?.nombre.replace(/s$/, '') || 'Activo'}${puedeEtapa && c.notion ? html` · <a href=${'https://app.notion.com/p/' + c.notion} target="_blank" rel="noopener">cambiar etapa en Notion</a>` : ''}
          · <${ElegirResponsable} tipo="cliente" obj=${c} ctx=${ctx} /> · ${nProg} ${nProg === 1 ? 'programa' : 'programas'} y ${nUni} ${nUni === 1 ? 'unidad' : 'unidades'}</p></div>
      <div class="cp-dacc"><${MenuEstado} tipo="cliente" obj=${c} ctx=${ctx} /><a class="btn" href=${NOTION_PROYECTOS} target="_blank" rel="noopener">${I('proyectos')}Proyecto</a><button class="btn prim" onClick=${() => ctx.crear('tarea', { cliente: c.id })}>${I('mas')}Tarea</button></div>
    </header>
    <div class="segmentado cp-pest" role="tablist">${pests.map(([k, t]) => html`<button key=${k} role="tab" aria-selected=${pest === k} aria-pressed=${pest === k} onClick=${() => setPest(k)}>${t}</button>`)}</div>
    ${pest === 'resumen' && html`<${Resumen} c=${c} ctx=${ctx} hoy=${hoy} nodos=${nodos} s=${s} />`}
    ${pest === 'proyectos' && html`<${ProyectosCliente} c=${c} ctx=${ctx} hoy=${hoy} nodos=${nodos} />`}
    ${pest === 'minutas' && html`<section class="pt-panel"><h2 class="pt-h">Minutas <span class="num">${minutas.length}</span></h2>
      ${minutas.length ? html`<ul class="cp-lista">${minutas.map((m) => html`<li key=${m.id}><button class="mt-t" onClick=${() => ctx.abrirMinuta(m.id)}><b>${m.titulo}</b><small>${haceCuanto(m.fecha)}</small></button></li>`)}</ul>` : html`<p class="pt-vacio">Aún no hay minutas de juntas a las que asististe.</p>`}</section>`}
    ${pest === 'materiales' && html`<section class="pt-panel"><h2 class="pt-h">Materiales</h2>
      <p class="pt-vacio">Los materiales del cliente y su estado de aprobación viven en el SSAM.</p>
      ${c.drive && html`<p><a href=${c.drive} target="_blank" rel="noopener">${I('drive')} Carpeta de Drive</a></p>`}
      <p><a href="https://materiales.spark225.com" target="_blank" rel="noopener">Abrir el SSAM ${I('externo')}</a></p></section>`}
  </div>`;
}

function Resumen({ c, ctx, hoy, nodos, s }) {
  const { db, yo } = ctx;
  const vivas = vivasDe((a) => a.cliente === c.id && visiblePara(a, yo));
  const venc = vivas.filter((a) => vencida(a, hoy));
  const oc = vivas.filter((a) => a.esperaOC);
  const ocProy = [...new Set(oc.map((a) => db.proyectos.find((p) => p.id === a.proyecto)?.nombre).filter(Boolean))];
  const cu = cumplimiento((a) => a.cliente === c.id, hoy, 30);
  const nps = npsCliente(c, db);
  // Por qué está así: los motivos de la regla de salud de cada proyecto activo que no está en control, con su próximo paso.
  const motivos = s.proyectos.filter((x) => x.s !== 'control').sort((a, b) => ORDEN[a.s] - ORDEN[b.s]).slice(0, 5).map((x) => {
    const sp = saludProyecto(x.p, hoy);
    const sig = vivas.filter((a) => a.proyecto === x.p.id && !a.sinFecha).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
    return { ...x, razones: x.s === 'espera' ? ['En espera del cliente'] : sp.razones, sig };
  });
  const porPersona = personasUnicas(yo).map((p) => ({ p, n: venc.filter((a) => mismaPersona(a.responsable, p.id)).length })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  const sigue = [...vivas].filter((a) => !a.sinFecha).sort((a, b) => (vencida(b, hoy) - vencida(a, hoy)) || a.fecha.localeCompare(b.fecha)).slice(0, 5);
  const sinProyecto = vivas.filter((a) => !a.proyecto || esGeneral({ id: a.proyecto })).length;
  return html`
    <section class="ind-fila">
      <div class=${'ind' + (cu.salud ? ' i-' + cu.salud : '')}><span class="ind-t">A tiempo · 30 d</span><b class="ind-v num">${cu.pct === null ? '—' : cu.pct + ' %'}</b><small>entrega vs fecha comprometida</small></div>
      <div class=${'ind' + (venc.length ? ' i-riesgo' : '')}><span class="ind-t">Vencidas ejecutables</span><b class="ind-v num">${venc.length}</b><small>sin contar espera de OC</small></div>
      <div class="ind"><span class="ind-t">En espera de OC</span><b class="ind-v num">${oc.length}</b><small>${ocProy.length ? ocProy.join(', ') : 'ninguna'}</small></div>
      <div class="ind"><span class="ind-t">NPS</span><b class="ind-v num">${nps ? nps.valor : '—'}</b><small>${nps ? `${nps.de ? nps.de + ' · ' : ''}${nps.mes ? mesCorto(nps.mes) : ''}` : 'aún sin encuesta'}</small></div>
    </section>
    <section class="pt-panel"><h2 class="pt-h">Factores de riesgo y seguimiento</h2>
      ${motivos.length ? html`<ul class="cp-motivos">${motivos.map((m) => { const per = m.sig && db.personas.find((p) => p.id === m.sig.responsable);
        return html`<li key=${m.p.id}><${Sema} s=${m.s} /><span><b>${m.p.nombre}</b>: ${m.razones.join(' · ')}${m.sig ? html`<small>Próximo paso: ${m.sig.titulo} · ${per?.corto || ''} · ${fechaRelativa(m.sig.fecha)}</small>` : html`<small>Sin próximo paso con fecha.</small>`}</span></li>`; })}</ul>`
        : html`<p class="pt-vacio">Todos sus proyectos activos están en control.</p>`}
    </section>
    <section class="pt-panel"><h2 class="pt-h">Proyectos</h2><${ProyectosDeCliente} cid=${c.id} ctx=${ctx} />
      ${sinProyecto > 0 && html`<p class="pt-nota">Tareas sin proyecto: ${sinProyecto} (para limpiarlas).</p>`}</section>
    <div class="cp-dos">
      <section class="pt-panel"><h2 class="pt-h">Tareas vencidas por responsable</h2>
        ${porPersona.length ? html`<ul class="cp-lista">${porPersona.map((x) => html`<li key=${x.p.id}><${Avatar} p=${x.p} /><span>${x.p.corto}</span><b class="num rojo">${x.n} ${x.n === 1 ? 'vencida' : 'vencidas'}</b></li>`)}</ul>` : html`<p class="pt-vacio">Nadie tiene vencidas aquí.</p>`}</section>
      <section class="pt-panel"><h2 class="pt-h">Próximas tareas</h2>
        ${sigue.length ? html`<ul class="cp-lista">${sigue.map((a) => { const per = db.personas.find((p) => p.id === a.responsable); return html`<li key=${a.id}><button class="mt-t" onClick=${() => ctx.abrir(a.id)}><b>${a.titulo}</b></button>${per && html`<${Avatar} p=${per} />`}<span class=${'num' + (vencida(a, hoy) ? ' rojo' : '')}>${fechaRelativa(a.fecha)}</span></li>`; })}</ul>` : html`<p class="pt-vacio">Sin tareas con fecha.</p>`}</section>
    </div>`;
}

function ArbolResumen({ nodos, ctx, hoy, vivas }) {
  const { db } = ctx;
  const [verDone, setVerDone] = useState(false);
  const fila = (p, nivel) => {
    const t = vivas.filter((a) => a.proyecto === p.id);
    const sf = t.filter((a) => a.esperaOC).length;
    const s = semaforoProyecto(p, hoy);
    const nps = p.nps?.valor ?? null;
    return html`<li key=${p.id} class=${'cp-nodo n' + nivel}><${Sema} s=${s} /><a href=${'#/proyecto/' + p.id}>${p.nombre}</a>
      ${p.fase === 'en_pausa' ? html`<small class="cp-fase">On Hold</small>` : null}
      <span class="num">${t.length - sf} ${t.length - sf === 1 ? 'tarea' : 'tareas'}${sf ? ` · ${sf} sin fecha` : ''}</span>
      ${nivel > 0 && html`<small class="cp-nps">${nps !== null ? 'NPS ' + nps : p.contactoNps ? 'sin encuesta' : 'falta contacto'}</small>`}</li>`;
  };
  const vivosN = nodos.filter((n) => n.p.fase !== 'terminado' || n.unidades.some((u) => u.fase !== 'terminado'));
  const done = nodos.filter((n) => !vivosN.includes(n));
  const ord = (a, b) => ORDEN[semaforoProyecto(a, hoy)] - ORDEN[semaforoProyecto(b, hoy)];
  return html`<ul class="cp-arbol">${vivosN.sort((a, b) => ORDEN[semaforoNodo(a, hoy)] - ORDEN[semaforoNodo(b, hoy)]).map((n) => html`
    ${fila(n.p, 0)}${n.unidades.filter((u) => u.fase !== 'terminado').sort(ord).map((u) => fila(u, 1))}
    ${n.unidades.some((u) => u.fase === 'terminado') && html`<li class="cp-nodo n1 tenue">${n.unidades.filter((u) => u.fase === 'terminado').length} terminadas</li>`}`)}</ul>
    ${done.length > 0 && html`<button class="enlace" onClick=${() => setVerDone(!verDone)}>${verDone ? 'Ocultar' : 'Ver'} ${done.length} ${done.length === 1 ? 'proyecto terminado' : 'proyectos terminados'}</button>
      ${verDone && html`<ul class="cp-arbol">${done.map((n) => fila(n.p, 0))}</ul>`}`}`;
}

// Proyectos: la vista de equipo. Árbol completo hasta las tareas, con filtro por persona y por estado.
function ProyectosCliente({ c, ctx, hoy, nodos }) {
  const { db, yo } = ctx;
  const [persona, setPersona] = useState('todos');
  const [estado, setEstado] = useState('todas');
  const [hoja, setHoja] = useState(null);
  const fin = sumarDias(hoy, 7);
  const filtra = (a) => (persona === 'todos' || participa(a, persona)) && (estado === 'todas' || (estado === 'vencidas' ? vencida(a, hoy) : estado === 'hoy' ? a.fecha === hoy : !a.sinFecha && a.fecha <= fin));
  const vivas = vivasDe((a) => a.cliente === c.id && visiblePara(a, yo) && a.cliente !== 'personal').filter(filtra);
  const acciones = { decidir: (a) => setHoja({ tipo: 'decidir', a }), espera: (a) => setHoja({ tipo: 'espera', a }) };
  const tabla = (p) => { const l = vivas.filter((a) => a.proyecto === p.id).sort((x, y) => (x.fecha || '9999').localeCompare(y.fecha || '9999'));
    return l.length ? html`<table class="mt-tabla"><tbody>${l.map((a) => html`<${FilaMT} key=${a.id} a=${a} p=${p} ctx=${ctx} hoy=${hoy} acciones=${acciones} />`)}</tbody></table>` : null; };
  const datos = (p) => html`<div class="cp-u-datos">${p.proximoHito ? html`<span>Próximo hito: ${p.proximoHito}${p.fechaProximoHito ? ' · ' + fechaRelativa(p.fechaProximoHito) : ''}</span>` : null}${p.bloqueo ? html`<span>Bloqueo: ${p.bloqueo}</span>` : null}${p.decision ? html`<span>Decisión requerida: ${p.decision}</span>` : null}</div>`;
  return html`<div class="cp-filtros">
      <div class="mt-chips"><button class="chip-op" aria-pressed=${persona === 'todos'} onClick=${() => setPersona('todos')}>Todos</button>
        ${personasUnicas(yo).map((p) => html`<button key=${p.id} class="per-op" aria-pressed=${persona === p.id} onClick=${() => setPersona(p.id)}><${Avatar} p=${p} />${p.id === yo ? 'Yo' : p.corto}</button>`)}</div>
      <div class="segmentado chico">${[['vencidas', 'Vencidas'], ['hoy', 'Hoy'], ['semana', 'Semana'], ['todas', 'Todas']].map(([k, t]) => html`<button key=${k} aria-pressed=${estado === k} onClick=${() => setEstado(k)}>${t}</button>`)}</div>
    </div>
    ${nodos.filter((n) => n.p.fase !== 'terminado' || n.unidades.some((u) => u.fase !== 'terminado')).map((n) => html`<section key=${n.p.id} class="pt-panel cp-prog">
      <h2 class="pt-h"><${Sema} s=${semaforoNodo(n, hoy)} /><a href=${'#/proyecto/' + n.p.id}>${n.p.nombre}</a>
        ${n.unidades.length ? html`<a class="btn chico" href=${NOTION_PROYECTOS} target="_blank" rel="noopener" title="Se crea en Master Proyectos con Programa padre">+ Unidad</a>` : html`<button class="btn chico" onClick=${() => ctx.crear('tarea', { cliente: c.id, proyecto: n.p.id })}>+ Tarea</button>`}</h2>
      ${!n.unidades.length && datos(n.p)}${tabla(n.p)}
      ${n.unidades.filter((u) => u.fase !== 'terminado').map((u) => html`<div key=${u.id} class="cp-unidad">
        <h3><${Sema} s=${semaforoProyecto(u, hoy)} /><a href=${'#/proyecto/' + u.id}>${u.nombre}</a>${u.fase === 'en_pausa' ? html`<small class="cp-fase">On Hold</small>` : null}
          <button class="btn chico" onClick=${() => ctx.crear('tarea', { cliente: c.id, proyecto: u.id })}>+ Tarea</button></h3>
        ${datos(u)}${tabla(u) || html`<p class="pt-vacio">Sin tareas con este filtro.</p>`}
      </div>`)}
    </section>`)}
    ${hoja && html`<${HojaMT} hoja=${hoja} ctx=${ctx} cerrar=${() => setHoja(null)} cambiar=${(tipo) => setHoja({ ...hoja, tipo })} />`}`;
}

// ---------- Proyectos (menú): solo los internos ----------
export function ProyectosInternos({ ctx }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const internos = db.proyectos.filter((p) => (p.tipo ? p.tipo === 'interno' : p.cliente === 'interno' || etapaCliente(db.clientes.find((c) => c.id === p.cliente)) === 'interna') && !esGeneral(p));
  const vivos = internos.filter((p) => p.fase !== 'terminado').map((p) => ({ p, s: semaforoProyecto(p, hoy), t: vivasDe((a) => a.proyecto === p.id && visiblePara(a, yo)) })).sort((a, b) => ORDEN[a.s] - ORDEN[b.s]);
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>Proyectos internos</h1><span class="sub">${vivos.length} vigentes · los de clientes están en Clientes y los de pre-venta en Pipeline</span></div>
      <a class="btn" href=${NOTION_PROYECTOS} target="_blank" rel="noopener">Master Proyectos ${I('externo')}</a></header>
    ${!internos.some((p) => p.tipo) && html`<p class="pt-nota">Mientras Master Proyectos no tenga «Tipo», aquí salen los proyectos de las cuentas internas.</p>`}
    <div class="cp-grid">${vivos.map(({ p, s, t }) => { const r = db.personas.find((x) => x.id === p.responsable); const sp = saludProyecto(p, hoy);
      return html`<a key=${p.id} class="cp-card" href=${'#/proyecto/' + p.id}>
        <div class="cp-card-cab"><b>${p.nombre}</b><${Sema} s=${s} />${r && html`<${Avatar} p=${r} />`}</div>
        <div class="cp-cifras"><span><b class="num">${t.length}</b><small>tareas vivas</small></span><span><b class=${'num' + (t.filter((a) => vencida(a, hoy)).length ? ' rojo' : '')}>${t.filter((a) => vencida(a, hoy)).length}</b><small>vencidas</small></span></div>
        <p class="cp-dato">${s === 'control' ? 'Al día' : sp.razones.join(' · ')}</p>
        ${p.proximoHito && html`<div class="cp-pie"><span>Próximo hito: ${p.proximoHito}${p.fechaProximoHito ? ' · ' + fechaRelativa(p.fechaProximoHito) : ''}</span></div>`}
      </a>`; })}</div>`;
}

// ---------- Pipeline: trabajo de pre-venta (sin montos, sin GHL) ----------
export function PipelinePreventa({ ctx }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const pr = { ppPersona: 'todos', ppTipo: 'todos', ppVista: 'lista', ...prefsDe(yo) };
  const poner = (c) => guardarPrefs(yo, c);
  const [hoja, setHoja] = useState(null);
  const clienteDe = (id) => db.clientes.find((c) => c.id === id);
  // Mientras «Tipo» esté vacío en Notion, cuentan como pre-venta los proyectos de clientes Potenciales.
  const esPreventa = (p) => { const t = tipoEfectivo(p); return t ? t === 'preventa' : etapaCliente(clienteDe(p.cliente)) === 'potencial'; };
  const proys = db.proyectos.filter((p) => !esGeneral(p) && p.fase !== 'terminado' && esPreventa(p))
    .filter((p) => pr.ppTipo === 'todos' || (pr.ppTipo === 'prospectos' ? etapaCliente(clienteDe(p.cliente)) === 'potencial' : etapaCliente(clienteDe(p.cliente)) === 'activo'));
  const quien = pr.ppPersona === 'todos' ? null : pr.ppPersona;
  const tareasDe = (p) => vivasDe((a) => a.proyecto === p.id && visiblePara(a, yo) && (!quien || participa(a, quien)));
  const potenciales = db.clientes.filter((c) => etapaCliente(c) === 'potencial' && !c.privado && !esUnidadDeOtro(c, db));
  const sinPaso = pr.ppTipo === 'actuales' ? [] : potenciales.filter((c) => !db.proyectos.some((p) => p.cliente === c.id && !esGeneral(p) && p.fase !== 'terminado') && !vivasDe((a) => a.cliente === c.id).length);
  const todas = proys.flatMap(tareasDe);
  const conTrabajo = proys.filter((p) => tareasDe(p).length).length;
  const nVenc = todas.filter((a) => vencida(a, hoy)).length;
  const grupos = [...new Set(proys.map((p) => p.cliente))].map((cid) => ({ c: clienteDe(cid) || { id: cid, nombre: cid }, ps: proys.filter((p) => p.cliente === cid) }))
    .map((g) => ({ ...g, venc: g.ps.flatMap(tareasDe).filter((a) => vencida(a, hoy)).length, abiertas: g.ps.flatMap(tareasDe).length }))
    .filter((g) => !quien || g.abiertas).sort((a, b) => b.venc - a.venc || a.c.nombre.localeCompare(b.c.nombre));
  const minutas = db.minutas.filter((m) => !minutaDuplicada(m) && grupos.some((g) => g.c.id === m.cliente) && (!m.asistentes?.length || m.asistentes.some((x) => mismaPersona(x, yo)))).slice(0, 6);
  const acciones = { decidir: (a) => setHoja({ tipo: 'decidir', a }), espera: (a) => setHoja({ tipo: 'espera', a }) };
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>Pipeline</h1><span class="sub">Trabajo de pre-venta · sin montos ni etapas de GHL</span></div></header>
    <div class="mt-pastillas"><span class="mt-p"><b class="num">${conTrabajo}</b> oportunidades con trabajo</span><span class=${'mt-p roja' + (nVenc ? '' : ' cero')}><b class="num">${nVenc}</b> vencidas</span><span class=${'mt-p ambar' + (sinPaso.length ? '' : ' cero')}><b class="num">${sinPaso.length}</b> sin siguiente paso</span></div>
    <div class="mt-filtros"><div class="mt-ctrl">
      <div class="mt-chips"><button class="chip-op" aria-pressed=${!quien} onClick=${() => poner({ ppPersona: 'todos' })}>Todos</button>${personasUnicas(yo).map((p) => html`<button key=${p.id} class="per-op" aria-pressed=${quien === p.id} onClick=${() => poner({ ppPersona: p.id })}><${Avatar} p=${p} />${p.id === yo ? 'Yo' : p.corto}</button>`)}</div>
      <select class="control chico" value=${pr.ppTipo} onChange=${(e) => poner({ ppTipo: e.target.value })} aria-label="Tipo"><option value="todos">Tipo: Todos</option><option value="prospectos">Prospectos</option><option value="actuales">Clientes actuales</option></select>
      <div class="segmentado chico mt-vista">${[['lista', 'Lista'], ['kanban', 'Kanban']].map(([k, t]) => html`<button key=${k} aria-pressed=${pr.ppVista === k} onClick=${() => poner({ ppVista: k })}>${t}</button>`)}</div>
    </div></div>
    ${minutas.length > 0 && html`<div class="pp-minutas">${minutas.map((m) => { const n = (m.acuerdos || []).filter((k) => acuerdoPendiente(m, k)).length; return html`<button key=${m.id} class="pp-min" onClick=${() => ctx.abrirMinuta(m.id)}><small>${clienteDe(m.cliente)?.nombre || ''} · ${haceCuanto(m.fecha)}</small><b>${m.titulo}</b><span class=${n ? 'ambar' : 'verde'}>${n ? `${n} acuerdos · Revisar` : 'Todo asignado'}</span></button>`; })}</div>`}
    ${pr.ppVista === 'kanban' ? html`<${Kanban} lista=${todas} ctx=${ctx} hoy=${hoy} acciones=${acciones} />` : html`
      ${grupos.map((g) => html`<section key=${g.c.id} class="mt-cli pp-cli">
        <h3 style=${`--c:${g.c.color || 'var(--tinta-3)'}`}><i></i>${g.c.nombre}<span class="pp-etq">${etapaCliente(g.c) === 'potencial' ? 'Prospecto' : 'Cliente actual · nueva unidad'}</span><small>${g.venc} ${g.venc === 1 ? 'vencida' : 'vencidas'} · ${g.abiertas} abiertas</small></h3>
        ${g.ps.map((p) => { const owner = db.personas.find((x) => x.id === p.responsable); const l = tareasDe(p).sort((x, y) => (vencida(y, hoy) - vencida(x, hoy)) || (x.fecha || '9999').localeCompare(y.fecha || '9999'));
          return html`<div key=${p.id} class="pp-proy">
            <div class="pp-sig">${I('adelante')}<b>Siguiente paso:</b> ${p.proximoHito || 'sin definir'} · ${p.fechaProximoHito ? fechaRelativa(p.fechaProximoHito) : 'sin fecha'}${owner ? html` · <${Avatar} p=${owner} /> ${owner.corto}` : ''}</div>
            <p class="mt-proy-n"><a href=${'#/proyecto/' + p.id}>${p.nombre}</a></p>
            ${l.length ? html`<table class="mt-tabla"><tbody>${l.map((a) => html`<${FilaMT} key=${a.id} a=${a} p=${p} ctx=${ctx} hoy=${hoy} acciones=${acciones} />`)}</tbody></table>` : html`<p class="pt-vacio">Sin tareas abiertas.</p>`}
          </div>`; })}
      </section>`)}
      ${sinPaso.map((c) => html`<section key=${c.id} class="mt-cli pp-cli pp-sinpaso"><h3 style=${`--c:${c.color || 'var(--tinta-3)'}`}><i></i>${c.nombre}<span class="pp-etq">Prospecto</span></h3>
        <p class="pp-alerta">${I('alerta')}Sin siguiente paso · <button class="enlace" onClick=${() => ctx.crear('tarea', { cliente: c.id })}>agregar tarea</button></p></section>`)}
      ${!grupos.length && !sinPaso.length && html`<p class="pt-vacio">${pr.ppTipo === 'actuales'
        ? 'Ningún cliente actual tiene una cuenta nueva en pre-venta. Para que salga aquí, abre el proyecto y toca «Pasar a pre-venta».'
        : 'No hay trabajo de pre-venta con estos filtros.'}</p>`}`}
    ${hoja && html`<${HojaMT} hoja=${hoja} ctx=${ctx} cerrar=${() => setHoja(null)} cambiar=${(tipo) => setHoja({ ...hoja, tipo })} />`}`;
}
