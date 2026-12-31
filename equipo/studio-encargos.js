// Spark Studio · tarjeta de progreso (16 dic): todo lo que le pides a Claude se ve trabajando, con el paso en que va,
// el tiempo que lleva y cuánto suele tardar. Al terminar te lleva al resultado. Así nada parece trabado.
import { html, useState, useEffect } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';

const TIPO = {
  pieza: ['Diseño', 120], copy: ['Copy', 20], parrilla: ['Plan con Claude', 90], ideas: ['Ideas', 30], seo: ['Contenido SEO', 240],
  seo_plan: ['Palabras SEO', 150], video_editar: ['Edición de video', 600], video_animar: ['Animación', 420], guion: ['Guion', 40],
  estudio: ['Investigación', 360], ficha: ['Ficha del cliente', 150], trimestre: ['Plan del trimestre', 90],
  metricool: ['Borrador en Metricool', 30], metricool_programar: ['Programar en Metricool', 45], wordpress: ['Borrador en WordPress', 60], metricool_marcas: ['Tu Metricool', 40], galeria: ['Galería de fotos', 600],
};
// Lo que de verdad tarda cada diseño (medido en diciembre de 2026): un carrusel lleva varias láminas y su revisión.
function tarda(e, db, base) {
  if (e.tipo !== 'pieza') return base;
  if (e.cambios) return 60;
  const f = (db.studio_piezas || []).find((x) => x.id === e.pieza)?.formato;
  return f === 'carrusel' ? 360 : ['infografia', 'story'].includes(f) ? 240 : base;
}
const activo = (e) => e.estado === 'pendiente' || e.estado === 'trabajando';
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const aproximado = (s) => (s < 60 ? `${s} s` : `${Math.round(s / 60)} min`);
export function rutaEncargo(e) {
  if (e.pieza) return '#/studio/pieza/' + e.pieza;
  if (e.estudio) return '#/studio/estudio/' + e.estudio;
  if (e.tipo === 'metricool_marcas') return '#/studio/conexiones';
  if (!e.marca) return '#/studio';
  return { ideas: `#/studio/${e.area && e.area !== 'todo' ? e.area : 'crear'}/${e.marca}`, trimestre: `#/studio/marca/${e.marca}/trimestre`, seo_plan: `#/studio/marca/${e.marca}/seo`,
    parrilla: `#/studio/inicio/${e.marca}`, ficha: `#/studio/inicio/${e.marca}` }[e.tipo] || `#/studio/marca/${e.marca}`;
}
function nombre(e, db) {
  const p = e.pieza && (db.studio_piezas || []).find((x) => x.id === e.pieza);
  const m = e.marca && (db.studio_marcas || []).find((x) => x.id === e.marca);
  return (p?.tema || '') || (m?.nombre || '');
}
const cerradosLS = () => { try { return JSON.parse(sessionStorage.getItem('studio-encargos-cerrados') || '[]'); } catch (_) { return []; } };

export function ProgresoEncargos({ db, yo, puente }) {
  const [, tic] = useState(0);
  const [cerrados, setCerrados] = useState(cerradosLS);
  const ahora = Date.now();
  const mios = (db.studio_encargos || []).filter((e) => e.tipo !== 'latido' && e.tipo && TIPO[e.tipo] && e.por === yo && !cerrados.includes(e.id)
    && (activo(e) || (e.termino && ahora - new Date(e.termino).getTime() < 5 * 60000)))
    .sort((a, b) => (a.creado || '').localeCompare(b.creado || '')).slice(-4);
  const hay = mios.some(activo);
  useEffect(() => { if (!hay) return undefined; const t = setInterval(() => tic((x) => x + 1), 1000); return () => clearInterval(t); }, [hay]);
  if (!mios.length) return null;
  const cerrar = (id) => { const l = [...cerrados, id]; setCerrados(l); try { sessionStorage.setItem('studio-encargos-cerrados', JSON.stringify(l)); } catch (_) { /* nada */ } };
  return html`<div class="pg-pila" role="status" aria-live="polite">${mios.map((e) => {
    const [t0, base] = TIPO[e.tipo];
    const esperado = tarda(e, db, base);
    const t = e.cambios ? 'Cambios' : e.tipo === 'parrilla' && e.rapido ? (e.cuantas === 1 ? 'Pieza con Claude' : 'Piezas con Claude') : e.tipo === 'parrilla' && e.auto ? 'Automático' : t0;
    const desde = (ahora - new Date(e.empezo || e.creado).getTime()) / 1000;
    const pct = e.estado === 'listo' ? 100 : e.estado === 'trabajando' ? Math.min(92, Math.round((desde / esperado) * 100)) : 4;
    const fila = e.estado === 'pendiente' && !puente;
    const texto = e.estado === 'listo' ? (e.resultado ? `Listo · ${e.resultado}` : 'Listo')
      : e.estado === 'error' ? 'No se pudo: ' + (e.error || 'error')
      : e.estado === 'trabajando' ? (e.paso || 'Claude está trabajando…')
      : fila ? 'En fila: se hace cuando la Mac del puente esté prendida' : 'En fila: Claude lo toma en segundos…';
    return html`<div key=${e.id} class=${'pg-tarjeta ' + e.estado}>
      <span class="pg-ico">${e.estado === 'listo' ? I('check') : e.estado === 'error' ? I('alerta') : html`<i class="carga-giro"></i>`}</span>
      <div class="pg-cuerpo">
        <b>${t}${nombre(e, db) ? html` · <span>${nombre(e, db)}</span>` : ''}</b>
        <small>${texto}</small>
        ${activo(e) && html`<span class="pg-barra"><i style=${`width:${pct}%`}></i></span><small class="pg-tiempo">${e.estado === 'trabajando' ? mmss(desde) + ' · suele tardar ~' + aproximado(esperado) : ''}</small>`}
      </div>
      <span class="pg-acc">${(e.estado === 'listo' || e.estado === 'error') && html`<a class="btn chico" href=${rutaEncargo(e)} onClick=${() => cerrar(e.id)}>Ver</a>`}
        <button class="icon-btn" aria-label="Ocultar" onClick=${() => cerrar(e.id)}>${I('x')}</button></span>
    </div>`; })}</div>`;
}
