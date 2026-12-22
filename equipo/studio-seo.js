// Portal Studio · bloque 4 · SEO y anuncios (14 dic 2026): artículo de blog con datos de Semrush, anuncios de Meta,
// anuncio de búsqueda de Google y landing page. Claude trabaja en el puente de la Mac (con el conector de Semrush);
// «Pedir artes» crea piezas ligadas en Redes o Video. Nada se publica solo: se copia o se descarga.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111700';
import { guardarStudio } from './store.js?v=202612111700';
import { kitMarca } from './studio.js?v=202612111700';

export const FORMATOS_SEO = [
  { id: 'blog', t: 'Artículo de blog', seo: true, w: 0, h: 0 },
  { id: 'meta', t: 'Anuncio Meta', seo: true, w: 0, h: 0 },
  { id: 'google', t: 'Anuncio Google (búsqueda)', seo: true, w: 0, h: 0 },
  { id: 'landing', t: 'Landing page', seo: true, w: 0, h: 0 },
];
export const esSeo = (f) => FORMATOS_SEO.some((x) => x.id === f);
export const tieneContenido = (p) => !!(p.seo?.cuerpo || p.anuncios?.length || p.google?.titulares?.length || p.landing);
const n = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('es-MX'));
const bajar = (texto, nombre, tipo) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre; a.click();
};
const slug = (t) => (t || 'pieza').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export function promptSeo(p, m, db) {
  const l = [`Trabajas para la marca «${m.nombre}». Pieza: ${FORMATOS_SEO.find((f) => f.id === p.formato)?.t}.`];
  if (p.keyword) l.push(`Palabra clave principal: ${p.keyword}`);
  if (p.tema) l.push(`Tema: ${p.tema}`);
  if (p.brief) l.push(`Idea: ${p.brief}`);
  if (p.objetivo) l.push(`Objetivo: ${p.objetivo}`);
  if (p.publico) l.push(`Público: ${p.publico}`);
  if (p.oferta) l.push(`Oferta: ${p.oferta}`);
  if (p.url) l.push(`URL de destino: ${p.url}`);
  const det = p.detalles || {};
  if (det.extension) l.push(`Extensión: alrededor de ${det.extension} palabras.`);
  if (det.variantes) l.push(`Número de variantes: ${det.variantes}.`);
  if (det.cta) l.push(`Llamada a la acción: ${det.cta}`);
  if (det.indicaciones) l.push(`Indicaciones del equipo: ${det.indicaciones}`);
  if (m.medico) l.push('Contenido de salud: cumple COFEPRIS; sin promesas de curación, sin antes y después, sin datos de pacientes.');
  l.push('No inventes cifras ni testimonios: si citas un dato, di de dónde sale.');
  l.push('', 'KIT DE MARCA', kitMarca(m, db));
  return l.join('\n');
}

// Markdown sencillo → HTML (encabezados, listas, negritas y párrafos) para descargar el artículo.
export function mdAHtml(md) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const linea = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');
  const out = []; let lista = null;
  for (const raw of (md || '').split('\n')) {
    const t = raw.trim();
    const li = t.match(/^[-*]\s+(.*)|^\d+\.\s+(.*)/);
    if (li) { const tipo = t.match(/^\d/) ? 'ol' : 'ul'; if (lista !== tipo) { if (lista) out.push(`</${lista}>`); out.push(`<${tipo}>`); lista = tipo; } out.push(`<li>${linea(li[1] || li[2])}</li>`); continue; }
    if (lista) { out.push(`</${lista}>`); lista = null; }
    const h = t.match(/^(#{1,4})\s+(.*)/);
    if (h) out.push(`<h${h[1].length}>${linea(h[2])}</h${h[1].length}>`);
    else if (t) out.push(`<p>${linea(t)}</p>`);
  }
  if (lista) out.push(`</${lista}>`);
  return out.join('\n');
}

function Cuenta({ t, max }) {
  const c = (t || '').length;
  return html`<em class=${'sr-cuenta' + (c > max ? ' pasado' : '')}>${c} / ${max}</em>`;
}

function TarjetaSemrush({ s }) {
  if (!s) return null;
  return html`<div class="so-semrush">
    <p class="so-sem-cab"><b>Semrush</b> ${s.palabra && html`<span>«${s.palabra}»</span>`}</p>
    <div class="so-kpis">
      <span><small>Volumen</small><b>${n(s.volumen)}</b></span><span><small>Dificultad</small><b>${n(s.kd)}</b></span>
      ${s.cpc != null && html`<span><small>CPC (USD)</small><b>${s.cpc}</b></span>`}${s.intencion && html`<span><small>Intención</small><b>${s.intencion}</b></span>`}
    </div>
    ${s.preguntas?.length > 0 && html`<p class="so-sem-l"><small>Preguntas</small>${s.preguntas.slice(0, 6).join(' · ')}</p>`}
    ${s.relacionadas?.length > 0 && html`<p class="so-sem-l"><small>Relacionadas</small>${s.relacionadas.slice(0, 8).join(' · ')}</p>`}
    ${s.competencia?.length > 0 && html`<p class="so-sem-l"><small>Posicionan</small>${s.competencia.slice(0, 5).join(' · ')}</p>`}
  </div>`;
}

// Panel izquierdo de la pieza: el contenido que hizo Claude, editable, con copiar y descargar.
export function ContenidoSeo({ p, cambiar, toast }) {
  const copiar = async (t, msg) => { try { await navigator.clipboard.writeText(t); toast(msg || 'Copiado'); } catch (_) { toast('No se pudo copiar'); } };
  const tarde = (f) => (e) => { const v = e.target.value; clearTimeout(e.target._t); e.target._t = setTimeout(() => f(v), 600); };
  if (!tieneContenido(p)) return html`<p class="pt-vacio">${{ blog: 'Escribe la palabra clave y pide el artículo: Claude investiga en Semrush y lo escribe.', meta: 'Llena objetivo, público y oferta, y pide las variantes.', google: 'Escribe la palabra clave y la oferta: Claude busca palabras en Semrush y arma el anuncio.', landing: 'Llena la oferta y la URL, y pide la landing.' }[p.formato]}</p>`;

  if (p.formato === 'blog') {
    const s = p.seo || {};
    const cs = (c) => cambiar({ seo: { ...s, ...c } });
    const completo = `# ${s.titulo || ''}\n\n${s.cuerpo || ''}${(s.faq || []).length ? '\n\n## Preguntas frecuentes\n\n' + s.faq.map((f) => `**${f.p}**\n\n${f.r}`).join('\n\n') : ''}`;
    const htmlDoc = `<!DOCTYPE html>\n<html lang="es"><head><meta charset="utf-8"><title>${s.titulo || ''}</title><meta name="description" content="${(s.meta || '').replace(/"/g, '&quot;')}"></head><body>\n${mdAHtml(completo)}\n</body></html>`;
    return html`<${TarjetaSemrush} s=${p.semrush} />
      <label class="ob-campo"><span>Título SEO <${Cuenta} t=${s.titulo} max=${60} /></span><input class="control" value=${s.titulo || ''} onChange=${(e) => cs({ titulo: e.target.value })} /></label>
      <label class="ob-campo"><span>Meta descripción <${Cuenta} t=${s.meta} max=${155} /></span><textarea class="control" rows="2" value=${s.meta || ''} onChange=${(e) => cs({ meta: e.target.value })}></textarea></label>
      <label class="ob-campo"><span>URL</span><input class="control" value=${s.slug || ''} onChange=${(e) => cs({ slug: e.target.value })} /></label>
      <label class="ob-campo"><span>Artículo (Markdown) <em class="sr-cuenta">${(s.cuerpo || '').split(/\s+/).filter(Boolean).length} palabras</em></span>
        <textarea class="control so-cuerpo" rows="16" value=${s.cuerpo || ''} onInput=${tarde((v) => cs({ cuerpo: v }))}></textarea></label>
      ${(s.faq || []).length > 0 && html`<div class="so-faq"><b>Preguntas frecuentes</b>${s.faq.map((f, i) => html`<p key=${i}><strong>${f.p}</strong> ${f.r}</p>`)}</div>`}
      ${(s.enlaces || []).length > 0 && html`<p class="st-meta">Enlaces internos sugeridos: ${s.enlaces.join(' · ')}</p>`}
      <div class="sr-acc"><button class="btn" onClick=${() => copiar(completo, 'Artículo copiado')}>${I('cadena')}Copiar</button>
        <button class="btn" onClick=${() => bajar(completo, (s.slug || slug(s.titulo)) + '.md', 'text/markdown')}>${I('descargar')}Markdown</button>
        <button class="btn" onClick=${() => bajar(htmlDoc, (s.slug || slug(s.titulo)) + '.html', 'text/html')}>${I('descargar')}HTML</button></div>`;
  }

  if (p.formato === 'meta') {
    const a = p.anuncios || [];
    const ca = (i, c) => cambiar({ anuncios: a.map((x, j) => (j === i ? { ...x, ...c } : x)) });
    const todo = a.map((x, i) => `Variante ${i + 1} (${x.angulo || ''})\nTexto: ${x.texto}\nTitular: ${x.titular}\nDescripción: ${x.descripcion}\nBotón: ${x.cta}`).join('\n\n');
    return html`<div class="so-variantes">${a.map((x, i) => html`<div key=${i} class="so-var">
        <p class="so-var-cab"><b>Variante ${i + 1}</b>${x.angulo && html`<span>${x.angulo}</span>`}<button class="icon-btn" aria-label="Quitar variante" onClick=${() => cambiar({ anuncios: a.filter((_, j) => j !== i) })}>${I('x')}</button></p>
        <label class="ob-campo"><span>Texto principal <${Cuenta} t=${x.texto} max=${125} /></span><textarea class="control" rows="3" value=${x.texto} onChange=${(e) => ca(i, { texto: e.target.value })}></textarea></label>
        <div class="st-campos">
          <label class="ob-campo"><span>Titular <${Cuenta} t=${x.titular} max=${40} /></span><input class="control" value=${x.titular} onChange=${(e) => ca(i, { titular: e.target.value })} /></label>
          <label class="ob-campo"><span>Descripción <${Cuenta} t=${x.descripcion} max=${30} /></span><input class="control" value=${x.descripcion} onChange=${(e) => ca(i, { descripcion: e.target.value })} /></label>
          <label class="ob-campo"><span>Botón</span><input class="control" value=${x.cta} onChange=${(e) => ca(i, { cta: e.target.value })} /></label>
        </div></div>`)}</div>
      <div class="sr-acc"><button class="btn" onClick=${() => copiar(todo, 'Variantes copiadas')}>${I('cadena')}Copiar todo</button></div>`;
  }

  if (p.formato === 'google') {
    const g = p.google || {};
    const cg = (c) => cambiar({ google: { ...g, ...c } });
    const lista = (k, max, etq) => html`<div class="so-lista"><b>${etq}</b>${(g[k] || []).map((t, i) => html`<label key=${i} class="so-fila-txt"><input class="control" value=${t} onChange=${(e) => cg({ [k]: g[k].map((x, j) => (j === i ? e.target.value : x)) })} /><${Cuenta} t=${t} max=${max} /></label>`)}</div>`;
    const csv = () => {
      // Formato de Google Ads Editor para anuncio adaptable de búsqueda. Supuesto: la campaña y el grupo se ajustan al importar.
      const tit = Array.from({ length: 15 }, (_, i) => g.titulares?.[i] || '');
      const des = Array.from({ length: 4 }, (_, i) => g.descripciones?.[i] || '');
      const cab = ['Campaign', 'Ad group', 'Ad type', ...tit.map((_, i) => `Headline ${i + 1}`), ...des.map((_, i) => `Description ${i + 1}`), 'Path 1', 'Path 2', 'Final URL'];
      const fila = [p.tema || 'Campaña', p.keyword || 'Grupo 1', 'Responsive search ad', ...tit, ...des, g.ruta?.[0] || '', g.ruta?.[1] || '', p.url || ''];
      const kw = [['Campaign', 'Ad group', 'Keyword', 'Criterion Type'], ...(g.keywords || []).map((k) => [p.tema || 'Campaña', p.keyword || 'Grupo 1', k.kw, { exacta: 'Exact', frase: 'Phrase', amplia: 'Broad' }[k.concordancia] || 'Phrase']),
        ...(g.negativas || []).map((k) => [p.tema || 'Campaña', p.keyword || 'Grupo 1', k, 'Negative Phrase'])];
      const esc = (v) => { const t = String(v ?? ''); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
      bajar('﻿' + [cab, fila].map((f) => f.map(esc).join(',')).join('\r\n'), `google-anuncio-${slug(p.tema)}.csv`, 'text/csv');
      bajar('﻿' + kw.map((f) => f.map(esc).join(',')).join('\r\n'), `google-palabras-${slug(p.tema)}.csv`, 'text/csv');
    };
    return html`<${TarjetaSemrush} s=${p.semrush} />
      ${(g.keywords || []).length > 0 && html`<table class="so-tabla"><thead><tr><th>Palabra clave</th><th>Volumen</th><th>CPC</th><th>KD</th><th>Concordancia</th></tr></thead>
        <tbody>${g.keywords.map((k, i) => html`<tr key=${i}><td>${k.kw}</td><td>${n(k.vol)}</td><td>${k.cpc ?? '—'}</td><td>${n(k.kd)}</td><td>${k.concordancia || ''}</td></tr>`)}</tbody></table>`}
      ${lista('titulares', 30, 'Titulares')}${lista('descripciones', 90, 'Descripciones')}
      ${(g.negativas || []).length > 0 && html`<p class="st-meta">Negativas: ${g.negativas.join(' · ')}</p>`}
      <div class="sr-acc"><button class="btn" onClick=${csv}>${I('descargar')}CSV para Google Ads Editor</button></div>`;
  }

  // landing
  return html`<iframe class="so-landing" sandbox="" srcdoc=${p.landing} title="Vista previa de la landing"></iframe>
    <div class="sr-acc"><button class="btn" onClick=${() => bajar(p.landing, `landing-${slug(p.tema)}.html`, 'text/html')}>${I('descargar')}Descargar HTML</button>
      <button class="btn" onClick=${() => { const w = window.open('', '_blank'); if (w) { w.document.write(p.landing); w.document.close(); } }}>${I('externo')}Abrir</button></div>`;
}

// Campos que llena la persona antes de pedir a Claude.
export function CamposSeo({ p, cambiar }) {
  const campo = (k, etq, ph, area) => html`<label class="ob-campo"><span>${etq}</span>${area
    ? html`<textarea class="control" rows="2" value=${p[k] || ''} placeholder=${ph} onChange=${(e) => cambiar({ [k]: e.target.value })}></textarea>`
    : html`<input class="control" value=${p[k] || ''} placeholder=${ph} onChange=${(e) => cambiar({ [k]: e.target.value })} />`}</label>`;
  return html`${(p.formato === 'blog' || p.formato === 'google') && campo('keyword', 'Palabra clave', 'Ej. marketing para clínicas')}
    ${p.formato !== 'blog' && campo('objetivo', 'Objetivo', 'Citas, registros, mensajes…')}
    ${campo('publico', 'Público', 'A quién le habla')}
    ${p.formato !== 'blog' && campo('oferta', 'Oferta', 'Qué se ofrece y por qué ahora', true)}
    ${p.formato !== 'blog' && campo('url', 'URL de destino', 'https://')}`;
}

// «Pedir artes»: piezas ligadas en Redes o Video, con el brief ya lleno.
const ARTES = {
  blog: [{ f: 'horizontal', red: 'Blog', t: 'Imagen destacada' }, { f: 'post45', red: 'LinkedIn', t: 'Post para LinkedIn' }, { f: 'reel', red: 'Instagram', t: 'Reel del artículo' }],
  meta: [{ f: 'post11', red: 'Instagram', t: 'Creativo 1:1' }, { f: 'post45', red: 'Instagram', t: 'Creativo 4:5' }, { f: 'story', red: 'Instagram', t: 'Creativo 9:16' }, { f: 'reel', red: 'Instagram', t: 'Video 9:16' }],
  google: [{ f: 'horizontal', red: 'Sitio web', t: 'Imagen horizontal (Display)' }, { f: 'post11', red: 'Sitio web', t: 'Imagen cuadrada (Display)' }],
  landing: [{ f: 'horizontal', red: 'Sitio web', t: 'Imagen del héroe' }, { f: 'post11', red: 'Instagram', t: 'Creativo para llevar tráfico' }],
};
export function PedirArtes({ p, m, db, yo, toast, cerrar }) {
  const opciones = ARTES[p.formato] || [];
  const [sel, setSel] = useState(new Set(opciones.slice(0, 2).map((o) => o.f + o.red)));
  const crear = () => {
    const base = p.formato === 'blog' ? (p.seo?.titulo || p.tema) : p.formato === 'meta' ? (p.anuncios?.[0]?.titular || p.tema) : (p.tema || '');
    const contexto = p.formato === 'blog' ? (p.seo?.meta || '') : p.formato === 'meta' ? (p.anuncios || []).map((a) => a.texto).join(' / ') : p.formato === 'google' ? (p.google?.titulares || []).slice(0, 3).join(' / ') : (p.oferta || '');
    const ids = [];
    for (const o of opciones.filter((o) => sel.has(o.f + o.red))) {
      const video = o.f === 'reel';
      const n = guardarStudio('studio_piezas', { marca: m.id, red: o.red, fecha: p.fecha || null, hora: p.hora || '10:00', formato: o.f, tipoVideo: video ? 'animacion' : undefined, duracion: video ? 15 : undefined,
        tema: `${o.t} · ${base}`.slice(0, 120), brief: `Arte para ${p.formato === 'blog' ? 'el artículo' : 'el anuncio'} «${base}». ${contexto}`.slice(0, 900), copy: p.formato === 'meta' ? (p.anuncios?.[0]?.texto || '') : (p.copy || ''),
        motor: 'Claude', estado: 'idea', versiones: [], comentarios: [{ quien: yo, cuando: new Date().toISOString(), texto: 'Arte pedido desde «' + (p.tema || 'pieza') + '»', sistema: true }], origen: p.id }, yo);
      ids.push(n.id);
    }
    if (!ids.length) return toast('Elige al menos un arte');
    guardarStudio('studio_piezas', { ...p, artes: [...(p.artes || []), ...ids] }, yo);
    toast(ids.length === 1 ? 'Arte creado en Redes' : `${ids.length} artes creados: aparecen en la parrilla`);
    cerrar();
  };
  return html`<div class="so-artes-elige">
    ${opciones.map((o) => html`<label key=${o.f + o.red} class="st-check"><input type="checkbox" checked=${sel.has(o.f + o.red)} onChange=${(e) => { const s = new Set(sel); e.target.checked ? s.add(o.f + o.red) : s.delete(o.f + o.red); setSel(s); }} /><span>${o.t}</span></label>`)}
    <div class="sr-acc"><button class="btn prim" onClick=${crear}>${I('mas')}Crear artes</button><button class="btn sr-sec" onClick=${cerrar}>Cancelar</button></div>
  </div>`;
}
