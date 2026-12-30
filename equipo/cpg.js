// Módulo CPG (30 dic 2026): plan del mes, mensajes, anuncios con sus iteraciones semanales y cierre con scorecard.
// Sale del Media Plan del área. El arte se pide a Spark Studio; aquí nada toca las cuentas publicitarias.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Migas, Info } from './ui.js?v=202612301600';
import { hoyISO } from './datos.js?v=202612301600';
import { guardarCpg, quitarCpg, compartirCpg, avisoCpg, guardarStudio, enAreaCpg, esAdmin, mismaPersona, miembrosArea, personasUnicas, nube } from './store.js?v=202612301600';
import { calcularMeta, calcularCampana, sumarCampanas, semanasDe, semanaActual, mesSiguiente, CAPTURA, INDICADORES, valorDe, nivelDe, esSuma, umbralEnOrden, hay } from './cpg-calculos.js?v=202612301600';

const BASE = '#/area/cpg/campanas';
const uid = (p) => p + Math.random().toString(36).slice(2, 9);
const n0 = (v) => Math.round(v || 0).toLocaleString('es-MX');
const pesos = (v, dec) => '$' + (v || 0).toLocaleString('es-MX', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 });
const formatoValor = (k, v) => (v === null ? '—' : k.f === '$' ? pesos(v, v < 1000) : k.f === '%' ? v.toFixed(1) + ' %' : k.f === 'x' ? v.toFixed(2) + '×' : (Number.isInteger(v) ? n0(v) : v.toFixed(1)));
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesTxt = (m) => { const [y, x] = (m || '').split('-').map(Number); return x ? `${MESES[x - 1]} ${y}` : ''; };
const clienteDe = (db, id) => db.clientes.find((c) => c.id === id);
const apruebaPlan = (plan, yo) => mismaPersona(plan.aprueba, yo);
const corto = (db, id) => db.personas.find((p) => p.id === id)?.corto || 'Alguien';

const PLATAFORMAS = ['Meta Ads', 'Google Ads', 'TikTok Ads', 'LinkedIn Ads', 'Otra'];
const ETAPAS = ['Top of the funnel', 'Middle of the funnel', 'Bottom of the funnel'];
const CTAS = ['Más información', 'Comprar', 'Registrarse', 'Enviar mensaje', 'Solicitar cotización', 'Agendar'];
const FORMATOS = [['post45', 'Imagen 4:5'], ['post11', 'Imagen 1:1'], ['story', 'Imagen 9:16'], ['carrusel', 'Carrusel'], ['reel', 'Video 9:16']];
const RESULTADOS = [['exitoso', 'Exitoso'], ['no', 'No exitoso'], ['sin', 'Sin evaluar']];
const NIVEL = { super: 'Súper verde', verde: 'Verde', amarillo: 'Amarillo', rojo: 'Rojo' };
const lineas = (t) => (t || '').split('\n').map((x) => x.trim()).filter(Boolean);

// ---------- Campos ----------
const Campo = ({ t, info, children }) => html`<label class="ob-campo"><span>${t}${info ? html` <em class="cg-info">${info}</em>` : null}</span>${children}</label>`;
const Texto = ({ v, poner, ph, area, ...x }) => (area
  ? html`<textarea class="control" rows=${area} value=${v || ''} placeholder=${ph || ''} onChange=${(e) => poner(e.target.value)} ...${x}></textarea>`
  : html`<input class="control" value=${v || ''} placeholder=${ph || ''} onChange=${(e) => poner(e.target.value)} ...${x} />`);
const Numero = ({ v, poner, ...x }) => html`<input class="control cg-num" type="number" min="0" step="any" inputmode="decimal" value=${v ?? ''} onChange=${(e) => { const t = e.target.value; const n = Number(t); if (t !== '' && (!Number.isFinite(n) || n < 0)) { e.target.value = v ?? ''; return; } poner(t === '' ? '' : n); }} ...${x} />`;
const Lista = ({ v, poner, ops, vacio, ...x }) => html`<select class="control" value=${v || ''} onChange=${(e) => poner(e.target.value)} ...${x}>
  ${vacio !== undefined && html`<option value="">${vacio}</option>`}${ops.map((o) => { const [id, t] = Array.isArray(o) ? o : [o, o]; return html`<option key=${id} value=${id} selected=${id === v}>${t}</option>`; })}</select>`;

// ---------- Estado de un anuncio (sale de sus datos; no se captura dos veces) ----------
const piezaDe = (db, a) => a.pieza && (db.studio_piezas || []).find((p) => p.id === a.pieza);
export function estadoAnuncio(a, db) {
  if (a.alAire) return a.resultado && a.resultado !== 'sin' ? { id: 'evaluado', t: a.resultado === 'exitoso' ? 'Exitoso' : 'No exitoso', c: a.resultado === 'exitoso' ? 'verde' : 'rojo' } : { id: 'aire', t: 'Al aire', c: 'super' };
  if (a.estado === 'revision') return { id: 'revision', t: 'Por aprobar', c: 'amarillo' };
  if (a.estado === 'cambios') return { id: 'cambios', t: 'Con cambios', c: 'rojo' };
  if (a.estado !== 'aprobado') return { id: 'borrador', t: 'Borrador', c: '' };
  if (a.tipo === 'busqueda') return { id: 'listo', t: 'Listo para subir', c: 'verde' };
  const p = piezaDe(db, a);
  if (!p) return { id: 'aprobado', t: a.pieza ? 'El arte ya no existe' : 'Falta el arte', c: 'amarillo' };
  if (['aprobada', 'programada'].includes(p.estado)) return { id: 'listo', t: 'Listo para subir', c: 'verde' };
  return { id: 'arte', t: p.estado === 'revision' ? 'Arte por revisar' : 'Arte en curso', c: 'amarillo' };
}
const Etq = ({ e }) => html`<span class=${'md-est' + (e.c ? ' cg-' + e.c : '')}>${e.t}</span>`;

// ---------- Entrada ----------
export function Cpg({ ruta, ctx }) {
  const { db, yo } = ctx;
  const [, , , , planId, pest, sub] = ruta.split('/');
  const planes = (db.cpg_planes || []).filter((p) => enAreaCpg(yo) || (p.acceso || []).some((x) => mismaPersona(x, yo)) || mismaPersona(p.aprueba, yo) || mismaPersona(p.por, yo));
  if (!enAreaCpg(yo) && !planes.length) return html`<${Cab} t="Campañas" /><section class="pt-panel"><p class="pt-vacio">Las campañas las ven el área CPG, Dirección y a quien le compartan un plan.</p></section>`;
  const plan = planId && planes.find((p) => p.id === planId);
  return html`<div class="cg">
    ${nube.sinCPG && html`<p class="cg-aviso" role="status">${I('alerta')}<span>Lo de CPG se está guardando solo en este navegador: falta activarlo en la base. Nadie más lo ve todavía.</span></p>`}
    ${planId && !plan ? html`<${Cab} t="Campañas" /><section class="pt-panel"><p class="pt-vacio">Este plan ya no existe o no está compartido contigo.</p><a class="btn" href=${BASE}>Ver planes</a></section>`
      : plan ? html`<${Plan} key=${plan.id} plan=${plan} pest=${pest || 'plan'} sub=${sub} ctx=${ctx} />` : html`<${Inicio} planes=${planes} ctx=${ctx} />`}
  </div>`;
}
const Cab = ({ t, sub, children }) => html`<header class="cab-inicio"><div class="cab-dia"><h1>${t}</h1>${sub && html`<span class="sub">${sub}</span>`}</div>${children}</header>`;
export const PestanasArea = ({ en }) => html`<div class="segmentado cg-area" role="tablist">
  <a class="seg-link" role="tab" href="#/area/cpg" aria-selected=${en === 'tablero'} aria-pressed=${en === 'tablero'}>Tablero</a>
  <a class="seg-link" role="tab" href=${BASE} aria-selected=${en === 'campanas'} aria-pressed=${en === 'campanas'}>Campañas</a></div>`;

function Inicio({ planes, ctx }) {
  const { db, yo, toast } = ctx;
  const [nuevo, setNuevo] = useState(false);
  const [d, setD] = useState({ cliente: '', mes: hoyISO().slice(0, 7) });
  const hoy = hoyISO();
  const nom = (p) => clienteDe(db, p.cliente)?.nombre || 'Cliente';
  const de = (id) => (db.cpg_anuncios || []).filter((a) => a.plan === id);
  const porAprobar = planes.filter((p) => apruebaPlan(p, yo)).flatMap((p) => [
    ...(p.mensajes || []).filter((m) => m.estado === 'revision').map((m) => ({ id: m.id, t: m.mensaje, s: `Mensaje · ${nom(p)}`, h: `${BASE}/${p.id}/mensajes` })),
    ...de(p.id).filter((a) => a.estado === 'revision').map((a) => ({ id: a.id, t: a.nombre, s: `Anuncio · ${nom(p)} · semana ${a.semana}`, h: `${BASE}/${p.id}/anuncios/${a.id}` }))]);
  // Por evaluar: ya terminó su semana y sigue sin resultado.
  const porEvaluar = planes.flatMap((p) => de(p.id).filter((a) => a.alAire && (!a.resultado || a.resultado === 'sin') && (p.mes < hoy.slice(0, 7) || (p.mes === hoy.slice(0, 7) && a.semana < semanaActual(p.mes, hoy))))
    .map((a) => ({ id: a.id, t: a.nombre, s: `${nom(p)} · semana ${a.semana}`, h: `${BASE}/${p.id}/anuncios/${a.id}` })));
  const crear = () => {
    if (!d.cliente) return toast('Elige el cliente');
    if (!/^\d{4}-\d{2}$/.test(d.mes)) return toast('Elige el mes');
    const ya = planes.find((p) => p.cliente === d.cliente && p.mes === d.mes);
    if (ya) { location.hash = `${BASE}/${ya.id}`; return toast('Ese plan ya existía'); }
    const marca = (db.studio_marcas || []).find((m) => m.cliente === d.cliente);
    const jefe = miembrosArea('cpg').hoy.find((p) => esAdmin(p));
    const base = { ticket: '', ventas: '', anterior: '', existentes: 0, cierre: '', oportunidad: '', organicos: 0, conversion: '', ctr: '', cpm: '' };
    const p = guardarCpg('cpg_planes', { cliente: d.cliente, mes: d.mes, marca: marca?.id || null, moneda: 'MXN', objetivo: '', aprueba: jefe || yo, acceso: [], metas: { super: { ...base }, verde: { ...base }, amarillo: { ...base } }, campanas: [], mensajes: [], umbrales: {} }, yo);
    location.hash = `${BASE}/${p.id}`;
  };
  const bandeja = (t, l, vacio) => html`<section class="pt-panel"><h2 class="pt-h">${t} <span class="num">${l.length}</span></h2>
    ${l.length ? html`<ul class="cp-lista">${l.map((x) => html`<li key=${x.id}><a class="cg-fila" href=${x.h}><b>${x.t || 'Sin nombre'}</b><small>${x.s}</small></a>${I('adelante')}</li>`)}</ul>` : html`<p class="pt-vacio">${vacio}</p>`}</section>`;
  return html`<${Cab} t="CPG" sub="Campañas"><div class="cg-acc"><${PestanasArea} en="campanas" /><button class="btn prim" onClick=${() => setNuevo(!nuevo)}>${I('mas')}Nuevo plan</button></div><//>
    ${nuevo && html`<section class="pt-panel"><h2 class="pt-h">Nuevo plan del mes</h2><div class="st-campos">
      <${Campo} t="Cliente"><${Lista} v=${d.cliente} vacio="Elige…" ops=${db.clientes.filter((c) => !c.privado).slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((c) => [c.id, c.nombre])} poner=${(v) => setD({ ...d, cliente: v })} /><//>
      <${Campo} t="Mes"><input class="control" type="month" value=${d.mes} onChange=${(e) => setD({ ...d, mes: e.target.value })} /><//></div>
      <div class="cg-acc"><button class="btn prim" onClick=${crear}>Crear plan</button><button class="btn" onClick=${() => setNuevo(false)}>Cancelar</button></div></section>`}
    <div class="cg-dos">${bandeja('Espera tu aprobación', porAprobar, 'Nada pendiente.')}${bandeja('Por evaluar', porEvaluar, 'Todo evaluado.')}</div>
    <section class="pt-panel"><h2 class="pt-h">Planes <span class="num">${planes.length}</span></h2>
      ${planes.length ? html`<div class="cg-tabla"><table class="ta-tabla"><thead><tr><th>Cliente</th><th>Mes</th><th>Inversión</th><th>Anuncios</th><th>Al aire</th></tr></thead><tbody>
        ${planes.slice().sort((a, b) => b.mes.localeCompare(a.mes) || nom(a).localeCompare(nom(b), 'es')).map((p) => html`<tr key=${p.id}><td><a href=${`${BASE}/${p.id}`}><b>${nom(p)}</b></a></td><td>${mesTxt(p.mes)}</td><td class="num">${pesos(sumarCampanas(p.campanas).inversion)}</td><td class="num">${de(p.id).length}</td><td class="num">${de(p.id).filter((a) => a.alAire).length}</td></tr>`)}
      </tbody></table></div>` : html`<p class="pt-vacio">Crea el primer plan: eliges cliente y mes, y de ahí sale todo lo demás.</p>`}</section>`;
}

// ---------- Plan de un cliente en un mes ----------
function Plan({ plan, pest, sub, ctx }) {
  const { db, yo, toast } = ctx;
  const c = clienteDe(db, plan.cliente);
  const cambiar = (x) => guardarCpg('cpg_planes', { ...plan, ...x }, yo);
  const anuncios = (db.cpg_anuncios || []).filter((a) => a.plan === plan.id);
  const pests = [['plan', 'Plan'], ['mensajes', 'Mensajes'], ['anuncios', 'Anuncios'], ['cierre', 'Cierre semanal']];
  const sig = mesSiguiente(plan.mes);
  const siguiente = () => {
    const ya = (db.cpg_planes || []).find((p) => p.cliente === plan.cliente && p.mes === sig);
    if (ya) { location.hash = `${BASE}/${ya.id}`; return; }
    const { id, creado, actualizado, ...resto } = plan;
    const p = guardarCpg('cpg_planes', { ...resto, mes: sig, por: yo }, yo);
    location.hash = `${BASE}/${p.id}`; toast(`Plan de ${mesTxt(sig)} creado con las mismas metas, campañas y mensajes`);
  };
  return html`<${Migas} partes=${[{ t: 'CPG', href: '#/area/cpg' }, { t: 'Campañas', href: BASE }, { t: c?.nombre || 'Cliente' }]} />
    <${Cab} t=${c?.nombre || 'Cliente'} sub=${mesTxt(plan.mes)}><button class="btn" onClick=${siguiente}>${I('calendario')}Mes siguiente</button><//>
    <div class="segmentado cg-pest" role="tablist">${pests.map(([k, t]) => html`<a key=${k} class="seg-link" role="tab" href=${`${BASE}/${plan.id}/${k}`} aria-selected=${pest === k} aria-pressed=${pest === k}>${t}</a>`)}</div>
    ${pest === 'mensajes' ? html`<${Mensajes} plan=${plan} cambiar=${cambiar} ctx=${ctx} />`
      : pest === 'anuncios' ? html`<${Anuncios} plan=${plan} anuncios=${anuncios} sub=${sub} ctx=${ctx} />`
      : pest === 'cierre' ? html`<${Cierre} plan=${plan} cambiar=${cambiar} anuncios=${anuncios} ctx=${ctx} />`
      : html`<${Metas} plan=${plan} cambiar=${cambiar} /><${Campanas} plan=${plan} cambiar=${cambiar} anuncios=${anuncios} toast=${toast} /><${AjustesPlan} plan=${plan} cambiar=${cambiar} anuncios=${anuncios} ctx=${ctx} />`}`;
}

const ENTRADAS = [['ticket', 'Ticket promedio', '$'], ['ventas', 'Ventas que quieres'], ['anterior', 'Venta del mes anterior', '$'], ['existentes', 'Venta de clientes actuales', '$'], ['cierre', 'Tasa de cierre', '%'], ['oportunidad', 'Prospectos que se vuelven oportunidad', '%'], ['organicos', 'Prospectos orgánicos'], ['conversion', 'Conversión de clic a prospecto', '%'], ['ctr', 'CTR', '%'], ['cpm', 'CPM', '$']];
const SALIDAS = [['ventaNueva', 'Venta total', '$'], ['ventas', 'Ventas nuevas por anuncios'], ['oportunidades', 'Oportunidades'], ['pagados', 'Prospectos de anuncios'], ['clics', 'Clics'], ['impresiones', 'Impresiones'], ['inversion', 'Inversión necesaria', '$'], ['cpl', 'Costo por prospecto', '$']];
const NIVELES = [['super', 'Súper verde'], ['verde', 'Verde'], ['amarillo', 'Mínimo']];
function Metas({ plan, cambiar }) {
  const poner = (k, campo, v) => {
    const metas = { ...plan.metas, [k]: { ...plan.metas[k], [campo]: v } };
    // La primera vez, lo que escribes en Verde se copia a las otras dos columnas si estaban vacías.
    if (k === 'verde') ['super', 'amarillo'].forEach((o) => { if (!hay(metas[o]?.[campo])) metas[o] = { ...metas[o], [campo]: v }; });
    cambiar({ metas });
  };
  const r = Object.fromEntries(NIVELES.map(([k]) => [k, calcularMeta(plan.metas?.[k])]));
  return html`<section class="pt-panel"><h2 class="pt-h">Metas del mes <${Info} t="De las ventas que quieres a la inversión que hace falta. Captura primero la columna Verde: se copia a las otras dos y ahí cambias lo que sea distinto." /></h2>
    <div class="cg-tabla"><table class="ta-tabla cg-metas"><thead><tr><th></th>${NIVELES.map(([k, t]) => html`<th key=${k}>${t}</th>`)}</tr></thead><tbody>
      ${ENTRADAS.map(([id, t, u]) => html`<tr key=${id}><td>${t}${u ? html` <small>${u}</small>` : null}</td>${NIVELES.map(([k, n]) => html`<td key=${k}><${Numero} v=${plan.metas?.[k]?.[id]} aria-label=${`${t}, ${n}`} poner=${(v) => poner(k, id, v)} /></td>`)}</tr>`)}
      ${SALIDAS.map(([id, t, u]) => html`<tr key=${id} class=${'cg-calc' + (id === 'inversion' ? ' fuerte' : '')}><td>${t}</td>${NIVELES.map(([k]) => html`<td key=${k} class="num">${r[k][id] > 0 ? (u ? pesos(r[k][id], id === 'cpl') : n0(Math.ceil(r[k][id] - 1e-9))) : '—'}</td>`)}</tr>`)}
      <tr class="cg-calc"><td>Crecimiento contra el mes anterior</td>${NIVELES.map(([k]) => html`<td key=${k} class="num">${r[k].crecimiento === null ? '—' : r[k].crecimiento.toFixed(0) + ' %'}</td>`)}</tr>
    </tbody></table></div></section>`;
}

function Campanas({ plan, cambiar, anuncios, toast }) {
  const l = plan.campanas || [];
  const poner = (id, x) => cambiar({ campanas: l.map((c) => (c.id === id ? { ...c, ...x } : c)) });
  const t = sumarCampanas(l);
  const meta = calcularMeta(plan.metas?.verde).inversion;
  const dif = t.inversion - meta;
  const quitar = (c) => { if (anuncios.some((a) => a.campana === c.id)) return toast('Tiene anuncios: muévelos de campaña primero'); if (confirm(`¿Quitar la campaña «${c.nombre || 'sin nombre'}»?`)) cambiar({ campanas: l.filter((x) => x.id !== c.id) }); };
  return html`<section class="pt-panel"><h2 class="pt-h">Inversión por campaña</h2>
    <div class="cg-kpis">${[['Inversión', pesos(t.inversion)], ['Impresiones', n0(t.impresiones)], ['Clics', n0(t.clics)], ['Conversiones', n0(t.conversiones)], ['CPM', pesos(t.cpm, true)], ['CTR', t.ctr.toFixed(1) + ' %'], ['Costo por conversión', pesos(t.cpa, true)]].map(([k, v]) => html`<div key=${k}><small>${k}</small><b class="num">${v}</b></div>`)}</div>
    ${meta > 0 && l.length > 0 && html`<p class=${'cg-dif ' + (dif < -1 ? 'falta' : 'bien')}>${Math.abs(dif) <= 1 ? 'La inversión cubre justo la meta verde.' : dif < 0 ? `Faltan ${pesos(-dif)} para llegar a la meta verde (${pesos(meta)}).` : `Hay ${pesos(dif)} por arriba de la meta verde (${pesos(meta)}).`}</p>`}
    ${l.map((c) => { const r = calcularCampana(c); return html`<div key=${c.id} class="cg-camp">
      <div class="st-campos">
        <${Campo} t="Campaña"><${Texto} v=${c.nombre} poner=${(v) => poner(c.id, { nombre: v })} ph="Ej. Citas · tratamiento 1" /><//>
        <${Campo} t="Plataforma"><${Lista} v=${c.plataforma} ops=${PLATAFORMAS} poner=${(v) => poner(c.id, { plataforma: v })} /><//>
        <${Campo} t="Cuenta publicitaria"><${Texto} v=${c.cuenta} poner=${(v) => poner(c.id, { cuenta: v })} /><//>
        <${Campo} t="Objetivo"><${Texto} v=${c.objetivo} poner=${(v) => poner(c.id, { objetivo: v })} /><//>
        <${Campo} t="Inversión $"><${Numero} v=${c.inversion} poner=${(v) => poner(c.id, { inversion: v })} /><//>
        <${Campo} t="Se compra por"><${Lista} v=${c.modelo} ops=${['CPM', 'CPC']} poner=${(v) => poner(c.id, { modelo: v })} /><//>
        <${Campo} t=${`${c.modelo} de referencia $`}><${Numero} v=${c.costo} poner=${(v) => poner(c.id, { costo: v })} /><//>
        <${Campo} t="CTR %"><${Numero} v=${c.ctr} poner=${(v) => poner(c.id, { ctr: v })} /><//>
        <${Campo} t="Conversión %"><${Numero} v=${c.conversion} poner=${(v) => poner(c.id, { conversion: v })} /><//>
        <${Campo} t="Fuente o supuesto"><${Texto} v=${c.fuente} poner=${(v) => poner(c.id, { fuente: v })} ph="De dónde salen los costos" /><//>
      </div>
      <p class="cg-res"><span>${n0(r.impresiones)} impresiones</span><span>${n0(r.clics)} clics</span><span><b>${n0(r.conversiones)} conversiones</b></span><span>${pesos(r.cpa, true)} por conversión</span><button class="icon-btn chico" aria-label="Quitar campaña" onClick=${() => quitar(c)}>${I('basura')}</button></p>
    </div>`; })}
    <button class="btn" onClick=${() => cambiar({ campanas: [...l, { id: uid('cm'), nombre: '', plataforma: 'Meta Ads', cuenta: '', objetivo: '', modelo: 'CPM', inversion: '', costo: plan.metas?.verde?.cpm ?? '', ctr: plan.metas?.verde?.ctr ?? '', conversion: plan.metas?.verde?.conversion ?? '', fuente: '' }] })}>${I('mas')}Campaña</button></section>`;
}

function AjustesPlan({ plan, cambiar, anuncios, ctx }) {
  const { db, yo, toast } = ctx;
  const personas = personasUnicas(yo).filter((p) => p.permiso !== 'medico');
  const manda = apruebaPlan(plan, yo) || esAdmin(yo);
  const fuera = personas.filter((p) => !enAreaCpg(p.id));
  const borrar = () => { if (anuncios.length) return toast('Primero borra sus anuncios'); if (!confirm('¿Borrar este plan?')) return; (db.cpg_semanas || []).filter((s) => s.plan === plan.id).forEach((s) => quitarCpg('cpg_semanas', s.id)); quitarCpg('cpg_planes', plan.id); location.hash = BASE; };
  return html`<details class="pt-panel cg-ajustes"><summary>Quién aprueba, quién lo ve y marca de Studio</summary><div class="st-campos">
      <${Campo} t="Aprueba mensajes y anuncios"><${Lista} v=${plan.aprueba} disabled=${!manda} ops=${personas.map((p) => [p.id, p.nombre])} poner=${(v) => cambiar({ aprueba: v })} /><//>
      <${Campo} t="Marca en Spark Studio"><${Lista} v=${plan.marca} vacio="Sin ligar" ops=${(db.studio_marcas || []).map((m) => [m.id, m.nombre])} poner=${(v) => cambiar({ marca: v || null })} /><//>
      <${Campo} t="Objetivo del mes"><${Texto} v=${plan.objetivo} poner=${(v) => cambiar({ objetivo: v })} /><//></div>
    ${fuera.length > 0 && html`<p class="cg-sub">Lo ven el área CPG y Dirección. Compartir también con:</p><div class="mt-chips">${fuera.map((p) => { const si = (plan.acceso || []).includes(p.id); return html`<button key=${p.id} class="chip-op" disabled=${!manda} aria-pressed=${si} onClick=${() => compartirCpg(plan, si ? plan.acceso.filter((x) => x !== p.id) : [...(plan.acceso || []), p.id], yo)}>${p.corto}</button>`; })}</div>`}
    ${manda && html`<div class="cg-acc"><button class="btn peligro" onClick=${borrar}>Borrar plan</button></div>`}</details>`;
}

// ---------- Mensajes clave ----------
function Mensajes({ plan, cambiar, ctx }) {
  const { yo, toast, db } = ctx;
  const l = plan.mensajes || [];
  const manda = apruebaPlan(plan, yo);
  const poner = (id, x) => cambiar({ mensajes: l.map((m) => (m.id === id ? { ...m, ...x } : m)) });
  const editar = (m, x) => { poner(m.id, { ...x, ...(m.estado === 'aprobado' ? { estado: 'borrador', aprobo: null } : {}) }); if (m.estado === 'aprobado') toast('Cambió: hay que aprobarlo otra vez'); };
  const mandar = (m) => { if (!m.mensaje?.trim()) return toast('Escribe el mensaje'); poner(m.id, { estado: 'revision' }); avisoCpg(plan.aprueba, `${corto(db, yo)} mandó un mensaje clave a aprobación.`, `${BASE}/${plan.id}/mensajes`); toast('Mandado a aprobación'); };
  return html`<section class="pt-panel"><h2 class="pt-h">Mensajes clave <span class="num">${l.length}</span></h2>
    ${!l.length && html`<p class="pt-vacio">Qué le decimos a cada ICP en cada etapa. Los anuncios salen de aquí.</p>`}
    ${l.map((m) => html`<div key=${m.id} class="cg-camp"><div class="st-campos">
        <${Campo} t="ICP"><${Texto} v=${m.icp} poner=${(v) => editar(m, { icp: v })} ph="A quién le hablamos" /><//>
        <${Campo} t="Etapa del embudo"><${Lista} v=${m.etapa} ops=${ETAPAS} poner=${(v) => editar(m, { etapa: v })} /><//>
        <${Campo} t="Producto o servicio"><${Texto} v=${m.producto} poner=${(v) => editar(m, { producto: v })} /><//>
        <${Campo} t="Objetivo de comunicación"><${Texto} v=${m.objetivo} poner=${(v) => editar(m, { objetivo: v })} /><//></div>
      <${Campo} t="Mensaje clave"><${Texto} area="2" v=${m.mensaje} poner=${(v) => editar(m, { mensaje: v })} /><//>
      <div class="cg-acc"><${Etq} e=${m.estado === 'aprobado' ? { t: 'Aprobado', c: 'verde' } : m.estado === 'revision' ? { t: 'Por aprobar', c: 'amarillo' } : { t: 'Borrador', c: '' }} />
        ${manda && m.estado !== 'aprobado' && html`<button class="btn chico prim" onClick=${() => { if (!m.mensaje?.trim()) return toast('Escribe el mensaje'); poner(m.id, { estado: 'aprobado', aprobo: yo }); }}>${I('check')}Aprobar</button>`}
        ${!manda && m.estado === 'borrador' && html`<button class="btn chico prim" onClick=${() => mandar(m)}>Mandar a aprobación</button>`}
        <button class="icon-btn chico" aria-label="Quitar mensaje" onClick=${() => { if ((db.cpg_anuncios || []).some((a) => a.plan === plan.id && a.mensaje === m.id)) return toast('Hay anuncios que lo usan'); if (confirm('¿Quitar este mensaje?')) cambiar({ mensajes: l.filter((x) => x.id !== m.id) }); }}>${I('basura')}</button></div></div>`)}
    <button class="btn" onClick=${() => cambiar({ mensajes: [...l, { id: uid('ms'), icp: '', etapa: ETAPAS[0], producto: '', objetivo: '', mensaje: '', estado: 'borrador' }] })}>${I('mas')}Mensaje</button></section>`;
}

// ---------- Anuncios ----------
const nuevoAnuncio = (plan, semana, tipo) => ({ plan: plan.id, cliente: plan.cliente, semana, tipo, campana: '', conjunto: '', nombre: '', formato: 'post45', mensaje: '', copy: '', hook: '', cta: 'Más información', icp: '', objetivo: '', sugerencia: '',
  keywords: '', concordancia: 'De frase', titulos: '', descripciones: '', destacados: '', url: '', estado: 'borrador', version: 1, iteraDe: null, pieza: null, alAire: null, enlace: '', resultado: 'sin', aprendizaje: '', comentarios: [] });
function faltaEn(a) {
  if (!a.nombre?.trim()) return 'Ponle nombre al anuncio';
  if (a.tipo === 'busqueda') {
    const t = lineas(a.titulos), d = lineas(a.descripciones);
    if (t.length < 3 || t.length > 15) return 'Escribe de 3 a 15 títulos';
    if (d.length < 2 || d.length > 4) return 'Escribe de 2 a 4 descripciones';
    if (t.some((x) => x.length > 30) || d.some((x) => x.length > 90) || lineas(a.destacados).some((x) => x.length > 25)) return 'Hay textos que pasan el límite';
    if (!/^https?:\/\/\S+\.\S+/.test(a.url || '')) return 'Falta la URL final (con https://)';
    return null;
  }
  if (!a.copy?.trim()) return 'Falta el copy';
  if (!a.hook?.trim()) return 'Falta el hook que va en el gráfico';
  return null;
}
export function iterar(a, plan, ctx, cambio) {
  const { db, yo, toast } = ctx;
  let destino = plan; let semana = a.semana + 1;
  // Si el mes ya pasó de largo, no se manda a una semana vieja: toca la que sigue.
  if (semana > semanasDe(plan.mes).length) {
    const mes = mesSiguiente(plan.mes);
    destino = (db.cpg_planes || []).find((p) => p.cliente === plan.cliente && p.mes === mes);
    if (!destino) { toast(`Crea primero el plan de ${mesTxt(mes)} con «Mes siguiente»`); return null; }
    semana = 1;
  }
  const { id, creado, actualizado, por, ...r } = a;
  const raiz = a.raiz || a.id;
  const version = Math.max(...(db.cpg_anuncios || []).filter((x) => (x.raiz || x.id) === raiz).map((x) => x.version || 1)) + 1;
  const campana = (destino.campanas || []).some((c) => c.id === a.campana) ? a.campana : '';
  const n = guardarCpg('cpg_anuncios', { ...r, plan: destino.id, semana, campana, mensaje: (destino.mensajes || []).some((m) => m.id === a.mensaje) ? a.mensaje : '', version, raiz, iteraDe: a.id, nombre: a.nombre.replace(/ · v\d+$/, '') + ' · v' + version, cambio, estado: 'borrador', aprobo: null, pieza: null, alAire: null, enlace: '', resultado: 'sin', aprendizaje: '', comentarios: [] }, yo);
  toast(`Iteración creada para la semana ${semana}`);
  location.hash = `${BASE}/${destino.id}/anuncios/${n.id}`;
  return n;
}

function Anuncios({ plan, anuncios, sub, ctx }) {
  const { db, yo } = ctx;
  const abierto = anuncios.find((a) => a.id === sub);
  const sems = semanasDe(plan.mes);
  const [sem, setSem] = useState(abierto?.semana || semanaActual(plan.mes, hoyISO()));
  if (sub) return abierto ? html`<${Anuncio} key=${abierto.id} a=${abierto} plan=${plan} ctx=${ctx} />` : html`<section class="pt-panel"><p class="pt-vacio">Este anuncio ya no existe.</p><a class="btn" href=${`${BASE}/${plan.id}/anuncios`}>Ver anuncios</a></section>`;
  const l = anuncios.filter((a) => a.semana === sem);
  const crear = (tipo) => { const n = guardarCpg('cpg_anuncios', nuevoAnuncio(plan, sem, tipo), yo); location.hash = `${BASE}/${plan.id}/anuncios/${n.id}`; };
  return html`<${Semanas} sems=${sems} sem=${sem} setSem=${setSem} cuenta=${(n) => anuncios.filter((a) => a.semana === n).length} />
    <section class="pt-panel"><h2 class="pt-h">Semana ${sem} <span class="num">${l.length}</span></h2>
      ${l.length ? html`<ul class="cp-lista cg-ads">${l.map((a) => html`<li key=${a.id}><a class="cg-fila" href=${`${BASE}/${plan.id}/anuncios/${a.id}`}><b>${a.nombre || 'Anuncio sin nombre'}</b>
        <small>${[(plan.campanas || []).find((c) => c.id === a.campana)?.nombre, a.tipo === 'busqueda' ? 'Búsqueda' : FORMATOS.find((f) => f[0] === a.formato)?.[1]].filter(Boolean).join(' · ')}</small></a><${Etq} e=${estadoAnuncio(a, db)} /></li>`)}</ul>` : html`<p class="pt-vacio">Sin anuncios esta semana.</p>`}
      <div class="cg-acc"><button class="btn prim" onClick=${() => crear('social')}>${I('mas')}Anuncio de social</button><button class="btn" onClick=${() => crear('busqueda')}>${I('buscar')}Anuncio de búsqueda</button></div></section>`;
}
const Semanas = ({ sems, sem, setSem, cuenta }) => html`<div class="segmentado cg-sems" role="tablist">${sems.map((s) => html`<button key=${s.n} role="tab" aria-selected=${sem === s.n} aria-pressed=${sem === s.n} onClick=${() => setSem(s.n)}>S${s.n}<small>${s.desde}–${s.hasta}</small>${cuenta(s.n) ? html`<em>${cuenta(s.n)}</em>` : null}</button>`)}</div>`;

function Contador({ t, max, tope }) {
  const l = lineas(t); const mal = l.filter((x) => x.length > max);
  return html`<small class=${mal.length || l.length > tope ? 'cg-mal' : ''}>${l.length} de ${tope}${mal.length ? ` · ${mal.length === 1 ? 'uno pasa' : mal.length + ' pasan'} de ${max}: «${mal[0].slice(0, 40)}» (${mal[0].length})` : ` · máx. ${max} caracteres, uno por línea`}</small>`;
}

function Anuncio({ a, plan, ctx }) {
  const { db, yo, toast } = ctx;
  const [nota, setNota] = useState('');
  const [cambio, setCambio] = useState('');
  const [pidiendo, setPidiendo] = useState(false);
  const manda = apruebaPlan(plan, yo);
  const est = estadoAnuncio(a, db);
  const fijo = !!a.alAire; // lo que ya salió no se reescribe: se itera
  const poner = (x) => guardarCpg('cpg_anuncios', { ...a, ...x }, yo);
  const editar = (x) => { const reabre = a.estado === 'aprobado'; poner({ ...x, ...(reabre ? { estado: 'borrador', aprobo: null } : {}) }); if (reabre) toast('Cambió: hay que aprobarlo otra vez'); };
  const ruta = `${BASE}/${plan.id}/anuncios/${a.id}`;
  const dicho = (texto) => ({ comentarios: [...(a.comentarios || []), { quien: yo, cuando: new Date().toISOString(), texto }] });
  const revisar = (f) => { const x = faltaEn(a); if (x) return toast(x); f(); };
  const pieza = piezaDe(db, a);
  const marca = (db.studio_marcas || []).find((m) => m.id === plan.marca);
  const itera = a.iteraDe && (db.cpg_anuncios || []).find((x) => x.id === a.iteraDe);
  const hijas = (db.cpg_anuncios || []).filter((x) => x.iteraDe === a.id);
  const pedirArte = async () => {
    if (pidiendo) return;
    if (!marca) return toast('Liga la marca de Studio en Plan › Quién aprueba, quién lo ve y marca');
    setPidiendo(true);
    try {
      const video = a.formato === 'reel';
      const men = (plan.mensajes || []).find((m) => m.id === a.mensaje);
      const brief = [`Anuncio de pauta. Texto EXACTO en el gráfico: «${a.hook}».`, `Llamada a la acción dentro del creativo: «${a.cta}».`, men?.mensaje && `Mensaje clave: ${men.mensaje}`, (a.icp || men?.icp) && `Le habla a: ${a.icp || men.icp}`, a.objetivo && `Objetivo: ${a.objetivo}`, a.sugerencia && `Sugerencia creativa: ${a.sugerencia}`, a.cambio && `Cambio contra la versión anterior: ${a.cambio}`].filter(Boolean).join('\n');
      let prompt = null;
      if (!video) { await import('./studio.js?v=202612301600'); prompt = (await import('./studio-redes.js?v=202612301600')).promptPieza; }
      const p = guardarStudio('studio_piezas', { marca: marca.id, red: 'Instagram', fecha: null, hora: '10:00', formato: a.formato, tipoVideo: video ? 'animacion' : undefined, duracion: video ? 15 : undefined, tema: a.nombre, brief, copy: a.copy, detalles: { cta: a.cta },
        motor: 'Claude', estado: video ? 'idea' : 'produccion', versiones: [], comentarios: [{ quien: yo, cuando: new Date().toISOString(), texto: 'Arte pedido desde el módulo CPG', sistema: true }], origenCpg: { plan: plan.id, anuncio: a.id } }, yo);
      if (!video) guardarStudio('studio_encargos', { tipo: 'pieza', pieza: p.id, marca: marca.id, prompt: prompt(p, marca, db, 'Claude'), indicaciones: '', estado: 'pendiente' }, yo);
      poner({ pieza: p.id });
      toast(video ? 'Pieza creada en Studio: ahí se elige cómo producir el video' : 'Arte pedido a Studio');
    } catch (_) { toast('No se pudo abrir Studio. Intenta otra vez'); } finally { setPidiendo(false); }
  };
  const alAire = () => {
    if (est.id !== 'listo' && !confirm('El arte de Studio todavía no está aprobado. ¿Ya salió con un arte propio?')) return;
    poner({ alAire: hoyISO(), ...dicho('Lo marcó al aire') });
  };
  const social = a.tipo !== 'busqueda';
  return html`<section class="pt-panel"><div class="cg-cab"><a class="btn chico" href=${`${BASE}/${plan.id}/anuncios`}>${I('flecha')}Anuncios</a><${Etq} e=${est} /><span class="cg-sub">Versión ${a.version || 1}${itera ? html` · viene de <a href=${`${BASE}/${itera.plan}/anuncios/${itera.id}`}>${itera.nombre || 'la anterior'}</a>` : ''}</span></div>
    ${a.cambio && html`<p class="cg-dif bien"><b>Qué cambia:</b> ${a.cambio}</p>`}
    <fieldset class="cg-form" disabled=${fijo}><div class="st-campos">
      <${Campo} t="Nombre del anuncio"><${Texto} v=${a.nombre} poner=${(v) => editar({ nombre: v })} /><//>
      <${Campo} t="Campaña"><${Lista} v=${a.campana} vacio="Elige…" ops=${(plan.campanas || []).map((c) => [c.id, c.nombre || c.plataforma])} poner=${(v) => poner({ campana: v })} /><//>
      <${Campo} t="Conjunto de anuncios"><${Texto} v=${a.conjunto} poner=${(v) => poner({ conjunto: v })} /><//>
      <${Campo} t="Semana de lanzamiento"><${Lista} v=${String(a.semana)} ops=${semanasDe(plan.mes).map((s) => [String(s.n), `Semana ${s.n} (${s.desde}–${s.hasta})`])} poner=${(v) => poner({ semana: Number(v) })} /><//>
      <${Campo} t="Mensaje clave"><${Lista} v=${a.mensaje} vacio="Elige…" ops=${(plan.mensajes || []).filter((m) => m.estado === 'aprobado' || m.id === a.mensaje).map((m) => [m.id, (m.mensaje || '').slice(0, 70)])} poner=${(v) => editar({ mensaje: v, icp: a.icp || (plan.mensajes || []).find((m) => m.id === v)?.icp || '' })} /><//>
      ${social && html`<${Campo} t="Formato"><${Lista} v=${a.formato} ops=${FORMATOS} poner=${(v) => editar({ formato: v })} /><//>`}
      <${Campo} t="ICP"><${Texto} v=${a.icp} poner=${(v) => editar({ icp: v })} /><//>
      <${Campo} t="Objetivo del anuncio"><${Texto} v=${a.objetivo} poner=${(v) => editar({ objetivo: v })} /><//></div>
      ${social ? html`<${Campo} t="Copy"><${Texto} area="4" v=${a.copy} poner=${(v) => editar({ copy: v })} /><//>
        <div class="st-campos"><${Campo} t="Hook (texto exacto en el gráfico)"><${Texto} v=${a.hook} poner=${(v) => editar({ hook: v })} /><//><${Campo} t="CTA"><${Lista} v=${a.cta} ops=${CTAS} poner=${(v) => editar({ cta: v })} /><//></div>
        <${Campo} t="Sugerencia creativa"><${Texto} area="2" v=${a.sugerencia} poner=${(v) => editar({ sugerencia: v })} /><//>`
      : html`<div class="st-campos"><${Campo} t="Keywords (una por línea)"><${Texto} area="3" v=${a.keywords} poner=${(v) => editar({ keywords: v })} /><//><${Campo} t="Concordancia"><${Lista} v=${a.concordancia} ops=${['Exacta', 'De frase', 'Amplia']} poner=${(v) => editar({ concordancia: v })} /><//></div>
        <${Campo} t="Títulos"><${Texto} area="5" v=${a.titulos} poner=${(v) => editar({ titulos: v })} /><${Contador} t=${a.titulos} max=${30} tope=${15} /><//>
        <${Campo} t="Descripciones"><${Texto} area="4" v=${a.descripciones} poner=${(v) => editar({ descripciones: v })} /><${Contador} t=${a.descripciones} max=${90} tope=${4} /><//>
        <div class="st-campos"><${Campo} t="URL final"><${Texto} v=${a.url} poner=${(v) => editar({ url: v.trim() })} ph="https://" /><//><${Campo} t="Textos destacados"><${Texto} area="3" v=${a.destacados} poner=${(v) => editar({ destacados: v })} /><${Contador} t=${a.destacados} max=${25} tope=${10} /><//></div>`}
    </fieldset></section>

    <section class="pt-panel"><h2 class="pt-h">Qué sigue</h2>
      ${!fijo && a.estado !== 'aprobado' && html`${manda && a.estado === 'revision' && html`<${Campo} t="Qué cambiar"><textarea class="control" rows="2" value=${nota} onInput=${(e) => setNota(e.target.value)}></textarea><//>`}
        <div class="cg-acc">${manda ? html`<button class="btn prim" onClick=${() => revisar(() => { poner({ estado: 'aprobado', aprobo: yo, ...dicho('Aprobó') }); if (!mismaPersona(a.por, yo)) avisoCpg(a.por, `${corto(db, yo)} aprobó «${a.nombre}».`, ruta); })}>${I('check')}Aprobar</button>
          ${a.estado === 'revision' && html`<button class="btn" onClick=${() => { if (!nota.trim()) return toast('Escribe qué cambiar'); poner({ estado: 'cambios', ...dicho(nota.trim()) }); if (!mismaPersona(a.por, yo)) avisoCpg(a.por, `${corto(db, yo)} pidió cambios en «${a.nombre}».`, ruta); setNota(''); }}>Pedir cambios</button>`}`
        : a.estado === 'revision' ? html`<p class="pt-vacio">Lo está revisando ${corto(db, plan.aprueba)}.</p>` : html`<button class="btn prim" onClick=${() => revisar(() => { poner({ estado: 'revision', ...dicho('Mandó a aprobación') }); avisoCpg(plan.aprueba, `${corto(db, yo)} mandó «${a.nombre}» a aprobación.`, ruta); toast('Mandado a aprobación'); })}>Mandar a aprobación</button>`}</div>`}
      ${!fijo && a.estado === 'aprobado' && html`<div class="cg-acc">
        ${social && !pieza && html`<button class="btn prim" disabled=${pidiendo} onClick=${pedirArte}>${I('diseno')}${pidiendo ? 'Pidiendo…' : 'Pedir arte a Studio'}</button>`}
        <button class=${'btn' + (est.id === 'listo' ? ' prim' : '')} onClick=${alAire}>${I('enviar')}Marcar al aire</button></div>
        <p class="pt-nota">Se sube a mano en ${(plan.campanas || []).find((c) => c.id === a.campana)?.plataforma || 'la plataforma'}; aquí solo se registra.</p>`}
      ${pieza && html`<p><a class="btn chico" href=${'#/studio/pieza/' + pieza.id}>${I('diseno')}Ver el arte en Studio</a></p>`}
      ${fijo && html`<div class="st-campos"><${Campo} t="Enlace del anuncio"><${Texto} v=${a.enlace} poner=${(v) => poner({ enlace: v.trim() })} ph="https://" /><//>
          <${Campo} t="Resultado"><${Lista} v=${a.resultado} ops=${RESULTADOS} poner=${(v) => poner({ resultado: v })} /><//></div>
        <${Campo} t="Qué aprendimos"><${Texto} area="2" v=${a.aprendizaje} poner=${(v) => poner({ aprendizaje: v })} /><//>
        ${a.resultado !== 'sin' && html`<${Campo} t="Qué cambia en la siguiente versión"><textarea class="control" rows="2" value=${cambio} onInput=${(e) => setCambio(e.target.value)} placeholder="Una sola cosa: hook, imagen, público…"></textarea><//>
          <div class="cg-acc"><button class="btn prim" onClick=${() => (cambio.trim() ? iterar(a, plan, ctx, cambio.trim()) : toast('Escribe qué cambia'))}>${I('repetir')}Crear iteración</button></div>`}`}
      ${hijas.length > 0 && html`<p class="cg-sub">Iteraciones: ${hijas.map((h, i) => html`${i ? ' · ' : ''}<a href=${`${BASE}/${h.plan}/anuncios/${h.id}`}>${h.nombre}</a>`)}</p>`}
      ${(a.comentarios || []).length > 0 && html`<ul class="cg-hist">${a.comentarios.slice(-6).map((x, i) => html`<li key=${i}><b>${corto(db, x.quien)}</b> ${x.texto}</li>`)}</ul>`}
      ${!fijo && !pieza && html`<button class="btn chico peligro" onClick=${() => { if (confirm('¿Borrar este anuncio?')) { location.hash = `${BASE}/${plan.id}/anuncios`; quitarCpg('cpg_anuncios', a.id); } }}>Borrar</button>`}
    </section>`;
}

// ---------- Cierre semanal: captura, scorecard y qué se itera ----------
function Cierre({ plan, cambiar, anuncios, ctx }) {
  const { db, yo } = ctx;
  const sems = semanasDe(plan.mes);
  const [sem, setSem] = useState(semanaActual(plan.mes, hoyISO()));
  const [metas, setMetas] = useState(false);
  const docs = sems.map((s) => (db.cpg_semanas || []).find((x) => x.plan === plan.id && x.semana === s.n) || null);
  const d = docs[sem - 1];
  const tiene = (x) => !!x && Object.values(x.valores || {}).some(hay);
  const capturadas = docs.filter(tiene).length;
  const poner = (x) => guardarCpg('cpg_semanas', { ...(d || { id: `sm-${plan.id}-${sem}`, plan: plan.id, cliente: plan.cliente, semana: sem, valores: {} }), ...x }, yo);
  const umbral = (k, n, v) => cambiar({ umbrales: { ...plan.umbrales, [k]: { ...(plan.umbrales?.[k] || {}), [n]: v } } });
  const alAire = anuncios.filter((a) => a.alAire && a.semana === sem);
  const grupos = [...new Set(INDICADORES.map((k) => k.g))];
  return html`<${Semanas} sems=${sems} sem=${sem} setSem=${setSem} cuenta=${(n) => (tiene(docs[n - 1]) ? '✓' : 0)} />
    <section class="pt-panel"><h2 class="pt-h">Datos de la semana ${sem} <${Info} t="Solo totales de la semana, tal como salen de Meta, Google y SCORE. Deja vacío lo que no tengas: vacío no es cero. Nunca datos de pacientes." /></h2>
      ${CAPTURA.map((g) => html`<h3 class="cg-g">${g.g}</h3><div class="cg-cap">${g.campos.map(([id, t]) => html`<${Campo} key=${sem + id} t=${t}><${Numero} v=${d?.valores?.[id]} poner=${(v) => poner({ valores: { ...(d?.valores || {}), [id]: v } })} /><//>`)}</div>`)}
      <${Campo} t="Hallazgos y ajustes"><${Texto} key=${sem} area="2" v=${d?.nota} poner=${(v) => poner({ nota: v })} /><//></section>
    <section class="pt-panel"><h2 class="pt-h">Scorecard <${Info} t="Se calcula con los totales, no con el promedio de cada semana. En lo que se acumula (citas, monto vendido), la meta se reparte entre las semanas del mes y el total se compara contra las semanas ya capturadas." /><button class="btn chico cg-der" aria-pressed=${metas} onClick=${() => setMetas(!metas)}>${metas ? 'Listo' : 'Definir metas'}</button></h2>
      <div class="cg-tabla"><table class="ta-tabla cg-sc"><thead><tr><th>Indicador</th>${metas ? html`<th>Súper verde</th><th>Verde</th><th>Amarillo</th>` : html`${sems.map((s) => html`<th key=${s.n}>S${s.n}</th>`)}<th>Mes</th><th>Meta verde</th><th>Cumplimiento</th>`}</tr></thead><tbody>
        ${grupos.map((g) => html`<tr key=${g} class="cg-gfila"><td colspan=${metas ? 4 : sems.length + 4}>${g}</td></tr>${INDICADORES.filter((k) => k.g === g).map((k) => {
          const u = plan.umbrales?.[k.id]; const parte = capturadas / sems.length;
          if (metas) return html`<tr key=${k.id}><td>${k.t} <small>${k.f === '#' || k.f === 'x' ? '' : k.f}${k.menos ? ' · menos es mejor' : ''}${esSuma(k) ? ' · del mes' : ''}</small>${!umbralEnOrden(k, u) && html`<small class="cg-mal"> Revisa el orden</small>`}</td>${['super', 'verde', 'amarillo'].map((n) => html`<td key=${n}><${Numero} v=${u?.[n]} aria-label=${`${k.t}, ${n}`} poner=${(v) => umbral(k.id, n, v)} /></td>`)}</tr>`;
          const mes = valorDe(k, docs.filter(Boolean).map((x) => x.valores || {}));
          const meta = hay(u?.verde) ? Number(u.verde) * (esSuma(k) ? parte : 1) : null;
          const cumple = mes === null || !meta ? null : k.menos ? (mes > 0 ? (meta / mes) * 100 : null) : (mes / meta) * 100;
          const celda = (v, p) => { const n = nivelDe(k, v, u, p); return html`<span class=${n ? 'md-est cg-' + n : ''} title=${n ? NIVEL[n] : null}>${formatoValor(k, v)}</span>`; };
          return html`<tr key=${k.id}><td>${k.t}</td>${docs.map((x, i) => html`<td key=${i} class="num">${celda(x ? valorDe(k, [x.valores || {}]) : null, 1 / sems.length)}</td>`)}<td class="num">${celda(mes, parte)}</td><td class="num">${hay(u?.verde) ? formatoValor(k, Number(u.verde)) : 'Por definir'}</td><td class="num">${cumple === null ? '—' : Math.round(cumple) + ' %'}</td></tr>`; })}`)}
      </tbody></table></div></section>
    <section class="pt-panel"><h2 class="pt-h">Anuncios al aire de la semana ${sem} <span class="num">${alAire.length}</span></h2>
      ${alAire.length ? html`<ul class="cp-lista cg-ads">${alAire.map((a) => html`<li key=${a.id}><a class="cg-fila" href=${`${BASE}/${plan.id}/anuncios/${a.id}`}><b>${a.nombre}</b><small>${a.aprendizaje || (a.resultado === 'sin' ? 'Falta evaluarlo' : 'Falta escribir qué aprendimos')}</small></a>
        <div class="cg-res3"><${Lista} v=${a.resultado} aria-label=${`Resultado de ${a.nombre}`} ops=${RESULTADOS} poner=${(v) => guardarCpg('cpg_anuncios', { ...a, resultado: v }, yo)} /></div></li>`)}</ul>` : html`<p class="pt-vacio">Ninguno marcado al aire esta semana.</p>`}</section>`;
}
