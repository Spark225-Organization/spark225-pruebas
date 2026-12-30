// Portal Studio (14 dic 2026): espacio de creación de contenido con IA dentro del mismo Portal.
// Bloque 1: Marcas (branding y perfiles por cliente) y Biblioteca (subir, ver y descargar recursos).
// Bloques 2–5: Redes, Video, SEO y anuncios (studio-redes.js, studio-seo.js) e Investigación (studio-investigacion.js).
// Nada de datos reales aquí: el branding de cada cliente vive en la base (studio_marcas), no en el código.
import { html, useState, useEffect, useRef } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';
import { guardarMarca, borrarMarca, agregarRecurso, cambiarRecurso, quitarRecurso, nuevoIdStudio, nube, prefsDe, guardarPrefs, esAdmin, store, personasUnicas } from './store.js?v=202612301600';
import { subirArchivoStudio, enlaceArchivoStudio, bajarArchivoStudio, borrarArchivoStudio } from './nube.js?v=202612301600';
import { Parrilla, PiezaVista, PorAprobar, porAprobarDe, FORMATOS } from './studio-redes.js?v=202612301600';
import { esSeo } from './studio-seo.js?v=202612301600';
import { kitFicha, PESTANAS, FeelingMarca, PlanMarca, LlenarClaude, Propuesta, PlanTrimestral, CalendarioCliente, SeoCliente, ResumenCliente } from './studio-ficha.js?v=202612301600';
import { puenteActivo } from './studio-redes.js?v=202612301600';
import { Investigacion, EstudioVista } from './studio-investigacion.js?v=202612301600';
import { ClienteHub, CrearPieza } from './studio-crear.js?v=202612301600';
import { ProgresoEncargos } from './studio-encargos.js?v=202612301600';
import { ChatStudio } from './studio-chat.js?v=202612301600';
import { Conexiones } from './studio-conexiones.js?v=202612301600';
import { SitioCliente } from './studio-sitio.js?v=202612301600';
import { PersonasAuto } from './studio-personas.js?v=202612301600';
import { GaleriaMarca, Carrusel } from './studio-galeria.js?v=202612301600';
import { Crear } from './studio-crear2.js?v=202612301600';
import { Plan } from './studio-plan.js?v=202612301600';
import { Revisar } from './studio-revisar.js?v=202612301600';
import { TodoCliente } from './studio-cliente.js?v=202612301600';
import { InicioCliente, InicioGeneral, CalendarioVista, CrearRapido } from './studio-inicio2.js?v=202612301600';

export { MENU_STUDIO, enStudio, Espacios, ItemsStudio, DockStudio } from './studio-menu.js?v=202612301600';
import { Espacios, agruparCarruseles } from './studio-menu.js?v=202612301600';

// ---------- Archivos: Storage de Supabase con sesión; en la demo, en este navegador (IndexedDB) ----------
const abrirIDB = () => new Promise((ok, mal) => {
  const r = indexedDB.open('portal-studio', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('archivos');
  r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
});
async function idb(modo, fn) {
  const db = await abrirIDB();
  return new Promise((ok, mal) => { const t = db.transaction('archivos', modo); const r = fn(t.objectStore('archivos')); t.oncomplete = () => ok(r?.result); t.onerror = () => mal(t.error); });
}
export const archivos = {
  subir: (ruta, f) => (nube.activa ? subirArchivoStudio(ruta, f) : idb('readwrite', (s) => s.put(f, ruta))),
  blob: (ruta) => (nube.activa ? bajarArchivoStudio(ruta) : idb('readonly', (s) => s.get(ruta))),
  borrar: (ruta) => (nube.activa ? borrarArchivoStudio(ruta) : idb('readwrite', (s) => s.delete(ruta))),
  async ver(ruta) { if (nube.activa) return enlaceArchivoStudio(ruta); const b = await archivos.blob(ruta); return b ? URL.createObjectURL(b) : null; },
  async descargar(ruta, nombre) {
    const url = nube.activa ? await enlaceArchivoStudio(ruta, nombre) : URL.createObjectURL(await archivos.blob(ruta));
    const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  },
};
export const LIMITE = 50 * 1024 * 1024;
export const slug = (t) => (t || 'archivo').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9.]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 60) || 'archivo';
const pl = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const tamTxt = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
export const tipoDe = (f) => (f.type.startsWith('image/') ? 'imagen' : f.type.startsWith('video/') ? 'video' : f.type === 'application/pdf' ? 'documento' : 'otro');

// Imagen reducida (logos y miniaturas) para no cargar archivos pesados en la base.
function reducir(fuente, max, formato = 'image/webp', calidad = 0.85) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k) || 1; c.height = Math.round(img.height * k) || 1;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      ok(c.toDataURL(formato, calidad));
    };
    img.onerror = () => ok(null);
    img.src = fuente;
  });
}
const leerDataURL = (f) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(f); });
export async function miniaturaDe(f) {
  if (f.type.startsWith('image/')) { const u = URL.createObjectURL(f); const m = await reducir(u, 360, 'image/jpeg', 0.72); URL.revokeObjectURL(u); return m; }
  if (!f.type.startsWith('video/')) return null;
  return new Promise((ok) => {
    const v = document.createElement('video'); const u = URL.createObjectURL(f); let listo = false;
    const fin = (r) => { if (listo) return; listo = true; URL.revokeObjectURL(u); ok(r); };
    v.muted = true; v.preload = 'metadata'; v.src = u;
    v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); };
    v.onseeked = () => { const k = Math.min(1, 360 / Math.max(v.videoWidth, v.videoHeight)); const c = document.createElement('canvas'); c.width = v.videoWidth * k; c.height = v.videoHeight * k; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); fin(c.toDataURL('image/jpeg', 0.7)); };
    v.onerror = () => fin(null); setTimeout(() => fin(null), 6000);
  });
}
// Colores principales de un logo (ignora transparente y casi blanco).
function coloresDeLogo(src) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); const k = Math.min(1, 80 / Math.max(img.width, img.height)); c.width = Math.max(1, img.width * k); c.height = Math.max(1, img.height * k);
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height).data; const cub = new Map();
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
        if (r > 235 && g > 235 && b > 235) continue;
        const kk = [r, g, b].map((v) => Math.round(v / 24) * 24).join(',');
        const e = cub.get(kk) || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += r; e.g += g; e.b += b; cub.set(kk, e);
      }
      const hex = (v) => Math.round(v).toString(16).padStart(2, '0');
      ok([...cub.values()].sort((a, b) => b.n - a.n).slice(0, 5).map((e) => '#' + hex(e.r / e.n) + hex(e.g / e.n) + hex(e.b / e.n)).map((h) => h.toUpperCase()));
    };
    img.onerror = () => ok([]);
    img.src = src;
  });
}

// Sube archivos a la Biblioteca y regresa los ids de los recursos creados (los usa también la pieza de Redes).
export async function subirRecursos(files, marca, yo, toast, extra = {}, alTerminarUno = () => {}) {
  const ids = [];
  for (const f of files) {
    try {
      if (f.size > LIMITE) { toast(`«${f.name}» pesa más de 50 MB: súbelo a Drive y agrega el enlace`); continue; }
      const id = nuevoIdStudio('rc');
      const ruta = `${marca || 'general'}/${id}-${slug(f.name)}`;
      const miniatura = await miniaturaDe(f);
      await archivos.subir(ruta, f);
      agregarRecurso({ id, marca, nombre: f.name.replace(/\.[^.]+$/, ''), tipo: tipoDe(f), herramienta: '', nota: '', archivo: { ruta, mime: f.type, tam: f.size, nombre: f.name }, miniatura, ...extra }, yo);
      ids.push(id);
    } catch (err) {
      toast(/bucket|not found/i.test(String(err?.message || err)) ? 'La Biblioteca aún no está activa en la base' : `No se pudo subir «${f.name}»`);
    } finally { alTerminarUno(); }
  }
  return ids;
}

// ---------- Kit de marca para IA: el texto que acompaña cada prompt (Claude, ChatGPT, Gemini, HeyGen) ----------
export function kitMarca(m, db) {
  if (!m) return '';
  const cli = db.clientes.find((c) => c.id === m.cliente);
  const l = [`MARCA: ${m.nombre}${cli && cli.nombre !== m.nombre ? ` (cliente: ${cli.nombre})` : ''}`];
  if ((m.colores || []).length) l.push('COLORES: ' + m.colores.map((c) => `${c.nombre || 'color'} ${c.hex}`).join(' · '));
  if (m.tipos?.titulos || m.tipos?.texto) l.push(`TIPOGRAFÍAS: títulos ${m.tipos?.titulos || '—'}; texto ${m.tipos?.texto || '—'}`);
  if (m.tono) l.push('TONO DE VOZ: ' + m.tono);
  if (m.publicos) l.push('PÚBLICOS: ' + m.publicos);
  if ((m.perfiles || []).length) l.push('PERFILES: ' + m.perfiles.map((p) => `${p.red}${p.usuario ? ' ' + p.usuario : ''}${p.publico ? ' (para ' + p.publico + ')' : ''}${p.frecuencia ? ', ' + p.frecuencia : ''}`).join(' · '));
  if (m.reglas) l.push('REGLAS: ' + m.reglas);
  if (m.medico) l.push('CONTENIDO MÉDICO: cumplir COFEPRIS; nada se publica sin el visto bueno del médico.');
  if ((m.logos || []).length) l.push('LOGOS: se adjuntan aparte; no redibujarlos ni cambiarles el color.');
  const ficha = kitFicha(m); // bloque B: feeling y plan de marca
  if (ficha) l.push(ficha);
  return l.join('\n');
}

// ---------- Utilidades de pantalla ----------
export const marcasDe = (db) => (db.studio_marcas || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const recursosDe = (db) => (db.studio_recursos || []).filter((r) => !r.borrado);
export function Logo({ m, grande }) {
  const src = m?.logos?.[0]?.src;
  const color = m?.colores?.[0]?.hex || '#4E5964';
  return html`<span class=${'st-logo' + (grande ? ' grande' : '')} style=${src ? '' : `background:${color}`}>${src ? html`<img src=${src} alt="" />` : (m?.nombre || '?').slice(0, 1).toUpperCase()}</span>`;
}
export function Cabecera({ titulo, sub, children }) {
  return html`<div class="solo-celular st-espacios-cel"><${Espacios} studio /></div>
    <header class="cab-inicio st-cab"><div class="cab-dia"><h1>${titulo}</h1>${sub && html`<span class="sub">${sub}</span>`}</div>${children && html`<div class="st-cab-acc">${children}</div>`}</header>`;
}

// ---------- Router de Studio ----------
export function Studio({ ruta, ctx }) {
  return html`<${VistaStudio} ruta=${ruta} ctx=${ctx} /><${ProgresoEncargos} db=${ctx.db} yo=${ctx.yo} puente=${puenteActivo(ctx.db)} />`;
}
function VistaStudio({ ruta, ctx }) {
  const partes = ruta.split('/');
  const sec = partes[2] || 'inicio';
  const id = decodeURIComponent(partes[3] || '');
  if (sec === 'marcas') return html`<${Marcas} ctx=${ctx} />`;
  if (sec === 'marca') return id === 'nueva' ? html`<${NuevaMarca} ctx=${ctx} />` : html`<${EditorMarca} key=${id} id=${id} pest=${partes[4] || 'resumen'} ctx=${ctx} />`;
  if (sec === 'biblioteca') return html`<${Biblioteca} ctx=${ctx} />`;
  if (sec === 'conexiones') return html`<${Conexiones} ctx=${ctx} />`;
  // 22 dic · rediseño en 4 áreas. Las rutas viejas (redes, video, seo, aprobar, …/crear) caen en Crear, Plan o Revisar.
  // 22 dic · Crear es una pantalla («¿de qué quieres hablar?»); el paso a paso completo queda en «Más opciones».
  if (sec === 'crear' && !partes[4]) return html`<${CrearRapido} key=${'cq' + id} marcaId=${id} ctx=${ctx} />`;
  if (sec === 'crear' || sec === 'crear-avanzado') return html`<${Crear} key=${'cr' + id + (partes[4] || '')} marcaId=${id} semilla=${partes[4]} ctx=${ctx} />`;
  if (['redes', 'video', 'seo'].includes(sec) && id && partes[4] === 'crear') return html`<${Crear} key=${'cr' + id + (partes[5] || '')} marcaId=${id} semilla=${partes[5]} ctx=${ctx} />`;
  // 22 dic (2.º rediseño): el calendario es solo para ver; el tablero con arrastre (Plan) queda en #/studio/plan-semana.
  if (sec === 'plan-semana') return html`<${Plan} key=${'pl' + id} marcaId=${id} ctx=${ctx} />`;
  if (sec === 'calendario' || sec === 'plan') return html`<${CalendarioVista} key=${'cv' + id} marcaId=${id} ctx=${ctx} />`;
  if ((sec === 'inicio' || ['redes', 'video', 'seo'].includes(sec)) && id) return html`<${InicioCliente} key=${'in' + id} marcaId=${id} ctx=${ctx} />`;
  if (sec === 'inicio' && !id) return (ctx.db.studio_marcas || []).some((m) => !m.archivada) ? html`<${InicioGeneral} key="ig" ctx=${ctx} />` : html`<${InicioCliente} key="in" ctx=${ctx} />`;
  if (sec === 'pieza') return html`<${PiezaVista} key=${id} id=${id} ctx=${ctx} />`;
  if (sec === 'aprobar' || sec === 'revisar') return html`<${Revisar} key=${'rv' + id} marcaId=${id} ctx=${ctx} />`;
  if (sec === 'investigacion') return html`<${Investigacion} key=${id} marcaId=${id} ctx=${ctx} />`;
  if (sec === 'estudio') return html`<${EstudioVista} key=${id} id=${id} ctx=${ctx} />`;
  if (PROXIMOS[sec]) return html`<${Proximo} p=${PROXIMOS[sec]} />`;
  return (ctx.db.studio_marcas || []).some((m) => !m.archivada) ? html`<${InicioGeneral} key="ig" ctx=${ctx} />` : html`<${InicioCliente} key="in" ctx=${ctx} />`;
}

const PROXIMOS = {
};
function Proximo({ p }) {
  return html`<${Cabecera} titulo=${p.t} sub=${p.hace} />
    <section class="pt-panel st-proximo">
      <span class="st-bloque">Bloque ${p.bloque} · Próximo</span>
      <div class="st-chips">${p.con.map((c) => html`<span key=${c} class="st-chip">${c}</span>`)}</div>
      <a class="btn" href="#/studio/biblioteca">${I('subir')}Subir a la Biblioteca</a>
    </section>`;
}

// ---------- Áreas: inicio con 4 paneles y centro por cliente ----------
export const AREAS = {
  redes: { t: 'Redes', ico: 'diseno', hace: 'Posts, carruseles, infografías y stories' },
  video: { t: 'Video', ico: 'video', hace: 'Edición, animación, HeyGen e IA generativa' },
  seo: { t: 'SEO y anuncios', ico: 'documento', hace: 'Blogs con Semrush, Meta, Google y landings' },
  investigacion: { t: 'Investigación', ico: 'brujula', hace: 'Competencia, redes, evidencia médica y reportes' },
};
const formatoDe = (id) => FORMATOS.find((f) => f.id === id);
// A qué área pertenece una pieza.
export const areaDePieza = (p) => (esSeo(p.formato) ? 'seo' : formatoDe(p.formato)?.video ? 'video' : 'redes');
const mesHoy = () => new Date().toISOString().slice(0, 7);
// Números de un cliente en un área: lo del mes, lo que espera revisión y lo pendiente.
function cuentasArea(db, area, m) {
  if (area === 'investigacion') {
    const es = (db.studio_estudios || []).filter((e) => e.marca === m.id);
    return [[es.length, es.length === 1 ? 'estudio' : 'estudios'], [es.filter((e) => e.estado === 'borrador').length, 'por revisar']];
  }
  const ps = (db.studio_piezas || []).filter((p) => p.marca === m.id && areaDePieza(p) === area);
  return [[ps.filter((p) => (p.fecha || '').startsWith(mesHoy())).length, 'este mes'], [ps.filter((p) => p.estado === 'revision').length, 'por aprobar'], [ps.filter((p) => ['idea', 'produccion', 'cambios'].includes(p.estado)).length, 'en curso']];
}

function InicioStudio({ ctx }) {
  const { db } = ctx;
  const marcas = marcasDe(db);
  const recientes = recursosDe(db).slice(0, 8);
  const totalArea = (k) => marcas.reduce((s, m) => s + (cuentasArea(db, k, m)[1]?.[0] || 0), 0);
  return html`<${Cabecera} titulo="Spark Studio" sub="Pide lo que necesitas o elige un área" />
    <${ChatStudio} ctx=${ctx} />
    <div class="st-areas">${Object.entries(AREAS).map(([k, a]) => { const n = totalArea(k); return html`<a key=${k} class="st-area" href=${'#/studio/' + k}>
      ${I(a.ico)}<b>${a.t}</b><small>${a.hace}</small>${n > 0 && html`<em class="st-cuenta">${n} ${k === 'investigacion' ? 'por revisar' : 'por aprobar'}</em>`}</a>`; })}</div>
    <section class="pt-panel">
      <h2 class="pt-h">Clientes <span class="num">${marcas.length}</span><a class="st-h-acc" href="#/studio/marca/nueva">${I('mas')}Nuevo</a></h2>
      ${marcas.length ? html`<div class="st-marcas-mini">${marcas.map((m) => html`<a key=${m.id} class="st-mm" href=${'#/studio/crear/' + m.id}><${Logo} m=${m} /><span>${m.nombre}</span></a>`)}</div>`
        : html`<p class="pt-vacio">Empieza por el cliente: logo, colores, tono y perfiles.</p>`}
    </section>
    <section class="pt-panel">
      <h2 class="pt-h">Recientes<a class="st-h-acc" href="#/studio/biblioteca">Biblioteca${I('adelante')}</a></h2>
      ${recientes.length ? html`<div class="st-rejilla chica">${recientes.map((r) => html`<${Tarjeta} key=${r.id} r=${r} ctx=${ctx} abrir=${() => { location.hash = '#/studio/biblioteca'; }} />`)}</div>`
        : html`<p class="pt-vacio">Aún no hay recursos.</p>`}
    </section>`;
}

// Centro de un área: primero se elige el cliente.
function Centro({ area, ctx }) {
  const { db } = ctx;
  const a = AREAS[area];
  const marcas = marcasDe(db);
  return html`<${Cabecera} titulo=${a.t} sub="¿Para qué cliente?" />
    ${marcas.length ? html`<div class="st-clientes">${marcas.map((m) => {
      const cli = db.clientes.find((c) => c.id === m.cliente);
      return html`<a key=${m.id} class="st-cli" href=${`#/studio/${area}/${m.id}`}>
        <span class="st-cli-cab"><${Logo} m=${m} grande /><span><b>${m.nombre}</b><small>${cli && cli.nombre !== m.nombre ? cli.nombre : (m.perfiles || []).map((p) => p.red).slice(0, 3).join(' · ') || 'Cliente'}</small></span></span>
        <span class="st-cli-num">${cuentasArea(db, area, m).map(([n, t]) => html`<span key=${t} class=${n ? 'hay' : ''}><b>${n}</b>${t}</span>`)}</span>
      </a>`; })}</div>`
      : html`<section class="pt-panel"><p class="pt-vacio">Primero da de alta un cliente.</p><a class="btn prim" href="#/studio/marca/nueva">Nuevo cliente</a></section>`}`;
}

// ---------- Marcas ----------
function Marcas({ ctx }) {
  const { db } = ctx;
  const marcas = marcasDe(db);
  const rec = recursosDe(db);
  return html`<${Cabecera} titulo="Clientes" sub="Todo de cada cliente: perfil, gustos, archivos, personas y plan"><a class="btn prim" href="#/studio/marca/nueva">${I('mas')}Nuevo cliente</a><//>
    ${marcas.length ? html`<div class="st-marcas">${marcas.map((m) => {
      const cli = db.clientes.find((c) => c.id === m.cliente);
      const n = rec.filter((r) => r.marca === m.id).length;
      return html`<a key=${m.id} class="st-marca" href=${'#/studio/marca/' + m.id}>
        <${Logo} m=${m} grande />
        <span class="st-marca-txt"><b>${m.nombre}</b><small>${cli && cli.nombre !== m.nombre ? cli.nombre : 'Marca'}</small></span>
        <span class="st-paleta">${(m.colores || []).slice(0, 6).map((c, i) => html`<i key=${i} style=${'background:' + c.hex}></i>`)}</span>
        <span class="st-cuentas">${pl((m.perfiles || []).length, 'perfil', 'perfiles')} · ${pl(n, 'recurso', 'recursos')}${m.medico ? html` · <em class="st-med">Médico</em>` : ''}</span>
      </a>`;
    })}</div>` : html`<section class="pt-panel"><p class="pt-vacio">No hay marcas todavía.</p></section>`}`;
}

function NuevaMarca({ ctx }) {
  const { db, yo, toast } = ctx;
  const usados = new Set(marcasDe(db).map((m) => m.cliente).filter(Boolean));
  const clientes = db.clientes.filter((c) => !usados.has(c.id) && c.id !== 'personal' && c.etapa !== 'perdido').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const [cliente, setCliente] = useState('');
  const [nombre, setNombre] = useState('');
  const crear = () => {
    const cli = db.clientes.find((c) => c.id === cliente);
    const n = (nombre || cli?.nombre || '').trim();
    if (!n) return toast('Elige el cliente o escribe el nombre de la marca');
    const m = guardarMarca({ nombre: n, cliente: cli?.id || null, logos: [], colores: cli?.color ? [{ nombre: 'Principal', hex: cli.color.toUpperCase() }] : [], tipos: {}, perfiles: [], medico: false }, yo);
    location.hash = '#/studio/marca/' + m.id + '/identidad';
  };
  return html`<${Cabecera} titulo="Nueva marca" />
    <section class="pt-panel st-form">
      <label class="ob-campo"><span>Cliente</span>
        <select class="control" value=${cliente} onChange=${(e) => { setCliente(e.target.value); const c = db.clientes.find((x) => x.id === e.target.value); if (c) setNombre(c.nombre); }}>
          <option value="">— Otra marca (sin cliente) —</option>
          ${clientes.map((c) => html`<option key=${c.id} value=${c.id}>${c.nombre}</option>`)}
        </select></label>
      <label class="ob-campo"><span>Nombre de la marca</span><input class="control" value=${nombre} onInput=${(e) => setNombre(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && crear()} /></label>
      <div class="st-acc"><a class="btn fantasma" href="#/studio/marcas">Cancelar</a><button class="btn prim" onClick=${crear}>Crear</button></div>
    </section>`;
}

export const REDES = ['LinkedIn', 'Instagram', 'Facebook', 'TikTok', 'YouTube', 'X', 'Blog', 'Newsletter', 'Sitio web', 'WhatsApp', 'Otra'];

function EditorMarca({ id, pest, ctx }) {
  const { db, yo, toast } = ctx;
  const m = (db.studio_marcas || []).find((x) => x.id === id);
  const subir = useRef(null);
  const [kitVisto, setKitVisto] = useState(false);
  const [llenar, setLlenar] = useState(false);
  useEffect(() => { if (m) guardarPrefs(yo, { studioMarca: m.id }); }, [id]);
  if (!m) return html`<${Cabecera} titulo="Cliente" /><section class="pt-panel"><p class="pt-vacio">Este cliente ya no existe.</p><a class="btn" href="#/studio/marcas">Ver clientes</a></section>`;
  // 22 dic · 5 pestañas; las viejas caen en la nueva que las contiene.
  const pv = { feeling: 'identidad', trimestre: 'plan', seo: 'plan', calendario: 'plan', galeria: 'personas' }[pest] || pest;
  const cambiar = (c) => guardarMarca({ ...m, ...c }, yo);
  const tipos = m.tipos || {};
  const colores = m.colores || [];
  const perfiles = m.perfiles || [];
  const ponColor = (i, c) => cambiar({ colores: colores.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const ponPerfil = (i, c) => cambiar({ perfiles: perfiles.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const subirLogos = async (files) => {
    const nuevos = [];
    for (const f of files) {
      if (!f.type.startsWith('image/')) { toast(`«${f.name}» no es una imagen`); continue; }
      let src = f.type === 'image/svg+xml' && f.size < 200 * 1024 ? await leerDataURL(f) : null;
      if (!src) { const u = URL.createObjectURL(f); src = await reducir(u, 640); URL.revokeObjectURL(u); }
      if (src) nuevos.push({ id: nuevoIdStudio('lg'), nombre: f.name.replace(/\.[^.]+$/, ''), src });
    }
    if (!nuevos.length) return;
    const logos = [...(m.logos || []), ...nuevos];
    let extra = {};
    if (!colores.length || (colores.length === 1 && colores[0].nombre === 'Principal')) {
      const cs = await coloresDeLogo(nuevos[0].src);
      if (cs.length) extra = { colores: cs.map((hex, i) => ({ nombre: ['Principal', 'Secundario', 'Acento', 'Apoyo', 'Apoyo 2'][i], hex })) };
    }
    cambiar({ logos, ...extra });
    toast(nuevos.length === 1 ? 'Logo agregado' : `${nuevos.length} logos agregados`);
  };
  const sacarColores = async () => {
    const src = m.logos?.[0]?.src; if (!src) return;
    const cs = await coloresDeLogo(src);
    if (!cs.length) return toast('No se pudieron leer colores del logo');
    const ya = new Set(colores.map((c) => c.hex.toUpperCase()));
    const nuevos = cs.filter((h) => !ya.has(h)).map((hex) => ({ nombre: '', hex }));
    cambiar({ colores: [...colores, ...nuevos] });
    toast(nuevos.length ? `${nuevos.length} colores del logo` : 'Esos colores ya están');
  };
  const copiarKit = async () => {
    try { await navigator.clipboard.writeText(kitMarca(m, db)); toast('Kit copiado'); } catch (_) { setKitVisto(true); toast('Selecciona y copia el texto'); }
  };
  const encFicha = (db.studio_encargos || []).filter((e) => e.tipo === 'ficha' && e.marca === m.id).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
  const fichaEnCurso = encFicha && (encFicha.estado === 'pendiente' || encFicha.estado === 'trabajando');
  const puedeBorrar = esAdmin(yo) || m.por === yo;
  const borrar = () => {
    if (!confirm(`¿Borrar la marca «${m.nombre}»? Sus recursos se quedan en la Biblioteca.`)) return;
    borrarMarca(m.id); location.hash = '#/studio/marcas'; toast('Marca borrada');
  };
  return html`<${Cabecera} titulo=${m.nombre} sub=${db.clientes.find((c) => c.id === m.cliente)?.nombre || 'Cliente'}>
      <a class="btn" href="#/studio/biblioteca" onClick=${() => guardarPrefs(yo, { studioMarca: m.id })}>${I('archivo')}Biblioteca</a>
      <button class="btn" disabled=${fichaEnCurso} onClick=${() => setLlenar(!llenar)}>${I('chat')}Llenar con Claude</button>
      <button class="btn" onClick=${copiarKit}>${I('cadena')}Copiar kit para IA</button>
      <a class="btn prim" href=${'#/studio/crear/' + m.id}>${I('mas')}Crear contenido</a><//>
    <div class="segmentado fi-pest" role="tablist" aria-label="Ficha del cliente">${PESTANAS.map((t) => t.proximo
      ? html`<button key=${t.id} disabled title="Próximo bloque">${t.t}</button>`
      : html`<button key=${t.id} role="tab" aria-pressed=${pv === t.id} onClick=${() => { location.hash = `#/studio/marca/${m.id}${t.id === 'resumen' ? '' : '/' + t.id}`; }}>${t.t}</button>`)}</div>
    ${llenar && html`<${LlenarClaude} m=${m} yo=${yo} toast=${toast} activo=${puenteActivo(db)} cerrar=${() => setLlenar(false)} />`}
    ${fichaEnCurso && html`<p class="sr-encargo"><i></i>${encFicha.estado === 'trabajando' ? 'Claude está armando la ficha… (2 a 5 minutos)' : puenteActivo(db) ? 'En fila para Claude…' : 'En fila: se hará cuando la Mac del puente esté prendida'}</p>`}
    ${encFicha?.estado === 'error' && html`<p class="sr-encargo error">Claude no pudo: ${encFicha.error}</p>`}
    <${Propuesta} m=${m} yo=${yo} toast=${toast} />
    ${pv === 'plan' && html`<${PlanMarca} m=${m} yo=${yo} />`}
    ${pv === 'plan' && html`<${PlanTrimestral} m=${m} yo=${yo} db=${db} formatos=${FORMATOS} redes=${[...new Set([...(m.perfiles || []).map((x) => x.red), ...REDES])]} area=${(f) => areaDePieza({ formato: f })} activo=${puenteActivo(db)} toast=${toast} />`}
    ${pv === 'resumen' && html`<${TodoCliente} m=${m} db=${db} yo=${yo} toast=${toast} />`}
    ${pv === 'plan' && html`<${SeoCliente} m=${m} yo=${yo} db=${db} toast=${toast} activo=${puenteActivo(db)} />`}
    ${pv === 'sitio' && html`<${SitioCliente} m=${m} yo=${yo} db=${db} toast=${toast} />`}
    ${pv === 'personas' && html`<${PersonasAuto} m=${m} yo=${yo} db=${db} toast=${toast} />`}
    ${pv === 'personas' && html`<${GaleriaMarca} m=${m} yo=${yo} db=${db} toast=${toast} />`}
    ${pv === 'identidad' && html`<div class="st-editor">
      <section class="pt-panel">
        <h2 class="pt-h">Identidad</h2>
        <div class="st-campos">
          <label class="ob-campo"><span>Nombre</span><input class="control" value=${m.nombre} onChange=${(e) => e.target.value.trim() && cambiar({ nombre: e.target.value.trim() })} /></label>
          <label class="ob-campo"><span>Cliente</span><select class="control" value=${m.cliente || ''} onChange=${(e) => cambiar({ cliente: e.target.value || null })}>
            <option value="">— Sin cliente —</option>${db.clientes.filter((c) => c.id !== 'personal').slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((c) => html`<option key=${c.id} value=${c.id}>${c.nombre}</option>`)}</select></label>
          <label class="ob-campo"><span>Aprueba</span><select class="control" value=${m.aprueba || ''} onChange=${(e) => cambiar({ aprueba: e.target.value || null })}>
            <option value="">— Un administrador —</option>${personasUnicas(yo).map((p) => html`<option key=${p.id} value=${p.id}>${p.nombre}</option>`)}</select></label>
          <label class="ob-campo"><span>Carpeta de Drive</span><input class="control" type="url" placeholder="https://drive.google.com/…" value=${m.drive || ''} onChange=${(e) => cambiar({ drive: e.target.value.trim() })} /></label>
        </div>
        <label class="st-check"><input type="checkbox" checked=${!!m.medico} onChange=${(e) => cambiar({ medico: e.target.checked })} /><span>Contenido médico · visto bueno del médico (COFEPRIS)</span></label>
      </section>

      <section class="pt-panel">
        <h2 class="pt-h">Logos<button class="st-h-acc" onClick=${() => subir.current?.click()}>${I('subir')}Subir</button></h2>
        <input ref=${subir} type="file" accept="image/*" multiple hidden onChange=${(e) => { subirLogos([...e.target.files]); e.target.value = ''; }} />
        ${(m.logos || []).length ? html`<div class="st-logos">${m.logos.map((l, i) => html`<figure key=${l.id} class="st-logo-fig">
            <img src=${l.src} alt=${l.nombre} />
            <input class="control sutil" value=${l.nombre} aria-label="Nombre del logo" onChange=${(e) => cambiar({ logos: m.logos.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)) })} />
            <span class="st-fig-acc">
              <a class="icon-btn" href=${l.src} download=${slug(m.nombre + '-' + l.nombre)} aria-label="Descargar">${I('descargar')}</a>
              <button class="icon-btn peligro" aria-label="Quitar logo" onClick=${() => cambiar({ logos: m.logos.filter((x) => x.id !== l.id) })}>${I('x')}</button>
            </span></figure>`)}</div>`
          : html`<button class="st-soltar" onClick=${() => subir.current?.click()}>${I('subir')}<span>Sube el logo (PNG, SVG o JPG)</span></button>`}
      </section>

      <section class="pt-panel">
        <h2 class="pt-h">Colores${m.logos?.length ? html`<button class="st-h-acc" onClick=${sacarColores}>Del logo</button>` : null}</h2>
        <div class="st-colores">
          ${colores.map((c, i) => html`<div key=${i} class="st-color">
            <input type="color" value=${/^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : '#000000'} aria-label="Color" onChange=${(e) => ponColor(i, { hex: e.target.value.toUpperCase() })} />
            <span><input class="control sutil" placeholder="Nombre" value=${c.nombre} onChange=${(e) => ponColor(i, { nombre: e.target.value })} />
              <input class="control sutil st-hex" value=${c.hex} aria-label="Código" onChange=${(e) => { const v = e.target.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) ponColor(i, { hex: (v[0] === '#' ? v : '#' + v).toUpperCase() }); }} /></span>
            <button class="icon-btn" aria-label="Quitar color" onClick=${() => cambiar({ colores: colores.filter((_, j) => j !== i) })}>${I('x')}</button>
          </div>`)}
          <button class="st-color st-agregar" onClick=${() => cambiar({ colores: [...colores, { nombre: '', hex: '#4E5964' }] })}>${I('mas')}<span>Color</span></button>
        </div>
      </section>

      <section class="pt-panel">
        <h2 class="pt-h">Tipografías</h2>
        <div class="st-campos">
          <label class="ob-campo"><span>Títulos</span><input class="control" placeholder="p. ej. Sora" value=${tipos.titulos || ''} onChange=${(e) => cambiar({ tipos: { ...tipos, titulos: e.target.value.trim() } })} /></label>
          <label class="ob-campo"><span>Texto</span><input class="control" placeholder="p. ej. Inter" value=${tipos.texto || ''} onChange=${(e) => cambiar({ tipos: { ...tipos, texto: e.target.value.trim() } })} /></label>
        </div>
      </section>

      <section class="pt-panel st-ancho">
        <h2 class="pt-h">Perfiles <span class="num">${perfiles.length}</span><button class="st-h-acc" onClick=${() => cambiar({ perfiles: [...perfiles, { id: nuevoIdStudio('pf'), red: 'LinkedIn', usuario: '', publico: '', frecuencia: '' }] })}>${I('mas')}Perfil</button></h2>
        ${perfiles.length ? html`<div class="st-perfiles">
          <div class="st-perfil st-perfil-cab"><span>Red</span><span>Usuario o enlace</span><span>Público</span><span>Frecuencia</span><span></span></div>
          ${perfiles.map((p, i) => html`<div key=${p.id} class="st-perfil">
            <select class="control" value=${p.red} aria-label="Red" onChange=${(e) => ponPerfil(i, { red: e.target.value })}>${REDES.map((r) => html`<option key=${r} value=${r}>${r}</option>`)}</select>
            <input class="control" placeholder="@usuario o https://…" value=${p.usuario} aria-label="Usuario o enlace" onChange=${(e) => ponPerfil(i, { usuario: e.target.value.trim() })} />
            <input class="control" placeholder="¿A quién le habla?" value=${p.publico} aria-label="Público" onChange=${(e) => ponPerfil(i, { publico: e.target.value })} />
            <input class="control" placeholder="p. ej. 3 por semana" value=${p.frecuencia} aria-label="Frecuencia" onChange=${(e) => ponPerfil(i, { frecuencia: e.target.value })} />
            <button class="icon-btn" aria-label="Quitar perfil" onClick=${() => cambiar({ perfiles: perfiles.filter((x) => x.id !== p.id) })}>${I('x')}</button>
          </div>`)}</div>` : html`<p class="pt-vacio">Agrega sus redes y canales.</p>`}
      </section>

      <section class="pt-panel st-ancho">
        <h2 class="pt-h">Kit para IA<button class="st-h-acc" onClick=${() => setKitVisto(!kitVisto)}>${kitVisto ? 'Ocultar' : 'Ver'}</button></h2>
        ${kitVisto ? html`<pre class="st-kit">${kitMarca(m, db)}</pre>` : html`<p class="pt-vacio">Va con cada prompt de Claude, ChatGPT, Gemini o HeyGen.</p>`}
      </section>
    </div>`}
    ${pv === 'identidad' && html`<${FeelingMarca} m=${m} yo=${yo} />`}
    ${puedeBorrar && html`<p class="st-pie"><button class="btn peligro" onClick=${borrar}>${I('papelera')}Borrar marca</button></p>`}`;
}

// ---------- Biblioteca ----------
const TIPOS = [{ id: 'imagen', t: 'Imagen' }, { id: 'carrusel', t: 'Carrusel' }, { id: 'grafico', t: 'Gráfico' }, { id: 'video', t: 'Video' }, { id: 'documento', t: 'Documento' }, { id: 'enlace', t: 'Enlace' }, { id: 'otro', t: 'Otro' }];
const HERRAMIENTAS = ['Claude', 'ChatGPT', 'Gemini', 'HeyGen', 'Editor Spark', 'Diseño propio', 'Otra'];
const tipoTxt = (id) => TIPOS.find((t) => t.id === id)?.t || 'Otro';
const icoTipo = (t) => ({ video: 'video', documento: 'documento', enlace: 'externo', grafico: 'grafica', carrusel: 'cuadricula' }[t] || 'archivo');

function Tarjeta({ r, ctx, abrir, sel, alternar }) {
  const m = (ctx.db.studio_marcas || []).find((x) => x.id === r.marca);
  return html`<div class=${'st-tarjeta' + (sel ? ' sel' : '')}>
    <button class="st-mini" onClick=${abrir} aria-label=${'Abrir ' + r.nombre}>${r.miniatura ? html`<img src=${r.miniatura} alt="" loading="lazy" />` : I(icoTipo(r.tipo))}${r.tipo === 'video' && html`<em class="st-play">${I('video')}</em>`}</button>
    ${alternar && html`<input type="checkbox" class="st-sel" checked=${sel} aria-label=${'Seleccionar ' + r.nombre} onChange=${alternar} />`}
    <span class="st-t-txt"><b title=${r.nombre}>${r.nombre}</b><small>${m ? m.nombre : 'Sin marca'} · ${tipoTxt(r.tipo)}${r.herramienta ? ' · ' + r.herramienta : ''}</small></span>
  </div>`;
}

// Un carrusel completo en una sola tarjeta: se desliza ahí mismo y abre su pieza.
function TarjetaCarrusel({ g, abrir, sel, alternar }) {
  return html`<div class=${'st-tarjeta' + (sel ? ' sel' : '')}>
    <${Carrusel} chico laminas=${g.laminas} titulo=${g.titulo} abrir=${abrir} />
    <input type="checkbox" class="st-sel" checked=${sel} aria-label=${'Seleccionar el carrusel ' + g.titulo} onChange=${alternar} />
    <a class="st-t-txt" href=${'#/studio/pieza/' + g.pieza.id}><b title=${g.titulo}>${g.titulo}</b><small>${g.etiqueta}</small></a>
  </div>`;
}

function Biblioteca({ ctx }) {
  const { db, yo, toast } = ctx;
  const marcas = marcasDe(db);
  const pref = prefsDe(yo).studioMarca;
  const [marca, setMarcaL] = useState(marcas.some((m) => m.id === pref) ? pref : 'todas');
  const [tipo, setTipo] = useState('todos');
  const [buscar, setBuscar] = useState('');
  const [subiendo, setSubiendo] = useState(0);
  const [abierto, setAbierto] = useState(null);
  const [sel, setSel] = useState(new Set());
  const [sobre, setSobre] = useState(false);
  const [enlace, setEnlace] = useState(false);
  const input = useRef(null);
  const setMarca = (v) => { setMarcaL(v); setSel(new Set()); if (v !== 'todas') guardarPrefs(yo, { studioMarca: v }); };
  const q = buscar.trim().toLowerCase();
  const lista = recursosDe(db).filter((r) => (marca === 'todas' || r.marca === marca) && (tipo === 'todos' || r.tipo === tipo) && (!q || (r.nombre + ' ' + (r.nota || '') + ' ' + (r.herramienta || '')).toLowerCase().includes(q)));
  const tiposUsados = TIPOS.filter((t) => recursosDe(db).some((r) => r.tipo === t.id));

  const subir = async (files) => {
    if (!files.length) return;
    const destino = marca === 'todas' ? null : marca;
    setSubiendo((n) => n + files.length);
    const ids = await subirRecursos(files, destino, yo, toast, {}, () => setSubiendo((n) => n - 1));
    if (ids.length) toast(ids.length === 1 ? 'Recurso subido' : `${ids.length} recursos subidos`);
  };
  const descargarZip = async () => {
    const elegidos = recursosDe(db).filter((r) => sel.has(r.id) && r.archivo);
    if (!elegidos.length) return;
    if (elegidos.length === 1) return archivos.descargar(elegidos[0].archivo.ruta, elegidos[0].archivo.nombre);
    toast('Preparando ZIP…');
    try {
      const { default: JSZip } = await import('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm');
      const zip = new JSZip(); const usados = new Set();
      for (const r of elegidos) {
        let n = r.archivo.nombre || slug(r.nombre); while (usados.has(n)) n = '1-' + n; usados.add(n);
        zip.file(n, await archivos.blob(r.archivo.ruta));
      }
      const b = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'studio-' + new Date().toISOString().slice(0, 10) + '.zip'; a.click();
    } catch (_) { toast('No se pudo armar el ZIP'); }
  };
  const grupos = ['todos', 'imagen'].includes(tipo) ? agruparCarruseles(db, lista) : lista.map((r) => ({ r })); // un carrusel = una tarjeta
  const alternarGrupo = (ids) => setSel((s) => { const n = new Set(s); const todos = ids.every((x) => n.has(x)); ids.forEach((x) => (todos ? n.delete(x) : n.add(x))); return n; });
  const alternar = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const conArchivo = lista.filter((r) => r.archivo);

  return html`<${Cabecera} titulo="Biblioteca" sub=${marca === 'todas' ? 'Todas las marcas' : marcas.find((m) => m.id === marca)?.nombre}>
      <button class="btn" onClick=${() => setEnlace(true)}>${I('enlace')}Enlace</button>
      <button class="btn prim" onClick=${() => input.current?.click()}>${I('subir')}Subir</button><//>
    <input ref=${input} type="file" multiple hidden onChange=${(e) => { subir([...e.target.files]); e.target.value = ''; }} />
    <div class="st-barra">
      <select class="control chico" value=${marca} aria-label="Marca" onChange=${(e) => setMarca(e.target.value)}>
        <option value="todas">Todas las marcas</option>${marcas.map((m) => html`<option key=${m.id} value=${m.id}>${m.nombre}</option>`)}</select>
      <div class="segmentado st-tipos">
        <button aria-pressed=${tipo === 'todos'} onClick=${() => setTipo('todos')}>Todo</button>
        ${tiposUsados.map((t) => html`<button key=${t.id} aria-pressed=${tipo === t.id} onClick=${() => setTipo(t.id)}>${t.t}</button>`)}
      </div>
      <input class="control chico st-buscar" type="search" placeholder="Buscar" value=${buscar} onInput=${(e) => setBuscar(e.target.value)} />
      ${conArchivo.length > 0 && html`<button class="btn fantasma st-todo" onClick=${() => setSel(sel.size ? new Set() : new Set(conArchivo.map((r) => r.id)))}>${sel.size ? 'Quitar selección' : 'Seleccionar todo'}</button>`}
      ${sel.size > 0 && html`<button class="btn" onClick=${descargarZip}>${I('descargar')}Descargar ${sel.size}${sel.size > 1 ? ' (ZIP)' : ''}</button>`}
    </div>
    <div class=${'st-zona' + (sobre ? ' sobre' : '')}
      onDragOver=${(e) => { e.preventDefault(); setSobre(true); }} onDragLeave=${() => setSobre(false)}
      onDrop=${(e) => { e.preventDefault(); setSobre(false); subir([...e.dataTransfer.files]); }}>
      ${subiendo > 0 && html`<p class="st-subiendo"><i></i>Subiendo ${subiendo}…</p>`}
      ${lista.length ? html`<div class="st-rejilla">${grupos.map((g) => (g.laminas
        ? html`<${TarjetaCarrusel} key=${'g' + g.pieza.id + g.etiqueta} g=${g} abrir=${(r) => setAbierto(r.id)} sel=${g.ids.every((x) => sel.has(x))} alternar=${() => alternarGrupo(g.ids)} />`
        : html`<${Tarjeta} key=${g.r.id} r=${g.r} ctx=${ctx} abrir=${() => setAbierto(g.r.id)} sel=${sel.has(g.r.id)} alternar=${g.r.archivo ? () => alternar(g.r.id) : null} />`))}</div>`
        : html`<button class="st-soltar grande" onClick=${() => input.current?.click()}>${I('subir')}<span>Arrastra aquí imágenes, videos o PDF${marca !== 'todas' ? ' de ' + (marcas.find((m) => m.id === marca)?.nombre || '') : ''}</span></button>`}
    </div>
    ${abierto && html`<${HojaRecurso} id=${abierto} ctx=${ctx} cerrar=${() => setAbierto(null)} />`}
    ${enlace && html`<${HojaEnlace} ctx=${ctx} marca=${marca === 'todas' ? null : marca} cerrar=${() => setEnlace(false)} />`}`;
}

function HojaEnlace({ ctx, marca, cerrar }) {
  const { yo, toast } = ctx;
  const [url, setUrl] = useState('');
  const [nombre, setNombre] = useState('');
  const guardar = () => {
    if (!/^https?:\/\//.test(url.trim())) return toast('Pega un enlace que empiece con https://');
    agregarRecurso({ marca, nombre: nombre.trim() || url.trim().replace(/^https?:\/\//, '').slice(0, 60), tipo: 'enlace', herramienta: '', nota: '', enlace: url.trim(), miniatura: null }, yo);
    toast('Enlace agregado'); cerrar();
  };
  return html`<div class="st-velo" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <div class="st-hoja chica" role="dialog" aria-label="Agregar enlace">
      <h2 class="pt-h">Agregar enlace<button class="icon-btn st-cerrar" aria-label="Cerrar" onClick=${cerrar}>${I('x')}</button></h2>
      <label class="ob-campo"><span>Enlace (Drive, Canva, HeyGen…)</span><input class="control" type="url" value=${url} onInput=${(e) => setUrl(e.target.value)} /></label>
      <label class="ob-campo"><span>Nombre</span><input class="control" value=${nombre} onInput=${(e) => setNombre(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && guardar()} /></label>
      <div class="st-acc"><button class="btn fantasma" onClick=${cerrar}>Cancelar</button><button class="btn prim" onClick=${guardar}>Agregar</button></div>
    </div></div>`;
}

export function HojaRecurso({ id, ctx, cerrar }) {
  const { db, yo, toast } = ctx;
  const r = recursosDe(db).find((x) => x.id === id);
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let vivo = true; let creada = null;
    if (r?.archivo && /^(image|video)\/|pdf/.test(r.archivo.mime || '')) archivos.ver(r.archivo.ruta).then((u) => { if (vivo) { setUrl(u); if (u?.startsWith('blob:')) creada = u; } }).catch(() => {});
    return () => { vivo = false; if (creada) URL.revokeObjectURL(creada); };
  }, [id]);
  useEffect(() => { const k = (e) => e.key === 'Escape' && cerrar(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  if (!r) return null;
  const marcas = marcasDe(db);
  const m = marcas.find((x) => x.id === r.marca);
  const cambiar = (c) => cambiarRecurso(r.id, c);
  const borrar = async () => {
    if (!confirm(`¿Borrar «${r.nombre}»?`)) return;
    if (r.archivo) { try { await archivos.borrar(r.archivo.ruta); } catch (_) { /* si el archivo ya no está, igual se quita de la lista */ } }
    quitarRecurso(r.id); cerrar(); toast('Recurso borrado');
  };
  const quien = db.personas.find((p) => p.id === r.por);
  const mime = r.archivo?.mime || '';
  return html`<div class="st-velo" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <div class="st-hoja" role="dialog" aria-label=${r.nombre}>
      <div class="st-vista">
        ${r.tipo === 'enlace' ? html`<a class="st-vista-enlace" href=${r.enlace} target="_blank" rel="noopener">${I('externo')}<span>${r.enlace}</span></a>`
          : url && mime.startsWith('image/') ? html`<img src=${url} alt=${r.nombre} />`
          : url && mime.startsWith('video/') ? html`<video src=${url} controls playsinline></video>`
          : url && mime.includes('pdf') ? html`<iframe src=${url} title=${r.nombre}></iframe>`
          : r.miniatura ? html`<img src=${r.miniatura} alt=${r.nombre} />` : html`<span class="st-vista-ico">${I(icoTipo(r.tipo))}</span>`}
      </div>
      <div class="st-datos">
        <h2 class="pt-h">${r.nombre}<button class="icon-btn st-cerrar" aria-label="Cerrar" onClick=${cerrar}>${I('x')}</button></h2>
        ${m?.medico && html`<p class="st-aviso-med">${I('salud')}Requiere visto bueno del médico antes de publicarse</p>`}
        <label class="ob-campo"><span>Nombre</span><input class="control" value=${r.nombre} onChange=${(e) => e.target.value.trim() && cambiar({ nombre: e.target.value.trim() })} /></label>
        <label class="ob-campo"><span>Marca</span><select class="control" value=${r.marca || ''} onChange=${(e) => cambiar({ marca: e.target.value || null })}>
          <option value="">Sin marca</option>${marcas.map((x) => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}</select></label>
        <div class="st-campos">
          <label class="ob-campo"><span>Tipo</span><select class="control" value=${r.tipo} onChange=${(e) => cambiar({ tipo: e.target.value })}>${TIPOS.map((t) => html`<option key=${t.id} value=${t.id}>${t.t}</option>`)}</select></label>
          <label class="ob-campo"><span>Hecho con</span><select class="control" value=${r.herramienta || ''} onChange=${(e) => cambiar({ herramienta: e.target.value })}>
            <option value="">—</option>${HERRAMIENTAS.map((h) => html`<option key=${h} value=${h}>${h}</option>`)}</select></label>
        </div>
        <label class="ob-campo"><span>Nota o prompt</span><textarea class="control" rows="3" value=${r.nota || ''} onChange=${(e) => cambiar({ nota: e.target.value })}></textarea></label>
        <p class="st-meta">${quien ? quien.corto + ' · ' : ''}${new Date(r.creado).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}${r.archivo ? ' · ' + tamTxt(r.archivo.tam) : ''}</p>
        <div class="st-acc">
          <button class="btn peligro" onClick=${borrar}>${I('papelera')}Borrar</button>
          ${r.archivo ? html`<button class="btn prim" onClick=${() => archivos.descargar(r.archivo.ruta, r.archivo.nombre).catch(() => toast('No se pudo descargar'))}>${I('descargar')}Descargar</button>`
            : html`<a class="btn prim" href=${r.enlace} target="_blank" rel="noopener">${I('externo')}Abrir</a>`}
        </div>
      </div>
    </div></div>`;
}
