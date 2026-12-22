// Spark Studio · 22 dic · Visor de imágenes (grande, con flechas) y Galería de la marca:
// posturas de la persona y plantillas de diseño hechas por el puente, listas para reusar en las piezas.
import { html, useState, useEffect } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111700';
import { guardarStudio, quitarStudio } from './store.js?v=202612111700';
import { archivos } from './studio.js?v=202612111700';
import { puenteActivo } from './studio-redes.js?v=202612111700';
import { fotosIA } from './studio-conexiones.js?v=202612111700';
import { personasListas } from './studio-personas.js?v=202612111700';

const URLS = new Map(); // ruta → url firmada (dura la sesión)
export function useUrl(r) {
  const ruta = r?.archivo?.ruta;
  const [url, setUrl] = useState(URLS.get(ruta) || null);
  useEffect(() => {
    if (!ruta || URLS.has(ruta)) { setUrl(URLS.get(ruta) || null); return; }
    let vivo = true;
    archivos.ver(ruta).then((u) => { if (u) URLS.set(ruta, u); if (vivo) setUrl(u); }).catch(() => {});
    return () => { vivo = false; };
  }, [ruta]);
  return url;
}

// Imagen a tamaño completo: muestra la miniatura mientras llega la grande.
export function ImgGrande({ r, alt = '' }) {
  const url = useUrl(r);
  return html`<img src=${url || r.miniatura} alt=${alt} decoding="async" />`;
}

// Visor de pantalla completa: ← → para moverse, Esc para cerrar, tira de miniaturas abajo.
export function Visor({ items, inicio = 0, cerrar, acciones }) {
  const [i, setI] = useState(inicio);
  const n = items.length;
  const ir = (d) => setI((x) => (x + d + n) % n);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') cerrar(); if (e.key === 'ArrowRight') ir(1); if (e.key === 'ArrowLeft') ir(-1); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [n]);
  const it = items[i];
  if (!it) return null;
  const descargar = () => archivos.descargar(it.r.archivo.ruta, it.r.archivo.nombre || 'imagen.png');
  return html`<div class="gv-velo" role="dialog" aria-label="Visor de imágenes" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <div class="gv-barra"><b>${it.titulo || it.r.nombre}</b><span>${i + 1} / ${n}</span>
      ${acciones && acciones(it, cerrar)}
      <button class="btn" onClick=${descargar}>${I('descargar')}Descargar</button>
      <button class="gv-x" onClick=${cerrar} aria-label="Cerrar">×</button></div>
    <div class="gv-centro" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
      ${n > 1 && html`<button class="gv-flecha izq" onClick=${() => ir(-1)} aria-label="Anterior">‹</button>`}
      <${ImgGrande} r=${it.r} alt=${it.r.nombre} />
      ${n > 1 && html`<button class="gv-flecha der" onClick=${() => ir(1)} aria-label="Siguiente">›</button>`}
    </div>
    ${n > 1 && html`<div class="gv-tira">${items.map((x, j) => html`<button key=${x.r.id + j} aria-pressed=${j === i} onClick=${() => setI(j)}>
      <img src=${x.r.miniatura} alt="" />${x.etiqueta && html`<em>${x.etiqueta}</em>`}</button>`)}</div>`}
  </div>`;
}

// Cuadrícula de miniaturas grandes que abre el visor.
export function Rejilla({ items, acciones, vacio }) {
  const [abierto, setAbierto] = useState(null);
  if (!items.length) return vacio ? html`<p class="pt-vacio">${vacio}</p>` : null;
  return html`<div class="gv-rejilla">${items.map((x, j) => html`<button key=${x.r.id} class="gv-celda" onClick=${() => setAbierto(j)} aria-label=${'Ver ' + x.r.nombre}>
      <img src=${x.r.miniatura} alt="" loading="lazy" />${x.etiqueta && html`<em>${x.etiqueta}</em>`}<span>${x.titulo || x.r.nombre}</span></button>`)}</div>
    ${abierto !== null && html`<${Visor} items=${items} inicio=${abierto} acciones=${acciones} cerrar=${() => setAbierto(null)} />`}`;
}

const deMarca = (db, m, g) => (db.studio_recursos || []).filter((r) => r.marca === m.id && !r.borrado && r.archivo && (g ? r.galeria === g : (r.archivo.mime || '').startsWith('image/')))
  .sort((a, b) => (b.creado || '').localeCompare(a.creado || ''));
export const posesDe = (db, m) => deMarca(db, m, 'pose');

export function GaleriaMarca({ m, db, yo, toast }) {
  const lista = personasListas(m);
  const [persona, setPersona] = useState(lista[0]?.id || '');
  const [poses, setPoses] = useState(6);
  const [disenos, setDisenos] = useState(4);
  const [filtro, setFiltro] = useState('pose');
  const enc = (db.studio_encargos || []).filter((e) => e.tipo === 'galeria' && e.marca === m.id).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
  const enCurso = enc && ['pendiente', 'trabajando'].includes(enc.estado);
  const pedir = () => {
    if (poses > 0 && !fotosIA(db).listo) return toast('Falta abrir sesión de Gemini o ChatGPT: Studio › Conexiones');
    if (poses > 0 && !persona) return toast('Primero agrega y autoriza a una persona en «Personas y automático»');
    guardarStudio('studio_encargos', { tipo: 'galeria', marca: m.id, persona: persona || null, poses: +poses, disenos: +disenos, estado: 'pendiente' }, yo);
    toast(puenteActivo(db) ? 'Pedido: cada foto tarda ~1 min' : 'En fila: el puente está apagado');
  };
  const borrar = async (it, cerrar) => {
    if (!confirm(`¿Quitar «${it.r.nombre}» de la galería?`)) return;
    try { await archivos.borrar(it.r.archivo.ruta); } catch (_) { /* ya no estaba */ }
    quitarStudio('studio_recursos', it.r.id); cerrar(); toast('Quitada de la galería');
  };
  const grupos = { pose: deMarca(db, m, 'pose'), diseno: deMarca(db, m, 'diseno'), todas: deMarca(db, m) };
  const items = grupos[filtro].map((r) => ({ r, titulo: r.nombre, etiqueta: r.galeria === 'diseno' ? 'Plantilla' : r.ia ? 'IA' : '' }));
  return html`<div class="st-editor">
    <section class="pt-panel st-ancho gv-panel">
      <h2 class="pt-h">Galería de ${m.nombre}</h2>
      <p class="st-meta">Fotos de la persona en distintas posturas y plantillas de diseño con la marca. En cada pieza puedes elegir una de estas fotos en lugar de generar otra.</p>
      <div class="gv-pedir">
        <label class="ob-campo"><span>Persona</span><select class="control" value=${persona} onChange=${(e) => setPersona(e.target.value)}>
          <option value="">— Sin persona —</option>${lista.map((x) => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}</select></label>
        <label class="ob-campo"><span>Posturas</span><input class="control" type="number" min="0" max="8" value=${poses} onInput=${(e) => setPoses(e.target.value)} /></label>
        <label class="ob-campo"><span>Plantillas</span><input class="control" type="number" min="0" max="6" value=${disenos} onInput=${(e) => setDisenos(e.target.value)} /></label>
        <button class="btn prim" disabled=${enCurso} onClick=${pedir}>${I('diseno')}Generar galería</button>
      </div>
      ${enc && enCurso && html`<p class="sr-encargo"><i></i>${enc.estado === 'trabajando' ? (enc.paso || 'Claude está trabajando…') : 'En fila para Claude…'}</p>`}
      ${enc?.estado === 'error' && html`<p class="sr-encargo error">Claude no pudo: ${enc.error}</p>`}
      <div class="segmentado gv-filtro" role="tablist">
        ${[['pose', 'Posturas'], ['diseno', 'Plantillas'], ['todas', 'Todas las imágenes']].map(([k, t]) => html`<button key=${k} role="tab" aria-pressed=${filtro === k} onClick=${() => setFiltro(k)}>${t} <small>${grupos[k].length}</small></button>`)}
      </div>
      <${Rejilla} items=${items} vacio=${filtro === 'todas' ? 'Aún no hay imágenes de esta marca.' : 'Aún no hay nada aquí: usa «Generar galería».'}
        acciones=${(it, cerrar) => it.r.galeria && html`<button class="btn sr-sec" onClick=${() => borrar(it, cerrar)}>${I('basura')}Quitar</button>`} />
    </section>
  </div>`;
}
