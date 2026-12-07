// Inicio del rediseño (spec 28 nov · secciones 3.1 a 3.8), de arriba hacia abajo:
// encabezado · banner Objetivos 2027 · 4 indicadores · Clientes activos / potenciales / proyectos internos ·
// Lo que está pasando · Hoy (60 %) y columna derecha (40 %): Foco, Agenda, Correo y Minutas por revisar.
// Regla de dinero: la ÚNICA cifra financiera de Spark225 en todo el Portal es la del banner (WIG y Venta 2027).
import { Composicion } from './bloques.js?v=202612071500';
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar } from './ui.js?v=202612071500';
import { hoyISO, sumarDias } from './datos.js?v=202612071500';
import { reglas, tx } from './store.js?v=202612071500';
import { vigentes, participa, visiblePara, esAdmin, cumplimiento, objetivosVigentes, historialObjetivos, publicarObjetivos,
  etapaCliente, semaforoCliente, semaforoProyecto, saludProyecto, SEMAFORO, mismaPersona, minutaPendientePara, misAcuerdosAbiertos } from './store.js?v=202612071500';
import { WidgetSuelto } from './widgets.js?v=202612071500';
import { tipoProyecto } from './proyectos-carpetas.js?v=202612071500';
import { guardarPrefs as guardarPrefsPy } from './store.js?v=202612071500';
import { agrupar, ListaAgrupada } from './portal-nav.js?v=202612071500';

const fmt = (o) => new Intl.DateTimeFormat('es-MX', o);
const lunesDe = (iso) => { const d = new Date(iso + 'T12:00:00'); return sumarDias(iso, -((d.getDay() + 6) % 7)); };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const moneda = (n) => (n === null || n === undefined || n === '' || isNaN(n) ? '—'
  : n >= 1e6 ? `$${(n / 1e6).toFixed(1).replace(/\.0$/, '')} M` : n >= 1e3 ? `$${Math.round(n / 1e3)} K` : `$${Math.round(n)}`);
const num = (v) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));
const pct = (x) => (x === null || !isFinite(x) ? null : Math.max(0, Math.min(100, Math.round(x * 100))));

// ---------- Cálculos del banner ----------
// % WIG = (MRR real − punto de partida) ÷ (meta − punto de partida). Nunca MRR real ÷ meta.
export function calcularObjetivos(o) {
  if (!o) return null;
  const meta = num(o.metaWig), partida = num(o.partidaWig), real = num(o.mrrReal);
  const metaV = num(o.metaVenta), acum = num(o.ventaAcum);
  const [anio, mes] = (o.mesCierre || '').split('-').map(Number);
  const pctWig = meta !== null && partida !== null && real !== null && meta !== partida ? pct((real - partida) / (meta - partida)) : null;
  const pctVenta = metaV && acum !== null ? pct(acum / metaV) : null;
  // Marca de venta: el % acumulado del Budget para el mes de cierre (lo captura el admin; no es línea recta).
  const marcaVenta = mes ? num((o.budgetMes || [])[mes - 1]) : null;
  // Marca WIG: el campamento del trimestre en curso, como posición en la barra.
  const trimestre = mes ? Math.ceil(mes / 3) : null;
  const camp = trimestre ? num((o.campamentos || [])[trimestre - 1]) : null;
  const marcaWig = camp !== null && meta !== null && partida !== null && meta !== partida ? pct((camp - partida) / (meta - partida)) : null;
  const ultimoDia = anio && mes ? new Date(anio, mes, 0) : null;
  return { meta, partida, real, metaV, acum, pctWig, pctVenta, marcaVenta, marcaWig, camp, trimestre, ultimoDia };
}

function Banner({ ctx, editar }) {
  const publicado = objetivosVigentes();
  // Spec 2 dic: el banner siempre se ve con la estructura del mockup; sin cifras publicadas muestra «—».
  const o = publicado || { lema: 'Health for All' };
  const c = calcularObjetivos(o);
  const admin = esAdmin(ctx.yo);
  const iniciativas = (o?.iniciativas || []).filter(Boolean).slice(0, 5);
  return html`<section class="ob-banner" aria-label="Objetivos 2027">
    <div class="ob-top"><span class="ob-etq">Objetivos 2027 · ${o.lema || 'Health for All'}</span>${admin && html`<button class="ob-editar" onClick=${editar}>${I('ajustes')}Editar</button>`}</div>
    ${html`
      <div class="ob-cuerpo">
        <div class="ob-wig">
          <p class="ob-etq-i">MRR (WIG)</p><p class="ob-grande num">${moneda(c.meta)}<small> · meta a diciembre 2027</small></p>
          <div class="ob-barra naranja"><i style=${`width:${c.pctWig ?? 0}%`}></i>${c.marcaWig !== null && html`<b class="ob-marca" style=${`left:${c.marcaWig}%`} title=${`Campamento T${c.trimestre}: ${moneda(c.camp)}`}></b>`}</div>
          <p class="ob-peq num">${c.pctWig !== null ? `${c.pctWig} % · MRR real ${moneda(c.real)}` : 'Sin MRR real capturado'}${c.camp !== null ? ` · campamento T${c.trimestre}: ${moneda(c.camp)}` : ''}</p>
        </div>
        <div class="ob-venta">
          <p class="ob-etq-i">Venta 2027</p><p class="ob-medio num">${moneda(c.metaV)}<small> · meta anual</small></p>
          <div class="ob-barra gris"><i style=${`width:${c.pctVenta ?? 0}%`}></i>${c.marcaVenta !== null && html`<b class="ob-marca" style=${`left:${Math.min(100, c.marcaVenta)}%`}></b>`}</div>
          <p class="ob-peq num">${c.pctVenta !== null ? `${c.pctVenta} % · venta acumulada` : 'Sin venta acumulada capturada'}${c.marcaVenta !== null ? ` · Debíamos ${c.marcaVenta} %` : ''}</p>
        </div>
      </div>
      ${iniciativas.length > 0 && html`<ol class="ob-inic">${iniciativas.map((t, i) => html`<li key=${i}><b>${i + 1}</b>${t}</li>`)}</ol>`}
      <p class="ob-pie">${!publicado ? (admin ? 'Cifras por publicar: captúralas con «Editar» al cierre del mes.' : 'Dirección publica las cifras con cada cierre mensual.')
        : `${c.ultimoDia ? `Avance al cierre del ${fmt({ day: 'numeric', month: 'long', year: 'numeric' }).format(c.ultimoDia)}` : 'Sin mes de cierre'} · publicado el ${fmt({ day: 'numeric', month: 'long' }).format(new Date(o.publicado))}`}</p>`}
  </section>`;
}

export function EditorObjetivos({ ctx, cerrar }) {
  const o = objetivosVigentes() || {};
  const [v, setV] = useState({
    metaWig: o.metaWig ?? '', partidaWig: o.partidaWig ?? '', mrrReal: o.mrrReal ?? '', metaVenta: o.metaVenta ?? '', ventaAcum: o.ventaAcum ?? '',
    mesCierre: o.mesCierre || '', budgetMes: o.budgetMes?.length === 12 ? o.budgetMes : Array(12).fill(''), campamentos: o.campamentos?.length === 4 ? o.campamentos : Array(4).fill(''),
    iniciativas: o.iniciativas?.length ? [...o.iniciativas, '', '', '', '', ''].slice(0, 5) : Array(5).fill(''), lineaFija: o.lineaFija || '', lema: o.lema || '',
  });
  const p = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const pi = (k, i) => (e) => { const l = [...v[k]]; l[i] = e.target.value; setV({ ...v, [k]: l }); };
  const hist = historialObjetivos().slice(0, 6);
  const guardar = () => {
    const r = publicarObjetivos({ ...v, iniciativas: v.iniciativas.map((t) => t.trim()).filter(Boolean) }, ctx.yo);
    if (!r.ok) return ctx.toast(r.motivo);
    ctx.toast('Objetivos publicados'); cerrar();
  };
  const campo = (k, t, tipo = 'number') => html`<label class="ob-campo"><span>${t}</span><input class="control" type=${tipo} value=${v[k]} onInput=${p(k)} /></label>`;
  return html`<div class="velo" onClick=${cerrar}></div>
  <div class="hoja ob-editor" role="dialog" aria-label="Editar objetivos 2027">
    <h2>Objetivos 2027</h2>
    <p class="ob-ayuda">El real se captura una vez al mes, después del cierre financiero del día 5. Lo ve todo el equipo en el banner de Inicio.</p>
    <div class="ob-rejilla">
      ${campo('metaWig', 'Meta WIG (MRR)')}${campo('partidaWig', 'Punto de partida MRR')}${campo('mrrReal', 'MRR real')}
      ${campo('lema', 'Lema (aparece junto a «Objetivos 2027»)', 'text')}${campo('metaVenta', 'Meta de venta anual')}${campo('ventaAcum', 'Venta acumulada')}${campo('mesCierre', 'Mes de cierre', 'month')}
    </div>
    <p class="ob-sub">% de Budget acumulado por mes</p>
    <div class="ob-meses">${MESES.map((m, i) => html`<label key=${m} class="ob-campo chico"><span>${m.slice(0, 3)}</span><input class="control" type="number" value=${v.budgetMes[i]} onInput=${pi('budgetMes', i)} /></label>`)}</div>
    <p class="ob-sub">Campamentos de MRR por trimestre</p>
    <div class="ob-meses">${[0, 1, 2, 3].map((i) => html`<label key=${i} class="ob-campo chico"><span>T${i + 1}</span><input class="control" type="number" value=${v.campamentos[i]} onInput=${pi('campamentos', i)} /></label>`)}</div>
    <p class="ob-sub">Iniciativas del OPSP (máximo 5)</p>
    ${v.iniciativas.map((t, i) => html`<input key=${i} class="control ob-inic-in" placeholder=${`Iniciativa ${i + 1}`} value=${t} onInput=${pi('iniciativas', i)} />`)}
    <p class="ob-sub">Línea fija en «Lo que está pasando» (opcional)</p>
    <input class="control" value=${v.lineaFija} onInput=${p('lineaFija')} />
    ${hist.length > 0 && html`<details class="ob-hist"><summary>Historial de publicaciones (${hist.length})</summary><ul>${hist.map((h) => html`<li key=${h.id}>${fmt({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(h.publicado))} · ${ctx.db.personas.find((x) => x.id === h.publicadoPor)?.corto || ''} · MRR real ${moneda(num(h.mrrReal))} · venta ${moneda(num(h.ventaAcum))}</li>`)}</ul></details>`}
    <div class="ob-botones"><button class="btn fantasma" onClick=${cerrar}>Cancelar</button><button class="btn prim" onClick=${guardar}>Guardar y publicar</button></div>
  </div>`;
}

// ---------- Indicadores (Daily 4 dic: cada tarjeta abre su lista) ----------
function Indicadores({ ctx, hoy, ver }) {
  const todas = vigentes().filter((a) => a.cliente !== 'personal' && visiblePara(a, ctx.yo));
  const cu = cumplimiento((a) => a.cliente !== 'personal', hoy, 90);
  const lunes = lunesDe(hoy);
  const cerradas = todas.filter((a) => a.estatus === 'hecho' && (a.entregaReal || (a.cerrada || '').slice(0, 10)) >= lunes);
  // Vencidas ejecutables: las de espera de OC ya vienen sin fecha (no cuentan).
  const vencidas = todas.filter((a) => a.estatus !== 'hecho' && !a.sinFecha && a.fecha < hoy);
  const nps = null; // Fuente: encuesta NPS de GoHighLevel (fase de Clientes). Sin encuesta no se inventa un número.
  const tarjeta = (t, v, s, cls = '', abrir) => abrir
    ? html`<button class=${'ind ind-clic ' + cls} onClick=${abrir} title="Ver la lista"><span class="ind-t">${t}</span><b class="ind-v num">${v}</b><small>${s}</small>${I('adelante', 'ind-ir')}</button>`
    : html`<div class=${'ind ' + cls}><span class="ind-t">${t}</span><b class="ind-v num">${v}</b><small>${s}</small></div>`;
  const tarde = cu.tarde.map((x) => x.a);
  return html`<section class="ind-fila" aria-label="Indicadores">
    ${tarjeta(tx('inicio.aTiempo'), cu.pct === null ? '—' : cu.pct + ' %', 'entrega vs fecha comprometida', cu.salud ? 'i-' + cu.salud : '',
      tarde.length ? () => ver({ titulo: 'Entregadas o vencidas fuera de fecha · 90 días', sub: `${cu.nATiempo} a tiempo · ${tarde.length} tarde`, tareas: tarde }) : null)}
    ${tarjeta(tx('inicio.cerradas'), cerradas.length, 'desde el lunes', '', cerradas.length ? () => ver({ titulo: 'Cerradas desde el lunes', tareas: cerradas }) : null)}
    ${tarjeta(tx('inicio.vencidas'), vencidas.length, 'sin contar espera de OC', vencidas.length ? 'i-riesgo' : '', vencidas.length ? () => ver({ titulo: 'Tareas vencidas', sub: 'Sin contar las que esperan orden de compra', tareas: vencidas }) : null)}
    ${tarjeta('NPS', nps === null ? '—' : nps, 'aún sin encuesta')}
  </section>`;
}

// Lista que abre cada indicador: por persona y por Cliente › Proyecto; cada tarea abre su panel.
export function HojaDetalle({ d, ctx, hoy, cerrar }) {
  const [quien, setQuien] = useState(null);
  const gente = [...new Set(d.tareas.map((a) => a.responsable))].map((id) => ctx.db.personas.find((p) => p.id === id)).filter(Boolean)
    .map((p) => ({ p, n: d.tareas.filter((a) => a.responsable === p.id).length })).sort((a, b) => b.n - a.n);
  const lista = quien ? d.tareas.filter((a) => a.responsable === quien) : d.tareas;
  return html`<div class="velo" onClick=${cerrar}></div>
  <div class="hoja ip-detalle" role="dialog" aria-modal="true" aria-label=${d.titulo}>
    <div class="fp-cab"><div><div class="hoja-t">${d.titulo} <span class="num tenue">${d.tareas.length}</span></div>${d.sub && html`<p class="hoja-p">${d.sub}</p>`}</div>
      <button class="icon-btn chico" onClick=${cerrar} aria-label="Cerrar">${I('x')}</button></div>
    ${gente.length > 1 && html`<div class="mt-chips ip-det-gente"><button class="chip-op" aria-pressed=${!quien} onClick=${() => setQuien(null)}>Todos</button>
      ${gente.map((x) => html`<button key=${x.p.id} class="per-op" aria-pressed=${quien === x.p.id} onClick=${() => setQuien(quien === x.p.id ? null : x.p.id)}><${Avatar} p=${x.p} />${x.p.corto}<em class="num">${x.n}</em></button>`)}</div>`}
    <div class="ip-det-lista"><${ListaAgrupada} grupos=${agrupar(lista, ctx, hoy)} ctx=${{ ...ctx, abrir: (id) => { cerrar(); ctx.abrir(id); } }} hoy=${hoy} conResponsable=${true} /></div>
  </div>`;
}

// ---------- Clientes activos · Clientes potenciales · Proyectos internos ----------
function TarjetasCuentas({ ctx, hoy }) {
  const { db, yo } = ctx;
  const vivas = vigentes().filter((a) => a.estatus !== 'hecho');
  const estoyEnCliente = (cid) => vivas.some((a) => a.cliente === cid && participa(a, yo)) || mismaPersona(db.clientes.find((c) => c.id === cid)?.responsable, yo);
  const dato = (cid) => {
    const s = semaforoCliente(cid, hoy);
    const peor = s.proyectos.find((x) => x.s === s.estado);
    if (!peor) return 'sin proyectos activos';
    if (s.estado === 'espera') return `${peor.p.nombre} · espera de cliente`;
    const sp = saludProyecto(peor.p, hoy);
    return `${peor.p.nombre} · ${sp.razones[0] || 'al día'}`;
  };
  const ORDEN = { riesgo: 0, espera: 1, atencion: 2, control: 3 };
  const tarjetaClientes = (titulo, etapa, href) => {
    const lista = db.clientes.filter((c) => etapaCliente(c) === etapa && !c.privado).map((c) => ({ c, s: semaforoCliente(c.id, hoy).estado }));
    const cuenta = (e) => lista.filter((x) => x.s === e).length;
    const peores = [...lista].sort((a, b) => ORDEN[a.s] - ORDEN[b.s]).slice(0, 2);
    const estoy = lista.filter((x) => estoyEnCliente(x.c.id)).length;
    return html`<a class="cta-card" href=${href}>
      <div class="cta-cab"><span>${titulo}</span>${estoy > 0 && html`<em class="cta-estoy">Estás en ${estoy}</em>`}</div>
      <b class="cta-n num">${lista.length}</b>
      <p class="cta-sema"><span class="s-control">● ${cuenta('control')}</span><span class="s-atencion">◆ ${cuenta('atencion')}</span><span class="s-riesgo">■ ${cuenta('riesgo')}</span>${cuenta('espera') ? html`<span class="s-espera">◼ ${cuenta('espera')}</span>` : null}</p>
      <ul>${peores.map((x) => html`<li key=${x.c.id}><i class=${'s-' + x.s}>${SEMAFORO[x.s].simbolo}</i><b>${x.c.nombre}</b><small>${dato(x.c.id)}</small></li>`)}</ul>
    </a>`;
  };
  // Proyectos de clientes (2 dic): los de ejecución con clientes, sin pre-venta ni internos, y sin los programas (cuentan sus unidades).
  const internos = db.proyectos.filter((p) => tipoProyecto(p, db) === 'clientes' && p.fase !== 'terminado' && !p.archivado && !String(p.id).startsWith('g-') && !db.proyectos.some((u) => u.programa === p.id))
    .map((p) => ({ p, s: semaforoProyecto(p, hoy) }));
  const cuentaP = (e) => internos.filter((x) => x.s === e).length;
  const estoyP = internos.filter((x) => vivas.some((a) => a.proyecto === x.p.id && participa(a, yo)) || mismaPersona(x.p.responsable, yo)).length;
  const peoresP = [...internos].sort((a, b) => ORDEN[a.s] - ORDEN[b.s]).slice(0, 2);
  return html`<section class="cta-fila">
    ${tarjetaClientes(tx('inicio.activos'), 'activo', '#/clientes')}
    ${tarjetaClientes(tx('inicio.potenciales'), 'potencial', '#/pipeline')}
    <a class="cta-card" href="#/clientes">
      <div class="cta-cab"><span>${tx('inicio.internos')}</span>${estoyP > 0 && html`<em class="cta-estoy">Estás en ${estoyP}</em>`}</div>
      <b class="cta-n num">${internos.length}</b>
      <p class="cta-sema"><span class="s-control">● ${cuentaP('control')}</span><span class="s-atencion">◆ ${cuentaP('atencion')}</span><span class="s-riesgo">■ ${cuentaP('riesgo')}</span>${cuentaP('espera') ? html`<span class="s-espera">◼ ${cuentaP('espera')}</span>` : null}</p>
      <ul>${peoresP.map((x) => html`<li key=${x.p.id}><i class=${'s-' + x.s}>${SEMAFORO[x.s].simbolo}</i><b>${x.p.nombre}</b><small>${saludProyecto(x.p, hoy).razones[0] || ''}</small></li>`)}</ul>
    </a>
  </section>`;
}

// ---------- Lo que está pasando (máximo 3 líneas, automáticas + 1 fijada por el Administrador) ----------
function LoQuePasa({ ctx, hoy }) {
  const { db } = ctx;
  const hace7 = sumarDias(hoy, -7), en7 = sumarDias(hoy, 7);
  const lineas = [];
  const fija = objetivosVigentes()?.lineaFija;
  if (fija) lineas.push({ tipo: 'logro', t: fija });
  (db.riesgos || []).filter((r) => r.estado === 'resuelto' && (r.fechaResuelto || r.actualizado || '').slice(0, 10) >= hace7).slice(0, 1).forEach((r) => lineas.push({ tipo: 'logro', t: `Se resolvió: ${r.titulo}`, href: '#/riesgos' }));
  db.proyectos.filter((p) => p.proximoHito && p.fechaProximoHito && p.fechaProximoHito >= hoy && p.fechaProximoHito <= en7).sort((a, b) => a.fechaProximoHito.localeCompare(b.fechaProximoHito)).slice(0, 1)
    .forEach((p) => lineas.push({ tipo: 'hito', t: `${p.nombre}: ${p.proximoHito} (${fmt({ day: 'numeric', month: 'short' }).format(new Date(p.fechaProximoHito + 'T12:00:00'))})`, href: '#/proyecto/' + p.id }));
  (db.riesgos || []).filter((r) => r.estado !== 'resuelto' && r.escalar).slice(0, 1).forEach((r) => lineas.push({ tipo: 'riesgo', t: r.titulo, href: r.proyecto ? '#/proyecto/' + r.proyecto : '#/riesgos' }));
  const vis = lineas.slice(0, 3);
  if (!vis.length) return null;
  const ico = { logro: html`<i class="lqp-ok">${I('check')}</i>`, hito: html`<i class="lqp-hito">${I('mapa')}</i>`, riesgo: html`<i class="lqp-riesgo">${I('alerta')}</i>` };
  return html`<section class="lqp" aria-label="Lo que está pasando"><h2 class="pt-h">${tx('inicio.lqp')}</h2>
    <ul>${vis.map((l, i) => html`<li key=${i}>${l.href ? html`<a class="lqp-a" href=${l.href}>${ico[l.tipo]}<span>${l.t}</span>${I('adelante', 'lqp-ir')}</a>` : html`${ico[l.tipo]}<span>${l.t}</span>`}</li>`)}</ul></section>`;
}

// ---------- Hoy: solo tus vencidas y las de hoy, por Cliente › Proyecto (máximo 8); arriba las «Por decidir» ----------
function Hoy({ ctx, hoy }) {
  const { yo } = ctx;
  const mias = vigentes().filter((a) => a.estatus !== 'hecho' && participa(a, yo) && visiblePara(a, yo));
  const hoyL = mias.filter((a) => !a.sinFecha && a.fecha <= hoy);
  const decidir = hoyL.filter((a) => a.fecha < sumarDias(hoy, -reglas().diasDecidir));
  const resto = hoyL.filter((a) => !decidir.includes(a));
  const enOC = mias.filter((a) => a.esperaOC).length;
  return html`<section class="pt-panel hoy-panel" aria-label="Hoy">
    <h2 class="pt-h">${tx('inicio.hoy')} <span class="num">${hoyL.length}</span></h2>
    ${decidir.length > 0 && html`<div class="por-decidir"><p>${I('alerta')}${tx('inicio.decidir', { n: reglas().diasDecidir })}</p>
      <${ListaAgrupada} grupos=${agrupar(decidir, ctx, hoy)} ctx=${ctx} hoy=${hoy} max=${4} /></div>`}
    ${resto.length ? html`<${ListaAgrupada} grupos=${agrupar(resto, ctx, hoy)} ctx=${ctx} hoy=${hoy} max=${Math.max(0, 8 - Math.min(decidir.length, 4))} />`
      : !decidir.length && html`<p class="pt-vacio">${tx('inicio.vacio')}</p>`}
    <div class="hoy-pie"><a href="#/mi">${tx('inicio.verTodo')} ${I('adelante')}</a>${enOC > 0 && html`<span>${enOC} ${enOC === 1 ? 'tarea' : 'tareas'} en espera de OC</span>`}</div>
  </section>`;
}

function MinutasPorRevisar({ ctx }) {
  const { db, yo } = ctx;
  // Daily 4 dic: solo las minutas donde tú tienes algo por decidir; desaparecen al decidirlo o al cerrarlas.
  const pend = db.minutas.filter((m) => minutaPendientePara(m, yo));
  return html`<section class="pt-panel mpr" aria-label="Minutas por revisar">
    <h2 class="pt-h">${tx('inicio.minutas')} <span class="num">${pend.length}</span></h2>
    ${pend.length === 0 ? html`<p class="pt-vacio">Nada por decidir.</p>` : html`<ul>${pend.slice(0, 5).map((m) => {
      const n = misAcuerdosAbiertos(m, yo).length;
      const dias = Math.max(0, Math.round((Date.now() - new Date(m.fecha)) / 864e5));
      return html`<li key=${m.id}><span><b>${m.titulo}</b><small>${dias === 0 ? 'hoy' : `hace ${dias} d`} · ${n} ${n === 1 ? 'tuyo por decidir' : 'tuyos por decidir'}</small></span><button class="btn chico prim" onClick=${() => ctx.abrirMinuta(m.id)}>Revisar</button></li>`;
    })}</ul>${pend.length > 5 ? html`<p class="pt-vacio">Y ${pend.length - 5} más.</p>` : ''}`}
  </section>`;
}

export function InicioPortal(ctx) {
  const { yo } = ctx;
  const hoy = hoyISO();
  const [editor, setEditor] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const mias = vigentes().filter((a) => a.estatus !== 'hecho' && participa(a, yo) && visiblePara(a, yo) && !a.sinFecha);
  const venc = mias.filter((a) => a.fecha < hoy).length, deHoy = mias.filter((a) => a.fecha === hoy).length;
  const fecha = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(hoy + 'T12:00:00')).replace(/ de (\d{4})$/, ' de $1');
  return html`<div class="inicio-portal">
    <header class="ip-cab">
      <button class="ip-buscar" onClick=${ctx.abrirBuscar}>${I('buscar')}<span>${tx('inicio.buscar')}</span></button>
      <div class="ip-dia"><h1>Hoy · ${fecha}</h1>
        <div class="ip-pastillas"><a href="#/mi" class=${'ip-p roja' + (venc ? '' : ' cero')}><b class="num">${venc}</b> vencidas</a><a href="#/mi" class=${'ip-p' + (deHoy ? '' : ' cero')}><b class="num">${deHoy}</b> para hoy</a></div>
      </div>
    </header>
    <${Composicion} pagina="inicio" ctx=${ctx} secciones=${{
      banner: html`<${Banner} ctx=${ctx} editar=${() => setEditor(true)} />`,
      indicadores: html`<${Indicadores} ctx=${ctx} hoy=${hoy} ver=${setDetalle} />`,
      cuentas: html`<${TarjetasCuentas} ctx=${ctx} hoy=${hoy} />`,
      loquepasa: html`<${LoQuePasa} ctx=${ctx} hoy=${hoy} />`,
      columnas: html`<div class="ip-cols">
      <div class="ip-izq"><${Hoy} ctx=${ctx} hoy=${hoy} /></div>
      <div class="ip-der">
        <${WidgetSuelto} tipo="foco" ctx=${ctx} hoy=${hoy} />
        <${WidgetSuelto} tipo="agenda" ctx=${ctx} hoy=${hoy} />
        <${WidgetSuelto} tipo="correo" ctx=${ctx} hoy=${hoy} />
        <${MinutasPorRevisar} ctx=${ctx} />
      </div>
    </div>`,
    }} />
    ${editor && html`<${EditorObjetivos} ctx=${ctx} cerrar=${() => setEditor(false)} />`}
    ${detalle && html`<${HojaDetalle} d=${detalle} ctx=${ctx} hoy=${hoy} cerrar=${() => setDetalle(null)} />`}
  </div>`;
}
