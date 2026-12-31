// Spark Studio · menú y selector de espacio (16 dic): archivo chico que el Portal carga siempre.
// El resto de Studio (studio.js y sus bloques) se descarga solo al entrar a Studio.
import { html } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';
import { mismaPersona, esAdmin } from './store.js?v=202612301600';

export function puedeAprobar(m, yo) { return m?.aprueba ? mismaPersona(m.aprueba, yo) : esAdmin(yo); }
export function porAprobarDe(db, yo) {
  return (db.studio_piezas || []).filter((p) => p.estado === 'revision' && puedeAprobar((db.studio_marcas || []).find((m) => m.id === p.marca), yo));
}

// ---------- Versiones y láminas (30 dic) ----------
// La versión vigente es la que se ve, se aprueba y se manda: la elegida; sin elegir, la última (de una pareja A y B, la A).
export function versionVigente(p) {
  const vs = p?.versiones || []; const n = vs.length;
  return vs.find((x) => x.id === p.elegida) || (n > 1 && vs[n - 1].etiqueta === 'B' && vs[n - 2].etiqueta === 'A' ? vs[n - 2] : vs[n - 1]);
}
// La pareja A y B a la que pertenece una versión, o null.
export function parejaDe(p, v) {
  const vs = p?.versiones || []; const i = vs.indexOf(v);
  if (v?.etiqueta === 'A' && vs[i + 1]?.etiqueta === 'B') return [v, vs[i + 1]];
  if (v?.etiqueta === 'B' && vs[i - 1]?.etiqueta === 'A') return [vs[i - 1], v];
  return null;
}
const esImagen = (r) => !!r?.archivo && (r.archivo.mime || '').startsWith('image/');
export const laminasDe = (db, v) => (v?.recursos || []).map((id) => (db.studio_recursos || []).find((r) => r.id === id)).filter(esImagen);
// Junta las láminas de cada carrusel en un solo elemento: { r } suelto, o { r: portada, laminas, pieza, titulo, etiqueta, ids }.
export function agruparCarruseles(db, recursos) {
  const porId = new Map((db.studio_recursos || []).map((r) => [r.id, r]));
  const grupoDe = new Map();
  for (const p of db.studio_piezas || []) {
    if (p.formato !== 'carrusel') continue;
    (p.versiones || []).forEach((v, i) => {
      const todos = (v.recursos || []).map((id) => porId.get(id)).filter(Boolean);
      const laminas = todos.filter(esImagen);
      if (laminas.length < 2) return;
      const g = { r: laminas[0], laminas, pieza: p, titulo: p.tema || laminas[0].nombre, etiqueta: `Carrusel · ${laminas.length} láminas · v${i + 1}${v.etiqueta || ''}`, ids: todos.map((r) => r.id) };
      for (const r of todos) if (!grupoDe.has(r.id)) grupoDe.set(r.id, g);
    });
  }
  const vistos = new Set();
  return recursos.flatMap((r) => {
    const g = grupoDe.get(r.id);
    if (!g) return [{ r }];
    if (vistos.has(g)) return [];
    vistos.add(g); return [g];
  });
}

// ---------- Menú del espacio Studio (el mismo menú lateral cambia de contenido; no hay menú nuevo) ----------
export const MENU_STUDIO = [
  { id: 'inicio', etq: 'Inicio', href: '#/studio', ico: 'inicio' },
  { id: 'clientes', etq: 'Clientes', href: '#/studio/marcas', ico: 'clientes' },
  { id: 'biblioteca', etq: 'Biblioteca', href: '#/studio/biblioteca', ico: 'archivo' },
  { id: 'investigacion', etq: 'Investigación', href: '#/studio/investigacion', ico: 'brujula' },
  { id: 'conexiones', etq: 'Conexiones', href: '#/studio/conexiones', ico: 'enlace' },
];
export const enStudio = (ruta) => ruta === '/studio' || ruta.startsWith('/studio/');
// 22 dic · 4 áreas: Crear · Plan · Revisar · Clientes (las rutas viejas caen en su área nueva).
// 22 dic (2.º rediseño): 3 opciones. Todo el trabajo del cliente vive en Inicio; Investigación y Conexiones van en Ajustes.
const SECCION = { inicio: 'inicio', crear: 'inicio', 'crear-avanzado': 'inicio', plan: 'inicio', 'plan-semana': 'inicio', calendario: 'inicio', redes: 'inicio', video: 'inicio', seo: 'inicio', pieza: 'inicio', aprobar: 'inicio', revisar: 'inicio', marca: 'clientes', marcas: 'clientes', estudio: 'investigacion' };
const seccion = (ruta) => { const s = ruta.split('/')[2] || 'inicio'; return SECCION[s] || s; };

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
  const it = (m) => html`<a key=${m.id} href=${m.href} class="ml-it" aria-current=${s === m.id ? 'page' : null}>${I(m.ico)}<span>${m.etq}</span>${m.proximo && html`<em class="st-prox">Próximo</em>`}${m.id === 'inicio' && pend > 0 && html`<em class="st-cuenta">${pend}</em>`}</a>`;
  return html`<div class="ml-grupo">${MENU_STUDIO.slice(0, 3).map(it)}</div>
    <p class="ml-etq">Ajustes</p>
    <div class="ml-grupo st-ajustes">${MENU_STUDIO.slice(3).map(it)}</div>`;
}
// Celular: la barra de abajo muestra lo de Studio.
export function DockStudio({ ruta }) {
  const s = seccion(ruta);
  return MENU_STUDIO.slice(0, 3).map((m) => html`<a key=${m.id} href=${m.href} class="dock-it" aria-current=${s === m.id ? 'page' : null}>${I(m.ico)}<span>${m.etq}</span></a>`)
    .concat(html`<a key="portal" href="#/" class="dock-it">${I('menu')}<span>Portal</span></a>`);
}

// ---------- Metricool de cada persona (30 dic) ----------
// Cada quien usa SU Metricool: el que autorizó en su cuenta de Claude, desde su propia Mac. Nunca se usa la cuenta de otra persona.
const ZONA_VIVO = 6 * 60000;
export const ID_MC = (yo) => 'metricool-' + yo;
export const misMarcasMc = (db, yo) => (db.studio_encargos || []).find((e) => e.id === ID_MC(yo))?.marcas || null;
export const marcaMcDe = (m, yo) => m?.web?.metricoolDe?.[yo] || m?.web?.metricool || '';
export function miMetricool(db, yo) {
  const es = db.studio_encargos || [];
  if ((es.find((e) => e.id === 'studio-conexiones')?.apagadas || []).includes('metricool')) return { ok: false, e: 'apagada', t: 'Metricool está apagada en Conexiones' };
  const mias = es.filter((e) => e.tipo === 'latido' && e.para && mismaPersona(e.para, yo));
  if (!mias.length) return { ok: false, e: 'sinmac', t: 'Conecta tu Mac y tu Metricool en Conexiones' };
  const l = mias.filter((e) => e.estado === 'activo' && Date.now() - new Date(e.cuando).getTime() < ZONA_VIVO)
    .sort((a, b) => parseFloat(b.version) - parseFloat(a.version))[0];
  if (!l) return { ok: false, e: 'dormida', t: 'Prende tu Mac: tu Metricool se usa desde ahí' };
  if (!(l.conectores || []).some((c) => c.ok && /^Metricool/i.test(c.nombre))) return { ok: false, e: 'falta', t: 'Falta conectar tu Metricool en Conexiones', l };
  return { ok: true, e: 'ok', t: 'Tu Metricool está conectado', l };
}
// Fecha y hora de esta computadora (no UTC), para comparar con la fecha de la pieza.
export function ahoraLocal() { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
