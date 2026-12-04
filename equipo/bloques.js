// Modo programador · Fase P2: bloques propios y páginas nuevas, sin código.
// Los bloques y el orden de secciones viven en la base (ui-borrador / ui-publicado), no aquí.
import { html } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612041830';
import { uiActiva, composicionDe, paginaPorSlug, tareasDeBloque, esAdmin } from './store.js?v=202612041830';

// Solo se embeben servicios de Google (Drive, Docs, Sheets, Slides, Looker Studio) y Figma.
export const EMBEBIBLES = /^https:\/\/(docs\.google\.com|drive\.google\.com|lookerstudio\.google\.com|datastudio\.google\.com|www\.figma\.com)\//;
export const TIPOS_BLOQUE = {
  texto: 'Texto',
  enlaces: 'Enlaces',
  embebido: 'Embebido (Drive, Looker, Figma)',
  tareas: 'Lista de tareas',
  contador: 'Contador',
};
export const ESTADOS_TAREA = { abiertas: 'Abiertas', vencidas: 'Vencidas', hoy: 'Para hoy', semana: 'Próximos 7 días', espera: 'En espera', hechas: 'Terminadas' };

const puedeVer = (x, ctx) => !x.oculto && (x.roles !== 'admin' || (ctx.rolPrevia ? ctx.rolPrevia === 'admin' : esAdmin(ctx.yo)));

// Convierte enlaces https sueltos del texto en enlaces reales (sin HTML del usuario).
function textoConEnlaces(t) {
  return String(t || '').split(/(https:\/\/[^\s]+)/g).map((p, i) => (i % 2 ? html`<a key=${i} href=${p} target="_blank" rel="noopener">${p}</a>` : p));
}

export function Bloque({ b, ctx }) {
  const { db, yo } = ctx;
  const tit = b.titulo ? html`<h2 class="pt-h">${b.titulo}${b.tipo === 'tareas' ? html`<span class="num">${tareasDeBloque(b.filtro || {}, yo).length}</span>` : null}</h2>` : null;
  if (b.tipo === 'texto') return html`<section class="pt-panel bq bq-texto">${tit}<div class="bq-parrafos">${String(b.texto || '').split(/\n{2,}/).map((p, i) => html`<p key=${i}>${textoConEnlaces(p)}</p>`)}</div></section>`;
  if (b.tipo === 'enlaces') return html`<section class="pt-panel bq">${tit}<ul class="cp-lista">${(b.enlaces || []).map((x, i) => html`<li key=${i}><a href=${x.url} target=${x.url.startsWith('#') ? null : '_blank'} rel="noopener">${x.t} ${x.url.startsWith('#') ? null : I('externo')}</a></li>`)}</ul></section>`;
  if (b.tipo === 'embebido') {
    if (!EMBEBIBLES.test(b.url || '')) return html`<section class="pt-panel bq">${tit}<p class="pt-vacio">Este enlace no se puede embeber. Usa uno de Google Drive, Docs, Sheets, Slides, Looker Studio o Figma.</p></section>`;
    return html`<section class="pt-panel bq">${tit}<iframe class="bq-iframe" src=${b.url} style=${`height:${Math.min(1200, Math.max(200, Number(b.alto) || 480))}px`} loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-forms" title=${b.titulo || 'Contenido embebido'}></iframe></section>`;
  }
  const l = tareasDeBloque(b.filtro || {}, yo);
  if (b.tipo === 'contador') {
    const meta = Number(b.meta) || null;
    return html`<section class="pt-panel bq bq-contador"><small>${b.titulo || 'Contador'}</small><b class="num">${l.length}</b>${meta ? html`<span>meta ${meta}</span>` : null}</section>`;
  }
  if (b.tipo === 'tareas') {
    const max = Math.min(50, Number(b.filtro?.max) || 10);
    return html`<section class="pt-panel bq">${tit}${!l.length ? html`<p class="pt-vacio">Nada con este filtro.</p>` : html`<ul class="cp-lista bq-tareas">${l.slice(0, max).map((t) => html`<li key=${t.id}><button class="mt-t" onClick=${() => ctx.abrir(t.id)}><b>${t.titulo}</b></button>
      <span class="tenue">${db.clientes.find((c) => c.id === t.cliente)?.nombre || ''}${t.sinFecha ? '' : ' · ' + t.fecha}</span></li>`)}</ul>${l.length > max ? html`<p class="pt-nota">y ${l.length - max} más</p>` : null}`}</section>`;
  }
  return null;
}

// Pinta las secciones de una página en el orden del modo programador, con bloques propios intercalados.
// secciones: { id: vnode } en el orden de siempre.
export function Composicion({ pagina, secciones, ctx }) {
  const ui = uiActiva(ctx.modo);
  const ids = Object.keys(secciones);
  return composicionDe(ui, pagina, ids).filter((x) => puedeVer(x, ctx)).map((x) => (x.id.startsWith('b-')
    ? html`<${Bloque} key=${x.id} b=${ui.bloques[x.id]} ctx=${ctx} />`
    : html`<div key=${x.id} class="bq-sec" data-sec=${x.id}>${secciones[x.id]}</div>`));
}

export function PaginaPropia({ slug, ctx }) {
  const ui = uiActiva(ctx.modo);
  const p = paginaPorSlug(ui, slug);
  if (!p || (p.oculta && ctx.modo !== 'programador') || !puedeVer({ roles: p.roles }, ctx)) return html`<p class="pt-vacio">Esta página no existe o no está disponible para tu rol.</p>`;
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>${p.titulo}</h1>${p.subtitulo ? html`<span class="sub">${p.subtitulo}</span>` : null}</div></header>
    <${Composicion} pagina=${'p:' + p.id} secciones=${{}} ctx=${ctx} />
    ${!(ui.composicion?.['p:' + p.id] || []).length && html`<p class="pt-vacio">Página vacía. En el modo programador, agrégale bloques.</p>`}`;
}
