// Spark Studio · menú y selector de espacio (16 dic): archivo chico que el Portal carga siempre.
// El resto de Studio (studio.js y sus bloques) se descarga solo al entrar a Studio.
import { html } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111700';
import { mismaPersona, esAdmin } from './store.js?v=202612111700';

export function puedeAprobar(m, yo) { return m?.aprueba ? mismaPersona(m.aprueba, yo) : esAdmin(yo); }
export function porAprobarDe(db, yo) {
  return (db.studio_piezas || []).filter((p) => p.estado === 'revision' && puedeAprobar((db.studio_marcas || []).find((m) => m.id === p.marca), yo));
}

// ---------- Menú del espacio Studio (el mismo menú lateral cambia de contenido; no hay menú nuevo) ----------
export const MENU_STUDIO = [
  { id: 'inicio', etq: 'Inicio', href: '#/studio', ico: 'inicio' },
  { id: 'marcas', etq: 'Marcas', href: '#/studio/marcas', ico: 'paleta' },
  { id: 'biblioteca', etq: 'Biblioteca', href: '#/studio/biblioteca', ico: 'archivo' },
  { id: 'redes', etq: 'Redes', href: '#/studio/redes', ico: 'diseno' },
  { id: 'aprobar', etq: 'Por aprobar', href: '#/studio/aprobar', ico: 'check' },
  { id: 'video', etq: 'Video', href: '#/studio/video', ico: 'video' },
  { id: 'seo', etq: 'SEO y anuncios', href: '#/studio/seo', ico: 'documento' },
  { id: 'investigacion', etq: 'Investigación', href: '#/studio/investigacion', ico: 'brujula' },
  { id: 'conexiones', etq: 'Conexiones', href: '#/studio/conexiones', ico: 'enlace' },
];
export const enStudio = (ruta) => ruta === '/studio' || ruta.startsWith('/studio/');
const seccion = (ruta) => { const s = ruta.split('/')[2] || 'inicio'; return s === 'marca' ? 'marcas' : s === 'pieza' ? 'redes' : s === 'estudio' ? 'investigacion' : s; };

// Selector de espacio: Portal | Studio. Va arriba del menú (escritorio) y arriba de cada pantalla de Studio (celular).
export function Espacios({ studio }) {
  return html`<div class="st-espacios" role="tablist" aria-label="Espacio">
    <a role="tab" href="#/" aria-selected=${!studio ? 'true' : 'false'}>Portal</a>
    <a role="tab" href="#/studio" aria-selected=${studio ? 'true' : 'false'}>Spark Studio</a>
  </div>`;
}
export function ItemsStudio({ ruta, ctx }) {
  const s = seccion(ruta);
  const pend = ctx ? porAprobarDe(ctx.db, ctx.yo).length : 0;
  const it = (m) => html`<a key=${m.id} href=${m.href} class="ml-it" aria-current=${s === m.id ? 'page' : null}>${I(m.ico)}<span>${m.etq}</span>${m.proximo && html`<em class="st-prox">Próximo</em>`}${m.id === 'aprobar' && pend > 0 && html`<em class="st-cuenta">${pend}</em>`}</a>`;
  return html`<div class="ml-grupo">${MENU_STUDIO.filter((m) => ['inicio', 'marcas', 'biblioteca'].includes(m.id)).map(it)}</div>
    <p class="ml-etq">Crear</p>
    <div class="ml-grupo">${MENU_STUDIO.filter((m) => !['inicio', 'marcas', 'biblioteca', 'conexiones'].includes(m.id)).map(it)}</div>
    <div class="ml-grupo">${MENU_STUDIO.filter((m) => m.id === 'conexiones').map(it)}</div>`;
}
// Celular: la barra de abajo muestra lo de Studio.
export function DockStudio({ ruta }) {
  const s = seccion(ruta);
  return MENU_STUDIO.slice(0, 3).map((m) => html`<a key=${m.id} href=${m.href} class="dock-it" aria-current=${s === m.id ? 'page' : null}>${I(m.ico)}<span>${m.etq}</span></a>`)
    .concat(html`<a key="portal" href="#/" class="dock-it">${I('menu')}<span>Portal</span></a>`);
}

