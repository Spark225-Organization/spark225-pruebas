// Spark Studio · Todo del cliente (22 dic 2026, rediseño). La portada de cada cliente: su perfil, cómo le gustan los artes
// (ejemplos «sí» y «no» que Claude ve antes de diseñar), sus archivos, personas y galería, y lo que viene.
import { html, useState, useRef } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';
import { guardarMarca, cambiarRecurso } from './store.js?v=202612301600';
import { subirRecursos } from './studio.js?v=202612301600';
import { personasListas } from './studio-personas.js?v=202612301600';
import { agruparCarruseles } from './studio-menu.js?v=202612301600';
import { Rejilla, posesDe } from './studio-galeria.js?v=202612301600';
import { FORMATOS, ESTADOS } from './studio-redes.js?v=202612301600';
import { fechaCorta } from './studio-crear2.js?v=202612301600';

const fmtT = (id) => (FORMATOS.find((f) => f.id === id) || {}).t || id;

function Gustos({ m, db, yo, toast, tipo }) {
  const input = useRef(null);
  const [sub, setSub] = useState(false);
  const g = m.gustos || {};
  const recs = (db.studio_recursos || []).filter((r) => r.marca === m.id && r.gusto === tipo && !r.borrado);
  const subir = async (files) => { if (!files.length) return; setSub(true); await subirRecursos(files, m.id, yo, toast, { gusto: tipo, nota: tipo === 'si' ? 'Le gusta' : 'No le gusta' }); setSub(false); toast('Ejemplo guardado: Claude lo verá al diseñar'); };
  const quitar = (r) => cambiarRecurso(r.id, { gusto: null });
  return html`<div class=${'cl-gusto ' + tipo}>
    <h3>${tipo === 'si' ? html`${I('check')}Le gusta` : html`${I('x')}No le gusta`}</h3>
    <div class="cl-gusto-imgs">${recs.map((r) => html`<span key=${r.id} class="cz-ref"><img src=${r.miniatura} alt=${r.nombre} title=${r.nombre} /><button type="button" aria-label="Quitar" onClick=${() => quitar(r)}>×</button></span>`)}
      <button type="button" class="cz-ref-mas" onClick=${() => input.current?.click()}>${I('subir')}<span>${sub ? 'Subiendo…' : 'Subir ejemplo'}</span></button></div>
    <input ref=${input} type="file" accept="image/*" multiple hidden onChange=${(e) => { subir([...e.target.files]); e.target.value = ''; }} />
    <textarea class="control" rows="2" placeholder=${tipo === 'si' ? 'Qué le gusta: fotos reales, datos grandes, fondo oscuro, pocas palabras…' : 'Qué no: stock genérico, mucho texto, colores chillones…'}
      value=${g[tipo] || ''} onChange=${(e) => guardarMarca({ ...m, gustos: { ...g, [tipo]: e.target.value } }, yo)}></textarea>
  </div>`;
}

export function TodoCliente({ m, db, yo, toast }) {
  const input = useRef(null);
  const [sub, setSub] = useState(0);
  const recs = (db.studio_recursos || []).filter((r) => r.marca === m.id && !r.borrado && r.archivo);
  const imgs = recs.filter((r) => (r.archivo.mime || '').startsWith('image/') && !r.gusto && !r.galeria).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''));
  const docs = recs.filter((r) => !(r.archivo.mime || '').startsWith('image/'));
  const personas = m.personas || [];
  const listas = personasListas(m);
  const poses = posesDe(db, m);
  const hoy = new Date().toISOString().slice(0, 10);
  const viene = (db.studio_piezas || []).filter((p) => p.marca === m.id && (p.fecha || '') >= hoy).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''))).slice(0, 6);
  const porRevisar = (db.studio_piezas || []).filter((p) => p.marca === m.id && p.estado === 'revision').length;
  const f = m.feeling || {}; const pl = m.plan || {};
  const perfil = [['Qué hace', m.giro || m.descripcion], ['Tono', m.tono], ['Público', m.publicos], ['Propuesta', pl.propuesta], ['Personalidad', f.personalidad], ['Estilo visual', f.visual],
    ['Pilares', (pl.pilares || []).map((x) => x.nombre).filter(Boolean).join(' · ')], ['Redes', [...new Set((m.perfiles || []).map((x) => x.red))].join(' · ')]].filter(([, v]) => v);
  const subir = async (files) => { if (!files.length) return; setSub(files.length); await subirRecursos(files, m.id, yo, toast, {}, () => setSub((n) => n - 1)); toast('Guardado en los archivos del cliente'); };
  return html`<div class="cl">
    <div class="cl-acc">
      <a class="cl-big prim" href=${'#/studio/crear/' + m.id}>${I('mas')}<b>Crear para ${m.nombre}</b><small>Claude te pregunta qué y cómo</small></a>
      <a class="cl-big" href=${'#/studio/calendario/' + m.id}>${I('calendario')}<b>Ver su calendario</b><small>${viene.length ? `${viene.length} piezas por venir` : 'Nada programado'}</small></a>
      <a class="cl-big" href=${'#/studio/revisar/' + m.id}>${I('check')}<b>Revisar</b><small>${porRevisar ? `${porRevisar} esperando` : 'Nada pendiente'}</small></a>
    </div>

    <section class="pt-panel"><h2 class="pt-h">Perfil<a class="st-h-acc" href=${'#/studio/marca/' + m.id + '/identidad'}>${I('editar')}Editar</a></h2>
      ${perfil.length ? html`<dl class="cl-perfil">${perfil.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${String(v).slice(0, 260)}</dd></div>`)}</dl>`
        : html`<p class="pt-vacio">Ficha vacía. Usa «Llenar con Claude» arriba: investiga al cliente y la arma.</p>`}
    </section>

    <section class="pt-panel"><h2 class="pt-h">Cómo le gustan los artes</h2>
      <p class="cz-sub">Sube ejemplos de lo que sí y lo que no. Claude los mira antes de diseñar cada pieza de este cliente.</p>
      <div class="cl-gustos"><${Gustos} m=${m} db=${db} yo=${yo} toast=${toast} tipo="si" /><${Gustos} m=${m} db=${db} yo=${yo} toast=${toast} tipo="no" /></div>
    </section>

    <section class="pt-panel"><h2 class="pt-h">Personas y galería<a class="st-h-acc" href=${'#/studio/marca/' + m.id + '/personas'}>${I('editar')}Administrar</a></h2>
      <div class="cl-personas">${personas.map((x) => html`<span key=${x.id} class="cl-persona">${x.fotos?.[0]?.miniatura ? html`<img src=${x.fotos[0].miniatura} alt="" />` : I('persona')}<b>${x.nombre || 'Sin nombre'}</b><small>${listas.includes(x) ? 'Lista para fotos con IA' : 'Falta autorización o fotos'}</small></span>`)}
        ${!personas.length && html`<p class="cz-sub">Sin personas. Agrega al vocero o a los médicos para que salgan en las fotos con IA.</p>`}</div>
      ${poses.length > 0 && html`<${Rejilla} items=${poses.slice(0, 8).map((r) => ({ r, titulo: r.nombre }))} />`}
    </section>

    <section class="pt-panel"><h2 class="pt-h">Archivos del cliente <span class="num">${recs.length}</span><a class="st-h-acc" href="#/studio/biblioteca">${I('archivo')}Biblioteca</a></h2>
      <button type="button" class="st-soltar" onClick=${() => input.current?.click()} onDragOver=${(e) => e.preventDefault()} onDrop=${(e) => { e.preventDefault(); subir([...e.dataTransfer.files]); }}>
        ${I('subir')}<span>${sub ? `Subiendo ${sub}…` : 'Arrastra o elige fotos, logos, briefs, PDFs, presentaciones…'}</span></button>
      <input ref=${input} type="file" multiple hidden onChange=${(e) => { subir([...e.target.files]); e.target.value = ''; }} />
      ${imgs.length > 0 && html`<${Rejilla} items=${agruparCarruseles(db, imgs).slice(0, 12).map((g) => (g.laminas ? g : { r: g.r, titulo: g.r.nombre, etiqueta: g.r.ia ? 'IA' : '' }))} />`}
      ${docs.length > 0 && html`<p class="cz-sub">Además ${docs.length} documento${docs.length > 1 ? 's' : ''} y video${docs.length > 1 ? 's' : ''} en la Biblioteca.</p>`}
    </section>

    <section class="pt-panel"><h2 class="pt-h">Lo que viene<a class="st-h-acc" href=${'#/studio/calendario/' + m.id}>${I('calendario')}Calendario</a></h2>
      ${viene.length ? html`<div class="cl-viene">${viene.map((p) => html`<a key=${p.id} class="sr-fila" href=${'#/studio/pieza/' + p.id}><b>${fechaCorta(p.fecha)}</b><span>${p.red} · ${fmtT(p.formato)}</span><span>${p.tema || 'Sin tema'}</span><span class="sr-estado" data-e=${p.estado}>${ESTADOS.find((e) => e.id === p.estado)?.t || p.estado}</span></a>`)}</div>`
        : html`<p class="pt-vacio">Nada programado. <a href=${'#/studio/inicio/' + m.id}>Generar automático</a></p>`}
    </section>
  </div>`;
}
