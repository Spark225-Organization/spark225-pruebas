// Spark Studio · chat de Inicio (16 dic). Escribes lo que quieres y te lleva a hacerlo.
// Lo claro se resuelve al instante aquí (crear una pieza, nuevo cliente, por aprobar…); lo abierto va a Claude por el puente
// (encargo «chat»), que responde y propone acciones con botones. Nada se publica desde aquí.
// La conversación se queda en este navegador; las respuestas de Claude viven en su encargo.
import { html, useState, useEffect, useRef } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111700';
import { guardarStudio, guardarMarca } from './store.js?v=202612111700';
import { marcasDe, Logo } from './studio.js?v=202612111700';
import { FORMATOS, puenteActivo } from './studio-redes.js?v=202612111700';

export const LIBRE = 'mklibre';
const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const fmtT = (id) => FORMATOS.find((f) => f.id === id)?.t || id;
// Palabras → formato (el orden importa: lo más específico primero).
const PALABRAS = [
  [/anuncio(s)? (de|en|para) google|google ads|campana de busqueda/, 'google'], [/landing|pagina de aterrizaje/, 'landing'],
  [/articulo|blog|nota de blog/, 'blog'], [/anuncio|campana de meta|\bad\b|\bads\b/, 'meta'], [/carrusel/, 'carrusel'],
  [/infografia/, 'infografia'], [/\breel|tiktok|short|video corto/, 'reel'], [/video/, 'video169'], [/\bstory|historia de instagram|historias/, 'story'],
  [/solo texto|post de texto|texto para linkedin/, 'texto'], [/\bpost|publicacion|imagen|arte\b|pieza/, 'post45'],
];
const CREAR = /\b(crea|crear|creame|haz|hacer|hazme|quiero|necesito|escribe|escribir|disena|disenar|genera|generar|arma|armar|prepara|preparar|redacta)\b/;
const LIBRE_RE = /sin cliente|sin marca|libre|generico|para mi\b|personal/;

function marcaEn(t, marcas) {
  const n = norm(t);
  return marcas.find((m) => n.includes(norm(m.nombre))) || marcas.find((m) => norm(m.nombre).split(/\s+/).some((w) => w.length > 3 && new RegExp('\\b' + w + '\\b').test(n)));
}
function temaEn(texto) {
  const t = texto.replace(/\s+para\s+(el cliente\s+)?[\wÁÉÍÓÚáéíóúñÑ.\- ]+$/i, '');
  const m = t.match(/(?:sobre|acerca de|del tema|tema:?|que hable de)\s+(.+)$/i) || t.match(/(?:art[ií]culo|blog|post|carrusel|reel|video|infograf[ií]a|story|anuncio|landing|publicaci[oó]n)\s+(?:de|del|para hablar de)\s+(.+)$/i);
  return m ? m[1].replace(/[.?!]+$/, '').trim() : '';
}
// Lee lo que escribiste y decide si se resuelve aquí. Regresa la respuesta o null (entonces va a Claude).
export function entender(texto, db) {
  const n = norm(texto);
  const marcas = marcasDe(db).filter((m) => m.id !== LIBRE);
  const m = marcaEn(texto, marcas);
  const libre = LIBRE_RE.test(n);
  // Nuevo cliente
  if (/nuevo cliente|da(r)? de alta|alta (de|a|del)|crea(r)? (un |el )?cliente|agrega(r)? (un |el )?cliente|registra(r)? (un |el |a )?cliente/.test(n)) {
    const url = texto.match(/(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?/i)?.[0] || '';
    let nombre = texto.replace(url, '').replace(/^.*?(cliente|alta( de| a| del)?)\s*/i, '').replace(/\b(llamad[oa]|que se llama|con (el )?sitio|sitio|web|con)\b.*$/i, '').replace(/^(un|una|el|la|a|al)?\s*(nuev[oa]\s+)?(cliente\s+)?(nuev[oa]\s+)?/i, '').replace(/[:,.«»"]/g, '').trim();
    return { texto: nombre ? `Doy de alta a «${nombre}». Revisa el nombre y, si tiene sitio, Claude llena su ficha (tono, públicos, pilares) para que la revises.` : '¿Cómo se llama el cliente? Escríbelo aquí abajo y, si tiene sitio, pega el enlace.', acciones: [{ t: 'cliente', nombre, sitio: url }] };
  }
  if (/por aprobar|pendientes de aprobar|que (me )?falta aprobar|revisar piezas/.test(n)) return { texto: 'Esto es lo que espera tu aprobación.', acciones: [{ t: 'ir', ruta: '#/studio/aprobar', texto: 'Ver por aprobar' }] };
  if (/biblioteca|mis archivos|recursos/.test(n) && !CREAR.test(n)) return { texto: 'Aquí están los archivos.', acciones: [{ t: 'ir', ruta: '#/studio/biblioteca', texto: 'Abrir la Biblioteca' }] };
  if (/\bideas?\b/.test(n) && (m || libre) && !/\b(como|por que|que opinas)\b/.test(n)) {
    return { texto: `Le pido a Claude 10 ideas para ${m ? m.nombre : 'contenido libre'}; te aviso cuando lleguen.`, acciones: [{ t: 'ideas', marca: m ? m.id : LIBRE }] };
  }
  if (/calendario|parrilla/.test(n) && m && !CREAR.test(n)) return { texto: `El calendario de ${m.nombre}.`, acciones: [{ t: 'ir', ruta: `#/studio/redes/${m.id}/calendario`, texto: 'Ver calendario' }] };
  const formato = PALABRAS.find(([re]) => re.test(n))?.[1];
  // Lo que pide texto o una opinión (ganchos, títulos, consejos, preguntas) lo contesta Claude, aunque mencione un formato.
  const pideTexto = texto.includes('?') || /\b(ganchos?|hooks?|titulos?|titulares|frases?|consejos?|ejemplos?|opciones|lluvia|dame|dime|explica|cual|como|por que|que opinas|sugiere|sugerencias?|revisa|mejora|corrige)\b/.test(n);
  if (formato && !pideTexto && (CREAR.test(n) || /^(un|una|unos|unas|otro|otra)\b/.test(n))) {
    const tema = temaEn(texto);
    const kw = formato === 'blog' || formato === 'google' ? tema.toLowerCase() : '';
    if (m || libre) return { texto: `Listo: ${fmtT(formato).toLowerCase()} para ${m ? m.nombre : 'contenido libre'}${tema ? ` sobre «${tema}»` : ''}. Abre el asistente: ya va lleno, solo revisa y genera.`, acciones: [{ t: 'crear', marca: m ? m.id : LIBRE, formato, tema, keyword: kw }] };
    return { texto: `¿Para qué cliente es ${/a$|ía$/.test(fmtT(formato)) ? 'la' : 'el'} ${fmtT(formato).toLowerCase()}${tema ? ` sobre «${tema}»` : ''}?`, acciones: [{ t: 'elegir', formato, tema, keyword: kw }] };
  }
  if (CREAR.test(n) && (m || libre) && /contenido|algo|publicar|redes/.test(n)) return { texto: `¿Qué hacemos con ${m ? m.nombre : 'contenido libre'}?`, acciones: [{ t: 'ir', ruta: `#/studio/crear/${m ? m.id : LIBRE}`, texto: 'Ver opciones' }] };
  return null;
}

// Cliente «Contenido libre»: para piezas que no son de un cliente. Se crea la primera vez que se usa.
export function asegurarLibre(db, yo) {
  if ((db.studio_marcas || []).some((m) => m.id === LIBRE)) return;
  guardarMarca({ id: LIBRE, nombre: 'Contenido libre', libre: true, tono: 'Claro, profesional y cercano.', perfiles: [{ red: 'LinkedIn', usuario: '' }, { red: 'Instagram', usuario: '' }],
    reglas: 'Sin marca de cliente: no uses logos ni datos de clientes.' }, yo);
}

const CLAVE = (yo) => 'studio-chat-' + yo;
const leerHilo = (yo) => { try { return JSON.parse(localStorage.getItem(CLAVE(yo)) || '[]'); } catch (_) { return []; } };
const SUGERENCIAS = ['Quiero un artículo de blog para…', 'Da de alta un cliente nuevo', 'Un carrusel sin cliente sobre…', 'Ideas para…', '¿Qué tengo por aprobar?'];

export function ChatStudio({ ctx }) {
  const { db, yo, toast } = ctx;
  const [hilo, setHilo] = useState(() => leerHilo(yo));
  const [txt, setTxt] = useState('');
  const fin = useRef(null);
  const entrada = useRef(null);
  const guardarHilo = (h) => { const x = h.slice(-30); setHilo(x); try { localStorage.setItem(CLAVE(yo), JSON.stringify(x)); } catch (_) { /* nada */ } };
  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [hilo.length, (db.studio_encargos || []).filter((e) => e.tipo === 'chat' && e.por === yo && e.estado === 'listo').length]);
  const marcas = marcasDe(db);
  const enviar = (texto) => {
    const t = (texto ?? txt).trim();
    if (!t) return;
    setTxt('');
    const local = entender(t, db);
    const yoMsg = { de: 'yo', texto: t, cuando: Date.now() };
    if (local) return guardarHilo([...hilo, yoMsg, { de: 'studio', ...local, cuando: Date.now() }]);
    // A Claude, con lo último de la conversación para que tenga contexto.
    const historial = hilo.slice(-6).map((h) => `${h.de === 'yo' ? 'Usuario' : 'Studio'}: ${h.texto || (h.encargo && (db.studio_encargos || []).find((e) => e.id === h.encargo)?.respuesta) || ''}`).join('\n');
    const e = guardarStudio('studio_encargos', { tipo: 'chat', pregunta: t, historial, estado: 'pendiente' }, yo);
    guardarHilo([...hilo, yoMsg, { de: 'studio', encargo: e.id, cuando: Date.now() }]);
  };
  const accion = (a, i) => {
    if (a.t === 'ir') { location.hash = a.ruta; return; }
    if (a.t === 'crear') {
      if (a.marca === LIBRE) asegurarLibre(db, yo);
      try { sessionStorage.setItem('studio-semilla', JSON.stringify({ formato: a.formato, tema: a.tema || '', keyword: a.keyword || '', brief: a.brief || '' })); } catch (_) { /* nada */ }
      location.hash = `#/studio/crear/${a.marca}/crear/chat`; return;
    }
    if (a.t === 'ideas') {
      if (a.marca === LIBRE) asegurarLibre(db, yo);
      guardarStudio('studio_encargos', { tipo: 'ideas', marca: a.marca, area: 'todo', cuantas: 10, estado: 'pendiente' }, yo);
      toast(puenteActivo(db) ? 'Pedido a Claude' : 'En fila: el puente está apagado');
      location.hash = `#/studio/crear/${a.marca}`;
    }
  };
  const nuevaConv = () => guardarHilo([]);
  const vacio = !hilo.length;
  return html`<section class=${'ch-caja' + (vacio ? ' vacio' : '')}>
    ${vacio ? html`<h2 class="ch-hola">¿Qué creamos hoy?</h2><p class="ch-sub">Pídelo como se lo dirías a alguien del equipo: «un artículo de colonoscopia para Endodx», «da de alta a…», «un post sin cliente sobre…»</p>`
      : html`<div class="ch-hilo">${hilo.map((h, i) => html`<${Mensaje} key=${i} h=${h} db=${db} yo=${yo} toast=${toast} marcas=${marcas} accion=${accion} reenviar=${enviar} />`)}<div ref=${fin}></div></div>`}
    <form class="ch-form" onSubmit=${(ev) => { ev.preventDefault(); enviar(); }}>
      <textarea ref=${entrada} class="ch-entrada" rows="1" placeholder="Escribe qué quieres hacer…" value=${txt} onInput=${(ev) => { setTxt(ev.target.value); ev.target.style.height = 'auto'; ev.target.style.height = Math.min(ev.target.scrollHeight, 160) + 'px'; }}
        onKeyDown=${(ev) => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); enviar(); } }}></textarea>
      <button class="ch-enviar" type="submit" aria-label="Enviar" disabled=${!txt.trim()}>${I('enviar')}</button>
    </form>
    <div class="ch-pie">${vacio ? SUGERENCIAS.map((s) => html`<button key=${s} class="cr-sug" onClick=${() => { setTxt(s.replace(/…$/, ' ')); entrada.current?.focus(); }}>${s}</button>`)
      : html`<span class="st-meta">${puenteActivo(db) ? 'Claude conectado' : 'Puente apagado: las preguntas abiertas quedan en fila'}</span><button class="btn sr-sec" onClick=${nuevaConv}>${I('mas')}Nueva conversación</button>`}</div>
  </section>`;
}

function Mensaje({ h, db, yo, toast, marcas, accion }) {
  if (h.de === 'yo') return html`<div class="ch-msg yo"><p>${h.texto}</p></div>`;
  const e = h.encargo && (db.studio_encargos || []).find((x) => x.id === h.encargo);
  if (h.encargo && (!e || e.estado === 'pendiente' || e.estado === 'trabajando')) {
    return html`<div class="ch-msg studio"><span class="ch-escribe"><i></i><i></i><i></i></span><small class="st-meta">${!e ? '' : e.estado === 'trabajando' ? 'Claude está pensando…' : puenteActivo(db) ? 'Claude lo toma en segundos…' : 'En fila: el puente está apagado'}</small></div>`;
  }
  if (e?.estado === 'error') return html`<div class="ch-msg studio"><p class="sr-encargo error">Claude no pudo responder: ${e.error}</p></div>`;
  const texto = e ? e.respuesta : h.texto;
  const acciones = e ? (e.acciones || []) : (h.acciones || []);
  return html`<div class="ch-msg studio">
    ${(texto || '').split(/\n{2,}/).map((p, i) => html`<p key=${i}>${p}</p>`)}
    ${acciones.length > 0 && html`<div class="ch-acc">${acciones.map((a, i) => html`<${Accion} key=${i} a=${a} db=${db} yo=${yo} toast=${toast} marcas=${marcas} accion=${accion} />`)}</div>`}
  </div>`;
}

function Accion({ a, db, yo, toast, marcas, accion }) {
  const [hecho, setHecho] = useState(false);
  if (a.t === 'elegir') {
    return html`<div class="ch-marcas">${marcas.filter((m) => m.id !== LIBRE).map((m) => html`<button key=${m.id} class="cr-sug" onClick=${() => accion({ ...a, t: 'crear', marca: m.id })}><${Logo} m=${m} />${m.nombre}</button>`)}
      <button class="cr-sug" onClick=${() => accion({ ...a, t: 'crear', marca: LIBRE })}>${I('nota')}Sin cliente</button></div>`;
  }
  if (a.t === 'cliente') return html`<${NuevoCliente} a=${a} db=${db} yo=${yo} toast=${toast} />`;
  const etq = a.texto || (a.t === 'crear' ? `Crear ${fmtT(a.formato).toLowerCase()}` : a.t === 'ideas' ? 'Pedir ideas' : 'Abrir');
  return html`<button class=${'btn' + (a.t === 'crear' ? ' prim' : '')} disabled=${hecho && a.t === 'ideas'} onClick=${() => { setHecho(true); accion(a); }}>${a.t === 'crear' ? I('mas') : a.t === 'ideas' ? I('foco') : I('adelante')}${etq}</button>`;
}

function NuevoCliente({ a, db, yo, toast }) {
  const [nombre, setNombre] = useState(a.nombre || '');
  const [sitio, setSitio] = useState(a.sitio || '');
  const [llenar, setLlenar] = useState(true);
  const [creada, setCreada] = useState(null);
  const ya = nombre.trim() && marcasDe(db).find((m) => norm(m.nombre) === norm(nombre.trim()));
  const crear = () => {
    if (!nombre.trim()) return toast('Escribe el nombre');
    if (ya) { location.hash = '#/studio/marca/' + ya.id; return; }
    const cli = db.clientes.find((c) => norm(c.nombre) === norm(nombre.trim()));
    const m = guardarMarca({ nombre: nombre.trim(), cliente: cli?.id || null, investigacion: sitio.trim() ? { dominio: sitio.trim() } : undefined, perfiles: [], colores: [], logos: [] }, yo);
    if (llenar && sitio.trim()) guardarStudio('studio_encargos', { tipo: 'ficha', marca: m.id, sitio: sitio.trim(), indicaciones: '', estado: 'pendiente' }, yo);
    setCreada(m.id);
    toast(llenar && sitio.trim() ? 'Cliente creado: Claude está llenando su ficha' : 'Cliente creado');
  };
  if (creada) return html`<div class="ch-cliente"><p>${I('check')}«${nombre.trim()}» ya está en Studio.</p><a class="btn prim" href=${'#/studio/marca/' + creada + '/identidad'}>Abrir su ficha</a><a class="btn" href=${'#/studio/crear/' + creada}>Crear contenido</a></div>`;
  return html`<div class="ch-cliente">
    <input class="control" placeholder="Nombre del cliente" value=${nombre} onInput=${(e) => setNombre(e.target.value)} />
    <input class="control" placeholder="Sitio web (opcional): dominio.com" value=${sitio} onInput=${(e) => setSitio(e.target.value)} />
    ${sitio.trim() && html`<label class="ch-check"><input type="checkbox" checked=${llenar} onChange=${(e) => setLlenar(e.target.checked)} />Que Claude llene su ficha con el sitio (la revisas antes de aplicarla)</label>`}
    ${ya && html`<p class="st-meta">Ya existe «${ya.nombre}» en Studio.</p>`}
    <button class="btn prim" onClick=${crear}>${ya ? 'Abrir el que ya existe' : 'Crear cliente'}</button>
  </div>`;
}
