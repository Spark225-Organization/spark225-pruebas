// Portal Studio · bloque 5 · Investigación y reportes (16 dic 2026).
// Estudios por marca: competencia y mercado (Semrush), rendimiento de redes (Metricool), investigación médica (PubMed)
// y reporte mensual al cliente (todo junto). Claude los hace en el puente de la Mac; el resultado se ve aquí y en PDF.
// Cada hallazgo se puede convertir en una pieza de Redes, Video o SEO. Sin precios de Spark; cifras solo con fuente.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111700';
import { guardarStudio, quitarStudio, guardarMarca, guardarPrefs, prefsDe } from './store.js?v=202612111700';
import { enlaceArchivoStudio } from './nube.js?v=202612111700';
import { Cabecera, marcasDe, archivos } from './studio.js?v=202612111700';
import { puenteActivo } from './studio-redes.js?v=202612111700';
import { mdAHtml } from './studio-seo.js?v=202612111700';

export const TIPOS_ESTUDIO = [
  { id: 'competencia', t: 'Competencia y mercado', ico: 'brujula', con: 'Semrush', hace: 'Qué hacen los competidores, sus palabras clave y anuncios, y los huecos para la marca' },
  { id: 'redes', t: 'Rendimiento de redes', ico: 'grafica', con: 'Metricool', hace: 'Qué funcionó en el mes, alcance e interacción, y qué repetir' },
  { id: 'medica', t: 'Investigación médica', ico: 'salud', con: 'PubMed', hace: 'Evidencia con citas reales para contenido de salud; la revisa el médico' },
  { id: 'mensual', t: 'Reporte mensual', ico: 'documento', con: 'Semrush · Metricool', hace: 'Redes, SEO y anuncios del mes en un reporte para el cliente' },
];
const tipo = (id) => TIPOS_ESTUDIO.find((t) => t.id === id) || TIPOS_ESTUDIO[0];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesTxt = (m) => { if (!m) return ''; const [y, mm] = m.split('-').map(Number); return `${MESES[mm - 1]} ${y}`; };
const mesAnterior = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : '');
const ESTADO = { en_curso: 'En curso', borrador: 'Por revisar', revisado: 'Revisado', error: 'Con error' };
const encargoDe = (db, id) => (db.studio_encargos || []).filter((e) => e.tipo === 'estudio' && e.estudio === id).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
const enCurso = (e) => e && (e.estado === 'pendiente' || e.estado === 'trabajando');

// A qué formato de Studio va cada acción que propone Claude.
const DESTINO = {
  blog: { f: 'blog', red: 'Blog', sec: 'SEO' }, meta: { f: 'meta', red: 'Instagram', sec: 'SEO' }, google: { f: 'google', red: 'Sitio web', sec: 'SEO' },
  landing: { f: 'landing', red: 'Sitio web', sec: 'SEO' }, post: { f: 'post45', sec: 'Redes' }, carrusel: { f: 'carrusel', sec: 'Redes' },
  infografia: { f: 'infografia', sec: 'Redes' }, reel: { f: 'reel', red: 'Instagram', sec: 'Video' }, video: { f: 'reel', red: 'Instagram', sec: 'Video' },
};

// ---------- Lista de estudios de una marca ----------
export function Investigacion({ ctx, marcaId: fijo }) {
  const { db, yo, toast } = ctx;
  const marcas = marcasDe(db);
  const pref = prefsDe(yo).studioMarca;
  const [marcaId, setMarcaL] = useState(marcas.some((m) => m.id === fijo) ? fijo : marcas.some((m) => m.id === pref) ? pref : marcas[0]?.id);
  const [nuevo, setNuevo] = useState(null);
  const [ajustes, setAjustes] = useState(false);
  if (!marcas.length) return html`<${Cabecera} titulo="Investigación" sub="Competencia, redes, evidencia médica y reportes" />
    <section class="pt-panel"><p class="pt-vacio">Primero da de alta una marca.</p><a class="btn prim" href="#/studio/marca/nueva">Nueva marca</a></section>`;
  const m = marcas.find((x) => x.id === marcaId) || marcas[0];
  const setMarca = (v) => { setMarcaL(v); setNuevo(null); guardarPrefs(yo, { studioMarca: v }); };
  const estudios = (db.studio_estudios || []).filter((e) => e.marca === m.id).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''));
  const inv = m.investigacion || {};
  const pedir = (t, entrada) => {
    const titulo = t === 'mensual' || t === 'redes' ? `${tipo(t).t} · ${mesTxt(entrada.mes)}` : t === 'medica' ? `Evidencia: ${entrada.tema}` : `Competencia · ${m.nombre}`;
    const est = guardarStudio('studio_estudios', { id: 'es' + Math.random().toString(36).slice(2, 9), marca: m.id, tipo: t, titulo: titulo.slice(0, 120), entrada, estado: 'en_curso', hallazgosHechos: {} }, yo);
    guardarStudio('studio_encargos', { tipo: 'estudio', estudio: est.id, marca: m.id, estado: 'pendiente' }, yo);
    setNuevo(null);
    toast(puenteActivo(db) ? 'Pedido a Claude' : 'En fila: el puente está apagado');
    setTimeout(() => { location.hash = '#/studio/estudio/' + est.id; }, 400);
  };
  return html`<${Cabecera} titulo="Investigación" sub=${m.nombre}>
      <button class="btn" onClick=${() => setAjustes(!ajustes)}>${I('ajustes')}Datos de la marca</button><//>
    <div class="st-barra">
      ${fijo ? html`<a class="btn sr-sec" href="#/studio/investigacion">${I('adelante', 'rot-180')}Cambiar cliente</a>`
        : html`<select class="control chico" value=${m.id} aria-label="Marca" onChange=${(e) => setMarca(e.target.value)}>${marcas.map((x) => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}</select>`}
      <label class="st-check"><input type="checkbox" checked=${!!m.reporteAuto} onChange=${(e) => { guardarMarca({ ...m, reporteAuto: e.target.checked }, yo); toast(e.target.checked ? 'Reporte mensual automático encendido' : 'Reporte mensual automático apagado'); }} /><span>Reporte mensual automático (cada día 1, como borrador)</span></label>
    </div>
    ${ajustes && html`<${DatosMarca} m=${m} yo=${yo} toast=${toast} cerrar=${() => setAjustes(false)} />`}
    <div class="in-tipos">${TIPOS_ESTUDIO.map((t) => html`<button key=${t.id} class=${'in-tipo' + (nuevo === t.id ? ' activo' : '')} onClick=${() => setNuevo(nuevo === t.id ? null : t.id)}>
      ${I(t.ico)}<b>${t.t}</b><small>${t.hace}</small><em>${t.con}</em></button>`)}</div>
    ${nuevo && html`<${Pedir} key=${nuevo} t=${nuevo} m=${m} inv=${inv} toast=${toast} pedir=${pedir} cerrar=${() => setNuevo(null)} />`}
    <section class="pt-panel">
      <h2 class="pt-h">Estudios <span class="num">${estudios.length}</span></h2>
      ${estudios.length ? html`<div class="sr-lista">${estudios.map((e) => {
        const enc = encargoDe(db, e.id);
        const st = enCurso(enc) ? 'en_curso' : enc?.estado === 'error' && e.estado === 'en_curso' ? 'error' : e.estado;
        return html`<a key=${e.id} class="sr-fila" href=${'#/studio/estudio/' + e.id}><b>${fecha(e.creado)}</b><span class="in-chip">${tipo(e.tipo).t}</span><span>${e.titulo}${e.auto ? ' · automático' : ''}</span><span class="in-estado" data-e=${st}>${ESTADO[st] || st}</span></a>`; })}</div>`
        : html`<p class="pt-vacio">Elige arriba qué quieres investigar.</p>`}
    </section>`;
}

// Datos fijos de la marca para investigar (se guardan en la marca y los usa también el reporte automático).
function DatosMarca({ m, yo, toast, cerrar }) {
  const inv = m.investigacion || {};
  const [d, setD] = useState({ dominio: inv.dominio || '', competidores: inv.competidores || '', metricool: inv.metricool || '', pais: inv.pais || 'México' });
  const campo = (k, etq, ph) => html`<label class="ob-campo"><span>${etq}</span><input class="control" value=${d[k]} placeholder=${ph} onInput=${(e) => setD({ ...d, [k]: e.target.value })} /></label>`;
  return html`<section class="pt-panel"><h2 class="pt-h">Datos para investigar · ${m.nombre}</h2>
    <div class="st-campos">${campo('dominio', 'Sitio web de la marca', 'ejemplo.com')}${campo('competidores', 'Competidores (sitios, separados por coma)', 'competidor1.com, competidor2.com')}
      ${campo('metricool', 'Nombre de la marca en Metricool', 'Como aparece en Metricool')}${campo('pais', 'País', 'México')}</div>
    <div class="sr-acc"><button class="btn prim" onClick=${() => { guardarMarca({ ...m, investigacion: { ...inv, ...d } }, yo); toast('Guardado'); cerrar(); }}>${I('check')}Guardar</button><button class="btn sr-sec" onClick=${cerrar}>Cancelar</button></div>
  </section>`;
}

function Pedir({ t, m, inv, pedir, cerrar, toast }) {
  const [e, setE] = useState({ mes: mesAnterior(), dominio: inv.dominio || '', competidores: inv.competidores || '', tema: '', pregunta: '', indicaciones: '' });
  const set = (k) => (ev) => setE({ ...e, [k]: ev.target.value });
  const ok = () => {
    if (t === 'competencia' && !e.dominio.trim() && !e.competidores.trim()) return toast('Escribe el sitio de la marca o al menos un competidor');
    if (t === 'medica' && !e.tema.trim()) return toast('Escribe el tema médico');
    const entrada = { indicaciones: e.indicaciones.trim() };
    if (t === 'competencia') Object.assign(entrada, { dominio: e.dominio.trim(), competidores: e.competidores.trim() });
    if (t === 'redes' || t === 'mensual') Object.assign(entrada, { mes: e.mes, dominio: e.dominio.trim(), competidores: e.competidores.trim() });
    if (t === 'medica') Object.assign(entrada, { tema: e.tema.trim(), pregunta: e.pregunta.trim() });
    pedir(t, entrada);
  };
  const campo = (k, etq, ph, area) => html`<label class="ob-campo"><span>${etq}</span>${area
    ? html`<textarea class="control" rows="2" value=${e[k]} placeholder=${ph} onInput=${set(k)}></textarea>`
    : html`<input class="control" value=${e[k]} placeholder=${ph} onInput=${set(k)} />`}</label>`;
  return html`<section class="pt-panel"><h2 class="pt-h">${tipo(t).t}</h2>
    <div class="st-campos">
      ${(t === 'redes' || t === 'mensual') && html`<label class="ob-campo"><span>Mes</span><input class="control" type="month" value=${e.mes} onInput=${set('mes')} /></label>`}
      ${(t === 'competencia' || t === 'mensual') && campo('dominio', 'Sitio web de la marca', 'ejemplo.com')}
      ${(t === 'competencia' || t === 'mensual') && campo('competidores', 'Competidores', 'competidor1.com, competidor2.com')}
      ${t === 'medica' && campo('tema', 'Tema médico', 'Ej. vitamina D y salud ósea en mujeres')}
      ${t === 'medica' && campo('pregunta', 'Pregunta concreta (opcional)', '¿Qué dice la evidencia de los últimos 5 años?')}
    </div>
    ${campo('indicaciones', 'Indicaciones (opcional)', 'En qué fijarse, qué comparar…', true)}
    ${t === 'redes' && !inv.metricool && html`<p class="st-meta">Tip: en «Datos de la marca» pon cómo se llama en Metricool para que Claude la encuentre.</p>`}
    ${m.medico && t === 'medica' && html`<p class="st-meta">El resultado lo revisa el médico antes de usarlo en contenido (COFEPRIS).</p>`}
    <div class="sr-acc"><button class="btn prim" onClick=${ok}>${I('enviar')}Pedir a Claude</button><button class="btn sr-sec" onClick=${cerrar}>Cancelar</button></div>
  </section>`;
}

// ---------- Un estudio ----------
export function EstudioVista({ id, ctx }) {
  const { db, yo, toast } = ctx;
  const e = (db.studio_estudios || []).find((x) => x.id === id);
  const [rehacer, setRehacer] = useState(false);
  const [ind, setInd] = useState('');
  if (!e) return html`<${Cabecera} titulo="Estudio" /><section class="pt-panel"><p class="pt-vacio">Este estudio ya no existe.</p><a class="btn" href="#/studio/investigacion">Ver estudios</a></section>`;
  const m = (db.studio_marcas || []).find((x) => x.id === e.marca);
  const enc = encargoDe(db, e.id);
  const r = e.resultado;
  const pdf = e.pdf && (db.studio_recursos || []).find((x) => x.id === e.pdf);
  const cambiar = (c) => guardarStudio('studio_estudios', { ...e, ...c }, yo);
  const bajarPdf = async () => {
    try {
      const url = await enlaceArchivoStudio(pdf.archivo.ruta, pdf.archivo.nombre);
      window.open(url, '_blank');
    } catch (_) { toast('No se pudo abrir el PDF'); }
  };
  const pedirOtraVez = () => {
    guardarStudio('studio_estudios', { ...e, estado: 'en_curso', entrada: { ...e.entrada, indicaciones: [e.entrada?.indicaciones, ind.trim()].filter(Boolean).join('\n') } }, yo);
    guardarStudio('studio_encargos', { tipo: 'estudio', estudio: e.id, marca: e.marca, estado: 'pendiente' }, yo);
    setRehacer(false); setInd('');
    toast(puenteActivo(db) ? 'Pedido a Claude' : 'En fila: el puente está apagado');
  };
  const borrar = async () => {
    if (!confirm('¿Borrar este estudio y su PDF?')) return;
    if (pdf) { try { await archivos.borrar(pdf.archivo.ruta); } catch (_) {} quitarStudio('studio_recursos', pdf.id); }
    quitarStudio('studio_estudios', e.id);
    location.hash = '#/studio/investigacion/' + e.marca;
  };
  const convertir = (h, i) => {
    const d = DESTINO[h.accion?.formato] || DESTINO.post;
    const red = d.red || m?.perfiles?.[0]?.red || 'LinkedIn';
    const video = d.f === 'reel';
    const p = guardarStudio('studio_piezas', { marca: e.marca, red, fecha: null, hora: '10:00', formato: d.f, tipoVideo: video ? 'animacion' : undefined, duracion: video ? 20 : undefined,
      tema: (h.accion?.tema || h.titulo || '').slice(0, 120), brief: `${h.accion?.brief || h.detalle || ''}${h.fuente ? `\nFuente: ${h.fuente}` : ''}`.slice(0, 900),
      keyword: h.accion?.keyword || undefined, copy: '', motor: 'Claude', estado: 'idea', versiones: [], origenEstudio: e.id,
      comentarios: [{ quien: yo, cuando: new Date().toISOString(), texto: 'Creada desde el estudio «' + e.titulo + '»', sistema: true }] }, yo);
    cambiar({ hallazgosHechos: { ...(e.hallazgosHechos || {}), [i]: p.id } });
    toast(`Pieza creada en ${d.sec} (sin fecha)`);
  };
  const medicoFalta = m?.medico && e.tipo === 'medica' && !e.medicoOk;
  const st = enCurso(enc) ? 'en_curso' : enc?.estado === 'error' && e.estado === 'en_curso' ? 'error' : e.estado;
  return html`<${Cabecera} titulo=${e.titulo} sub=${`${m?.nombre || ''} · ${tipo(e.tipo).t}${e.auto ? ' · automático' : ''}`}>
      ${pdf && html`<button class="btn" onClick=${bajarPdf}>${I('descargar')}PDF</button>`}
      <button class="btn" disabled=${enCurso(enc)} onClick=${() => setRehacer(!rehacer)}>${I('chat')}Rehacer</button>
      ${r && e.estado === 'borrador' && html`<button class="btn prim" onClick=${() => { if (medicoFalta) return toast('Falta el visto bueno del médico'); cambiar({ estado: 'revisado', reviso: yo, revisado: new Date().toISOString() }); toast('Marcado como revisado'); }}>${I('check')}Revisado</button>`}<//>
    <div class="st-barra"><span class="in-estado" data-e=${st}>${ESTADO[st] || st}</span>
      ${m?.medico && e.tipo === 'medica' && html`<label class="st-check"><input type="checkbox" checked=${!!e.medicoOk} onChange=${(ev) => cambiar({ medicoOk: ev.target.checked })} /><span>Visto bueno del médico</span></label>`}
      <a class="btn sr-sec" href=${'#/studio/investigacion/' + e.marca}>${I('adelante', 'rot-180')}Estudios</a></div>
    ${rehacer && html`<section class="pt-panel"><textarea class="control" rows="2" placeholder="Qué cambiar o agregar" value=${ind} onInput=${(ev) => setInd(ev.target.value)}></textarea>
      <div class="sr-acc"><button class="btn prim" onClick=${pedirOtraVez}>${I('enviar')}Pedir de nuevo</button><button class="btn sr-sec" onClick=${() => setRehacer(false)}>Cancelar</button></div></section>`}
    ${enCurso(enc) && html`<p class="sr-encargo"><i></i>${enc.estado === 'trabajando' ? 'Claude está investigando… (de 2 a 10 minutos)' : puenteActivo(db) ? 'En fila para Claude…' : 'En fila: se hará cuando la Mac del puente esté prendida'}</p>`}
    ${enc?.estado === 'error' && html`<p class="sr-encargo error">Claude no pudo: ${enc.error}</p>`}
    ${r ? html`<${Reporte} r=${r} e=${e} convertir=${convertir} />` : !enCurso(enc) && html`<section class="pt-panel"><p class="pt-vacio">Sin resultado todavía.</p></section>`}
    <div class="sr-acc"><button class="btn sr-sec" onClick=${borrar}>${I('papelera')}Borrar estudio</button></div>`;
}

function Reporte({ r, e, convertir }) {
  const hechos = e.hallazgosHechos || {};
  return html`
    ${r.resumen && html`<section class="pt-panel in-resumen"><p>${r.resumen}</p></section>`}
    ${(r.kpis || []).length > 0 && html`<div class="in-kpis">${r.kpis.map((k, i) => html`<div key=${i} class="in-kpi"><small>${k.etq}</small><b>${k.valor ?? 'sin datos'}</b>${k.nota && html`<span>${k.nota}</span>`}${k.fuente && html`<em>${k.fuente}</em>`}</div>`)}</div>`}
    ${(r.secciones || []).map((s, i) => html`<section key=${i} class="pt-panel in-sec"><h2 class="pt-h">${s.titulo}</h2>
      ${s.texto && html`<div class="in-md" dangerouslySetInnerHTML=${{ __html: mdAHtml(s.texto) }}></div>`}
      ${s.tabla?.cols?.length > 0 && html`<div class="in-tabla-w"><table class="so-tabla"><thead><tr>${s.tabla.cols.map((c, j) => html`<th key=${j}>${c}</th>`)}</tr></thead>
        <tbody>${(s.tabla.filas || []).map((f, j) => html`<tr key=${j}>${f.map((c, k) => html`<td key=${k}>${c ?? '—'}</td>`)}</tr>`)}</tbody></table></div>`}
    </section>`)}
    ${(r.hallazgos || []).length > 0 && html`<section class="pt-panel"><h2 class="pt-h">Hallazgos y qué hacer <span class="num">${r.hallazgos.length}</span></h2>
      <div class="in-hallazgos">${r.hallazgos.map((h, i) => { const d = DESTINO[h.accion?.formato] || DESTINO.post; return html`<div key=${i} class="in-hall">
        <b>${h.titulo}</b><p>${h.detalle}</p>${h.fuente && html`<em>Fuente: ${h.fuente}</em>`}
        ${h.accion && html`<div class="in-hall-acc"><span>${d.sec} · ${h.accion.tema || ''}</span>${hechos[i]
          ? html`<a class="btn sr-sec" href=${'#/studio/pieza/' + hechos[i]}>${I('adelante')}Ver pieza</a>`
          : html`<button class="btn" onClick=${() => convertir(h, i)}>${I('mas')}Convertir en contenido</button>`}</div>`}
      </div>`; })}</div></section>`}
    ${(r.fuentes || []).length > 0 && html`<section class="pt-panel"><h2 class="pt-h">Fuentes</h2><ol class="in-fuentes">${r.fuentes.map((f, i) => html`<li key=${i}>${f.url ? html`<a href=${f.url} target="_blank" rel="noopener">${f.t || f.url}</a>` : f.t}</li>`)}</ol></section>`}`;
}
