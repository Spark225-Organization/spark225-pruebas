// Spark Studio · Inicio simple (22 dic 2026, 2.º rediseño). Primero el cliente y luego 3 acciones:
// Generar automático (1 semana, 15 días o 1 mes) · Crear una pieza · Revisar. Abajo, lo que viene.
// El calendario es solo para ver cómo se ve el mes (no se organiza ahí).
// Sin datos reales aquí: todo sale de la base (studio_marcas, studio_piezas, studio_encargos, studio_recursos).
import { html, useState, useRef } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';
import { guardarStudio, guardarMarca, prefsDe, guardarPrefs, nuevoIdStudio, nube } from './store.js?v=202612301600';
import { subirArchivoStudio } from './nube.js?v=202612301600';
import { Cabecera, Logo, marcasDe, miniaturaDe } from './studio.js?v=202612301600';
import { Espacios, versionVigente, miMetricool, ahoraLocal } from './studio-menu.js?v=202612301600';
import { FORMATOS, puenteActivo, porAprobarDe, puedeAprobar, subirAMetricool } from './studio-redes.js?v=202612301600';
import { fechaCorta } from './studio-crear2.js?v=202612301600';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mas = (f, n) => { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const hoyIso = () => iso(new Date());
const fmtT = (id) => (FORMATOS.find((f) => f.id === id) || {}).t || id;
const ultima = versionVigente;
const portada = (db, p) => { const v = ultima(p); return v && (db.studio_recursos || []).find((r) => r.id === v.recursos?.[0]); };
const ICO = (f) => (FORMATOS.find((x) => x.id === f)?.video ? 'video' : ['blog', 'landing', 'meta', 'google'].includes(f) ? 'documento' : f === 'texto' ? 'nota' : 'diseno');
const REDES = ['LinkedIn', 'Instagram', 'Facebook', 'TikTok', 'YouTube', 'Blog'];

// Cliente activo: el de la ruta, si no el último que usaste, si no el primero.
export function clienteActivo(db, yo, id) {
  const marcas = marcasDe(db).filter((m) => !m.archivada);
  return marcas.find((m) => m.id === id) || marcas.find((m) => m.id === prefsDe(yo).studioMarca) || marcas[0] || null;
}

// ---------- Barra del cliente: siempre arriba, para que nunca haya duda de para quién es ----------
export function BarraCliente({ ctx, m, ruta = 'inicio' }) {
  const { db, yo } = ctx;
  const [nuevo, setNuevo] = useState(false);
  const marcas = marcasDe(db).filter((x) => !x.archivada);
  const cambiar = (id) => {
    if (id === '__nuevo') return setNuevo(true);
    guardarPrefs(yo, { studioMarca: id });
    location.hash = ruta === 'crear' ? '#/studio/crear/' + id : ruta === 'calendario' ? '#/studio/calendario/' + id : '#/studio/inicio/' + id;
  };
  return html`<div class="cb">
    ${m ? html`<${Logo} m=${m} grande />` : html`<span class="st-logo grande">?</span>`}
    <label class="cb-sel"><small>Trabajando para</small>
      <span class="cb-nombre"><b>${m ? m.nombre : 'Elige un cliente'}</b><i class="cb-flecha" aria-hidden="true">▾</i></span>
      <select aria-label="Cambiar de cliente" value=${m?.id || ''} onChange=${(e) => cambiar(e.target.value)}>
        ${!m && html`<option value="">Elige un cliente</option>`}
        ${marcas.map((x) => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}
        <option value="__nuevo">+ Nuevo cliente…</option>
      </select></label>
    <div class="cb-acc">
      <a class="btn" href="#/studio">${I('inicio')}Todos los clientes</a>
      ${m && ruta !== 'inicio' && html`<a class="btn" href=${'#/studio/inicio/' + m.id}>${I('clientes')}Inicio del cliente</a>`}
      ${m && html`<a class="btn" href=${'#/studio/marca/' + m.id}>${I('persona')}Ficha</a>`}
      ${m && ruta !== 'calendario' && html`<a class="btn" href=${'#/studio/calendario/' + m.id}>${I('calendario')}Ver calendario</a>`}
      <button class="btn" onClick=${() => setNuevo(true)}>${I('mas')}Nuevo cliente</button>
    </div>
    ${nuevo && html`<${NuevoCliente} ctx=${ctx} cerrar=${() => setNuevo(false)} />`}
  </div>`;
}

// ---------- Nuevo cliente: 4 preguntas; lo demás lo llena Claude después en la ficha ----------
async function logoChico(f) {
  if (f.type === 'image/svg+xml' && f.size < 200 * 1024) return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); });
  const u = URL.createObjectURL(f);
  const src = await new Promise((ok) => {
    const img = new Image();
    img.onload = () => { const k = Math.min(1, 640 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/webp', 0.85)); };
    img.onerror = () => ok(null); img.src = u;
  });
  URL.revokeObjectURL(u); return src;
}
export const TIPOS_CLIENTE = [['medico', 'Médico', 'persona'], ['clinica', 'Clínica u hospital', 'salud'], ['farma', 'Farmacéutica', 'documento'], ['otro', 'Otro', 'clientes']];
export function NuevoCliente({ ctx, cerrar }) {
  const { db, yo, toast } = ctx;
  const [d, setD] = useState({ tipo: 'medico', nombre: '', especialidad: '', ciudad: '', redes: ['Instagram', 'Facebook'], citas: '', sitio: '', logo: null, fotos: [], autorizo: false, cofepris: '' });
  const [creando, setCreando] = useState(false);
  const inLogo = useRef(null); const inFotos = useRef(null);
  const cd = (c) => setD((x) => ({ ...x, ...c }));
  const salud = d.tipo === 'medico' || d.tipo === 'clinica';
  const crear = async () => {
    if (!d.nombre.trim()) return toast(d.tipo === 'medico' ? 'Escribe el nombre del médico' : 'Escribe el nombre');
    if (d.fotos.length && !d.autorizo) return toast('Marca que tienes su autorización para usar sus fotos');
    setCreando(true);
    const id = nuevoIdStudio('mk');
    // Fotos del médico: se suben al Storage privado y quedan como su «persona» (para que salga en las fotos con IA).
    let personas = [];
    if (d.fotos.length && nube.activa) {
      const pid = nuevoIdStudio('pe'); const fotos = [];
      for (const f of d.fotos) {
        try { const ruta = `${id}/personas/${pid}/${nuevoIdStudio('f')}.${(f.name.split('.').pop() || 'jpg').toLowerCase()}`; await subirArchivoStudio(ruta, f); fotos.push({ ruta, mime: f.type, miniatura: await miniaturaDe(f) }); }
        catch { toast(`No se pudo subir «${f.name}»`); }
      }
      if (fotos.length) personas = [{ id: pid, nombre: d.tipo === 'medico' ? d.nombre.trim() : 'Médico', rol: d.especialidad.trim(), medico: true, fotos, autorizacion: { si: true, fecha: new Date().toISOString(), por: yo } }];
    }
    const m = guardarMarca({ id, nombre: d.nombre.trim(), tipo: d.tipo, especialidad: d.especialidad.trim(), ciudad: d.ciudad.trim(), citas: d.citas.trim(), cofepris: d.cofepris.trim(),
      medico: salud, cliente: null, logos: d.logo ? [{ id: nuevoIdStudio('lg'), nombre: 'Logo', src: d.logo }] : [], colores: [], tipos: {},
      perfiles: d.redes.map((red) => ({ red, url: '' })), personas, investigacion: d.sitio.trim() ? { dominio: d.sitio.trim() } : {} }, yo);
    // Claude llena tono, público, pilares y reglas solo (se puede editar en la ficha).
    guardarStudio('studio_encargos', { tipo: 'ficha', marca: m.id, sitio: d.sitio.trim(), indicaciones: salud ? 'Cliente de salud: aplica las reglas COFEPRIS y piensa en pacientes de la zona.' : '', aplicar: true, estado: 'pendiente' }, yo);
    guardarPrefs(yo, { studioMarca: m.id });
    toast(puenteActivo(db) ? 'Cliente creado. Claude está llenando su perfil (1–2 min)' : 'Cliente creado. Claude llena su perfil cuando el puente esté prendido');
    setCreando(false); cerrar(); location.hash = '#/studio/inicio/' + m.id;
  };
  return html`<div class="st-velo" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <div class="pt-panel pq nc" role="dialog" aria-label="Nuevo cliente">
      <div class="pq-cab"><b>${I('mas')}Nuevo cliente</b><button class="gv-x oscuro" aria-label="Cerrar" onClick=${cerrar}>${I('x')}</button></div>
      <div class="nc-tipos">${TIPOS_CLIENTE.map(([id, t, ico]) => html`<button key=${id} type="button" class=${'au-op' + (d.tipo === id ? ' on' : '')} onClick=${() => cd({ tipo: id })}>${I(ico)}<b>${t}</b></button>`)}</div>
      <div class="nc-dos">
        <label class="nc-campo"><span>${d.tipo === 'medico' ? 'Nombre del médico' : 'Nombre'}</span><input class="control" autoFocus placeholder=${d.tipo === 'medico' ? 'Dra. / Dr. …' : 'Nombre de la clínica o marca'} value=${d.nombre} onInput=${(e) => cd({ nombre: e.target.value })} /></label>
        ${salud && html`<label class="nc-campo"><span>Especialidad</span><input class="control" placeholder="Ginecología, cirugía plástica, pediatría…" value=${d.especialidad} onInput=${(e) => cd({ especialidad: e.target.value })} /></label>`}
        ${salud && html`<label class="nc-campo"><span>Ciudad</span><input class="control" placeholder="La Paz, Cancún…" value=${d.ciudad} onInput=${(e) => cd({ ciudad: e.target.value })} /></label>`}
        ${salud && html`<label class="nc-campo"><span>WhatsApp o liga para agendar</span><input class="control" placeholder="wa.me/52… o liga de citas" value=${d.citas} onInput=${(e) => cd({ citas: e.target.value })} /></label>`}
        <label class="nc-campo"><span>Sitio o perfil <small>(opcional: de ahí Claude saca su información)</small></span><input class="control" placeholder="sitio.com o instagram.com/…" value=${d.sitio} onInput=${(e) => cd({ sitio: e.target.value })} /></label>
        ${salud && html`<label class="nc-campo"><span>Aviso COFEPRIS <small>(opcional)</small></span><input class="control" placeholder="Número de aviso de publicidad" value=${d.cofepris} onInput=${(e) => cd({ cofepris: e.target.value })} /></label>`}
      </div>
      <div class="nc-campo"><span>Redes</span><div class="cz-chips">${REDES.map((r) => html`<button key=${r} type="button" class=${'cz-chip' + (d.redes.includes(r) ? ' on' : '')} onClick=${() => cd({ redes: d.redes.includes(r) ? d.redes.filter((x) => x !== r) : [...d.redes, r] })}>${r}</button>`)}</div></div>
      <div class="nc-media">
        <div class="nc-campo"><span>Logo</span><div class="nc-logo">${d.logo ? html`<img src=${d.logo} alt="Logo" />` : null}
          <button type="button" class="btn" onClick=${() => inLogo.current?.click()}>${I('subir')}${d.logo ? 'Cambiar' : 'Subir logo'}</button></div>
          <input ref=${inLogo} type="file" accept="image/*" hidden onChange=${async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) cd({ logo: await logoChico(f) }); }} /></div>
        ${salud && html`<div class="nc-campo"><span>Fotos del médico <small>(4 a 10, para que salga en las imágenes)</small></span>
          <div class="nc-logo"><button type="button" class="btn" onClick=${() => inFotos.current?.click()}>${I('persona')}${d.fotos.length ? `${d.fotos.length} foto${d.fotos.length > 1 ? 's' : ''} · cambiar` : 'Subir fotos'}</button></div>
          <input ref=${inFotos} type="file" accept="image/*" multiple hidden onChange=${(e) => { cd({ fotos: [...e.target.files].filter((f) => f.type.startsWith('image/')).slice(0, 10) }); e.target.value = ''; }} />
          ${d.fotos.length > 0 && html`<label class="st-check"><input type="checkbox" checked=${d.autorizo} onChange=${(e) => cd({ autorizo: e.target.checked })} /><span>Tengo su autorización por escrito para usar su imagen</span></label>`}</div>`}
      </div>
      <p class="au-resumen">${I('chat')}<span>${salud ? 'Claude llena su perfil (tono, público, temas y reglas COFEPRIS) y todo lo que haga lleva «Agenda tu cita», datos con fuente y el visto bueno del médico antes de subir.' : 'Claude llena su perfil (tono, público y temas) con lo que encuentre.'}</span></p>
      <div class="pq-pie"><button class="btn" onClick=${cerrar}>Cancelar</button><button class="btn prim" disabled=${creando} onClick=${crear}>${creando ? 'Subiendo fotos…' : 'Crear cliente'}</button></div>
    </div></div>`;
}

// ---------- Generar automático: periodo + cuánto contenido; Claude planea, diseña y escribe ----------
const PERIODOS = [['semana', '1 semana', 7], ['quince', '15 días', 15], ['mes', '1 mes', 30]];
const RITMOS = {
  ligero: { t: 'Ligero', d: '3 piezas por semana', sem: { post45: 2, carrusel: 1 } },
  normal: { t: 'Normal', d: '5 piezas por semana', sem: { post45: 2, carrusel: 1, story: 1, reel: 1 } },
  intenso: { t: 'Intenso', d: '8 piezas por semana', sem: { post45: 3, carrusel: 2, story: 2, reel: 1 } },
  claude: { t: 'Que decida Claude', d: 'Según su plan y sus fechas', sem: null },
};
const TIPOS_AUTO = [['post45', 'Visuales'], ['carrusel', 'Carruseles'], ['story', 'Stories'], ['reel', 'Reels'], ['blog', 'Blogs'], ['texto', 'Solo texto']];
const NOMBRE_T = { post45: ['visual', 'visuales'], carrusel: ['carrusel', 'carruseles'], story: ['story', 'stories'], reel: ['reel', 'reels'], blog: ['blog', 'blogs'], texto: ['texto', 'textos'] };
const semanas = (dias) => Math.max(1, Math.round(dias / 7));
const mezclaDe = (ritmo, dias) => { const s = RITMOS[ritmo].sem; return s ? Object.fromEntries(TIPOS_AUTO.map(([id]) => [id, (s[id] || 0) * semanas(dias)])) : {}; };

export function Automatico({ ctx, m: m0, cerrar }) {
  const { db, yo, toast } = ctx;
  const marcas = marcasDe(db).filter((x) => !x.archivada);
  const [mid, setMid] = useState(m0?.id || null);
  const m = marcas.find((x) => x.id === mid);
  const propias = m ? [...new Set((m.perfiles || []).map((p) => p.red).filter((r) => r && !['Sitio web', 'WhatsApp'].includes(r)))] : [];
  const [d, setD] = useState({ periodo: 'semana', ritmo: 'claude', mezcla: {}, ajustar: false, redes: null, temas: '', disenar: true, mas: false });
  const cd = (c) => setD((x) => ({ ...x, ...c }));
  const redes = d.redes || (propias.length ? propias : ['LinkedIn', 'Instagram']);
  const dias = PERIODOS.find((p) => p[0] === d.periodo)[2];
  const desde = mas(hoyIso(), 1); const hasta = mas(desde, dias - 1);
  const decide = d.ritmo === 'claude' && !d.ajustar;
  const total = decide ? 5 * semanas(dias) : Object.values(d.mezcla).reduce((s, n) => s + n, 0);
  const partes = decide ? [] : TIPOS_AUTO.filter(([id]) => d.mezcla[id]).map(([id]) => `${d.mezcla[id]} ${NOMBRE_T[id][d.mezcla[id] === 1 ? 0 : 1]}`);
  const lista = decide ? 'Claude elige la mezcla' : partes.length > 1 ? partes.slice(0, -1).join(', ') + ' y ' + partes.slice(-1) : partes[0] || '';
  const pon = (c) => { const n = { ...d, ...c }; if (!n.ajustar) n.mezcla = mezclaDe(n.ritmo, PERIODOS.find((p) => p[0] === n.periodo)[2]); setD(n); };
  const ir = () => {
    if (!m) return toast('Elige el cliente');
    if (!total) return toast('Elige al menos una pieza');
    if (!redes.length) return toast('Elige al menos una red');
    guardarStudio('studio_encargos', { tipo: 'parrilla', marca: m.id, mes: desde.slice(0, 7), desde, hasta, mezcla: decide ? {} : d.mezcla, cuantas: total, redes, indicaciones: d.temas.trim(), evitar: '', disenar: d.disenar, auto: true, estado: 'pendiente' }, yo);
    toast(puenteActivo(db) ? `Claude ya está armando ${total} piezas: te avisa cuando estén para revisar` : 'En fila: arranca cuando la Mac del puente esté prendida');
    cerrar();
  };
  return html`<div class="st-velo" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <div class="pt-panel pq au" role="dialog" aria-label="Generar automático">
      <div class="pq-cab"><b>${I('repetir')}Generar automático</b><button class="gv-x oscuro" aria-label="Cerrar" onClick=${cerrar}>${I('x')}</button></div>
      <p class="au-etq">¿Para qué cliente?</p>
      <div class="cz-marcas">${marcas.map((x) => html`<button key=${x.id} type="button" class=${'cz-marca' + (x.id === mid ? ' on' : '')} onClick=${() => { setMid(x.id); cd({ redes: null }); }}><${Logo} m=${x} /><span>${x.nombre}</span></button>`)}</div>
      <p class="au-etq">¿Para cuánto tiempo?</p>
      <div class="au-ops">${PERIODOS.map(([id, t, n]) => html`<button key=${id} type="button" class=${'au-op' + (d.periodo === id ? ' on' : '')} onClick=${() => pon({ periodo: id })}><b>${t}</b><small>${fechaCorta(mas(hoyIso(), 1))} → ${fechaCorta(mas(hoyIso(), n))}</small></button>`)}</div>
      <button type="button" class="au-ajustar" onClick=${() => cd({ mas: !d.mas })}>${I(d.mas ? 'menos' : 'ajustes')}${d.mas ? 'Menos opciones' : 'Más opciones: cuánto, qué formatos, redes y temas'}</button>
      ${d.mas && html`<div class="au-mas">
      <p class="au-etq">¿Cuánto contenido?</p>
      <div class="au-ops cuatro">${Object.entries(RITMOS).map(([id, r]) => html`<button key=${id} type="button" class=${'au-op' + (d.ritmo === id && !d.ajustar ? ' on' : '')} onClick=${() => pon({ ritmo: id, ajustar: false })}><b>${r.t}</b><small>${r.d}</small></button>`)}</div>
      <button type="button" class="au-ajustar" onClick=${() => cd({ ajustar: !d.ajustar })}>${I(d.ajustar ? 'menos' : 'ajustes')}${d.ajustar ? 'Volver a ligero, normal o intenso' : 'Ajustar cuántas de cada tipo'}</button>
      ${d.ajustar && html`<div class="pq-mezs">${TIPOS_AUTO.map(([id, t]) => html`<div key=${id} class="pq-mez"><span>${t}</span>
        <button type="button" class="icon-btn" aria-label=${'Menos ' + t} onClick=${() => cd({ mezcla: { ...d.mezcla, [id]: Math.max(0, d.mezcla[id] - 1) } })}>−</button><b>${d.mezcla[id]}</b>
        <button type="button" class="icon-btn" aria-label=${'Más ' + t} onClick=${() => cd({ mezcla: { ...d.mezcla, [id]: Math.min(30, d.mezcla[id] + 1) } })}>+</button></div>`)}</div>`}
      <p class="au-etq">¿En qué redes?</p>
      <div class="cz-chips">${[...new Set([...propias, 'LinkedIn', 'Instagram', 'Facebook'])].map((r) => html`<button key=${r} type="button" class=${'cz-chip' + (redes.includes(r) ? ' on' : '')} onClick=${() => cd({ redes: redes.includes(r) ? redes.filter((x) => x !== r) : [...redes, r] })}>${r}</button>`)}</div>
      <p class="au-etq">¿Algo en particular? <small>(opcional)</small></p>
      <textarea class="control" rows="2" placeholder="Fechas, lanzamientos, temas que sí o que no…" value=${d.temas} onInput=${(e) => cd({ temas: e.target.value })}></textarea>
      <label class="st-check"><input type="checkbox" checked=${d.disenar} onChange=${(e) => cd({ disenar: e.target.checked })} /><span>Que también diseñe los visuales (2 opciones de cada uno)</span></label>
      </div>`}
      <p class="au-resumen">${I('chat')}<span>${m ? html`Para <b>${m.nombre}</b>, ` : 'Elige el cliente. '}Claude va a hacer <b>${decide ? 'unas ' : ''}${total} pieza${total === 1 ? '' : 's'}</b>${lista ? ` (${lista})` : ''} del <b>${fechaCorta(desde)}</b> al <b>${fechaCorta(hasta)}</b> en ${redes.join(' y ') || '—'}: temas, copy y fechas${d.disenar ? ', y los diseños en A y B' : ''}. Tú solo revisas y apruebas; nada se publica solo.</span></p>
      <div class="pq-pie"><button class="btn" onClick=${cerrar}>Cancelar</button><button class="btn prim" onClick=${ir}>${I('enviar')}Generar ${total} pieza${total === 1 ? '' : 's'}</button></div>
    </div></div>`;
}

// ---------- Crear en una pantalla: «¿de qué quieres hablar?» y Generar. Claude decide lo demás con el perfil del cliente ----------
const FORMATOS_RAPIDO = [['', 'Que decida Claude'], ['post45', 'Post'], ['carrusel', 'Carrusel'], ['story', 'Story'], ['reel', 'Reel'], ['banner_li', 'Portada'], ['perfil', 'Foto de perfil']];
export function CrearRapido({ marcaId, ctx }) {
  const { db, yo, toast } = ctx;
  const marcas = marcasDe(db).filter((x) => !x.archivada);
  const [mid, setMid] = useState(marcaId && marcaId !== '_' && marcas.some((x) => x.id === marcaId) ? marcaId : null);
  const m = marcas.find((x) => x.id === mid);
  const [d, setD] = useState({ tema: '', formato: '', cuantas: 1 });
  const cd = (c) => setD((x) => ({ ...x, ...c }));
  const salud = m && (m.tipo === 'medico' || m.tipo === 'clinica' || m.medico);
  const ideas = (m?.ideas?.lista || []).slice(0, 4).map((x) => x.tema).filter(Boolean);
  const pilares = (m?.plan?.pilares || []).map((x) => x.nombre).filter(Boolean).slice(0, 4);
  const elegir = (id) => { setMid(id); guardarPrefs(yo, { studioMarca: id }); };
  const generar = () => {
    if (!m) return toast('Elige el cliente');
    const desde = mas(hoyIso(), 1); const hasta = mas(desde, Math.max(6, d.cuantas * 2));
    const propias = [...new Set((m.perfiles || []).map((p) => p.red).filter((r) => r && !['Sitio web', 'WhatsApp', 'Blog'].includes(r)))];
    const redes = d.formato === 'banner_li' ? ['LinkedIn'] : propias.length ? propias : ['Instagram', 'Facebook'];
    const tema = d.tema.trim();
    guardarStudio('studio_encargos', { tipo: 'parrilla', marca: m.id, mes: desde.slice(0, 7), desde, hasta, mezcla: d.formato ? { [d.formato]: d.cuantas } : {}, cuantas: d.cuantas, redes,
      indicaciones: tema ? `TEMA OBLIGATORIO${d.cuantas > 1 ? ' (todas las piezas sobre esto, con ángulos distintos)' : ''}: ${tema}` : 'Elige tú el tema más útil y oportuno para su público ahora.',
      evitar: '', disenar: true, rapido: true, estado: 'pendiente' }, yo);
    toast(puenteActivo(db) ? `Claude ya está haciendo ${d.cuantas === 1 ? 'la pieza' : d.cuantas + ' piezas'}: te avisa cuando estén para revisar` : 'En fila: se hace cuando la Mac del puente esté prendida');
    location.hash = '#/studio/inicio/' + m.id;
  };
  return html`<div class="solo-celular st-espacios-cel"><${Espacios} studio /></div>
    <${BarraCliente} ctx=${ctx} m=${m} ruta="crear" />
    <section class="pt-panel cr1">
      ${!m && html`<p class="au-etq">¿Para qué cliente?</p><div class="cz-marcas">${marcas.map((x) => html`<button key=${x.id} type="button" class="cz-marca" onClick=${() => elegir(x.id)}><${Logo} m=${x} /><span>${x.nombre}</span></button>`)}</div>`}
      <h2 class="cr1-t">¿De qué quieres hablar?</h2>
      <textarea class="control cr1-tema" rows="3" autoFocus placeholder=${salud ? `Ej.: cuándo ir por primera vez con ${m.especialidad ? 'el especialista en ' + m.especialidad.toLowerCase() : 'el especialista'}. O déjalo vacío y Claude propone el tema.` : 'Escribe el tema, o déjalo vacío y Claude propone.'}
        value=${d.tema} onInput=${(e) => cd({ tema: e.target.value })}></textarea>
      ${(ideas.length > 0 || pilares.length > 0) && html`<div class="cz-sugs">${[...ideas, ...pilares].map((t) => html`<button key=${t} type="button" class=${'cz-chip' + (d.tema === t ? ' on' : '')} onClick=${() => cd({ tema: t })}>${I('foco')}${t}</button>`)}</div>`}
      <div class="cr1-fila">
        <div><p class="au-etq">Formato</p><div class="cz-chips">${FORMATOS_RAPIDO.map(([id, t]) => html`<button key=${id} type="button" class=${'cz-chip' + (d.formato === id ? ' on' : '')} onClick=${() => cd({ formato: id })}>${t}</button>`)}</div></div>
        <div><p class="au-etq">¿Cuántas?</p><div class="cz-chips">${[1, 3, 5].map((n) => html`<button key=${n} type="button" class=${'cz-chip' + (d.cuantas === n ? ' on' : '')} onClick=${() => cd({ cuantas: n })}>${n}</button>`)}</div></div>
      </div>
      <p class="au-resumen">${I('chat')}<span>${!m ? 'Elige el cliente.' : html`Claude ${d.tema.trim() ? 'escribe' : 'elige el tema y escribe'} ${d.cuantas === 1 ? 'la pieza' : d.cuantas + ' piezas'}${d.formato ? '' : ' en el formato que mejor funcione'}, la diseña en 2 opciones (A y B)${salud ? ', con datos verificados en PubMed, reglas COFEPRIS, «Agenda tu cita»' + ((m.personas || []).some((x) => x.fotos?.length) ? ' y la foto del médico' : '') : ''}, y la deja con fecha para que solo la revises.`}</span></p>
      <div class="cr1-pie"><a class="cr1-mas" href=${'#/studio/crear-avanzado/' + (m?.id || '_')}>Más opciones (foto, estilo, láminas, ejemplos…)</a>
        <button class="btn prim cr1-go" onClick=${generar}>${I('enviar')}Generar</button></div>
    </section>`;
}

// ---------- Inicio del cliente ----------
function Fila({ p, db, conMarca }) {
  const r = portada(db, p);
  const mk = conMarca && (db.studio_marcas || []).find((x) => x.id === p.marca);
  return html`<a class="iv-fila" href=${'#/studio/pieza/' + p.id}>
    <span class="iv-mini">${r?.miniatura ? html`<img src=${r.miniatura} alt="" loading="lazy" />` : I(ICO(p.formato))}</span>
    <span class="iv-txt"><b>${p.tema || 'Sin tema'}</b>${p.metricool && html`<em class="iv-mc">En Metricool</em>`}<small>${mk ? mk.nombre + ' · ' : ''}${fmtT(p.formato)} · ${p.red || '—'} · ${p.fecha ? fechaCorta(p.fecha) : 'sin fecha'}</small></span></a>`;
}
// ---------- Mandar lo aprobado a Metricool como BORRADOR (ahí se revisa y se programa; nada se publica solo) ----------
const RED_MC = ['LinkedIn', 'Instagram', 'Facebook', 'TikTok', 'YouTube', 'X', 'Threads'];
function paraMetricool(db, yo, piezas) {
  const ahoraIso = ahoraLocal();
  const enCurso = new Set((db.studio_encargos || []).filter((e) => e.tipo === 'metricool' && ['pendiente', 'trabajando'].includes(e.estado)).map((e) => e.pieza));
  const base = piezas.filter((p) => p.estado === 'aprobada' && !p.metricool && !enCurso.has(p.id) && RED_MC.includes(p.red) && !FORMATOS.find((f) => f.id === p.formato)?.perfil
    && !['blog', 'landing', 'meta', 'google'].includes(p.formato));
  const marca = (p) => (db.studio_marcas || []).find((m) => m.id === p.marca);
  const listas = base.filter((p) => p.fecha && `${p.fecha}T${p.hora || '10:00'}` > ahoraIso && puedeAprobar(marca(p), yo) && !(marca(p)?.medico && !p.medicoOk));
  return { listas, sinFecha: base.length - listas.length, enCurso: enCurso.size };
}
function BotonMetricool({ ctx, piezas }) {
  const { db, yo, toast } = ctx;
  const [mandando, setMandando] = useState(false);
  const mc = paraMetricool(db, yo, piezas);
  const mio = miMetricool(db, yo);
  const enMc = piezas.filter((p) => p.metricool).length;
  if (!mc.listas.length && !mc.sinFecha && !enMc && !mc.enCurso) return null;
  const mandar = async () => {
    if (!mio.ok) { toast(mio.t); location.hash = '#/studio/conexiones'; return; }
    if (!confirm(`¿Mandar ${mc.listas.length} pieza${mc.listas.length === 1 ? '' : 's'} aprobada${mc.listas.length === 1 ? '' : 's'} a tu Metricool como borrador? No se publica nada: ahí las revisas y las programas.`)) return;
    setMandando(true);
    const mal = [];
    for (const p of mc.listas) { const x = await subirAMetricool(p, db, yo).catch(() => 'falló la conexión'); if (x) mal.push(x); }
    setMandando(false);
    toast(mal.length ? `${mc.listas.length - mal.length} en camino · ${mal.length} no salieron: ${mal[0]}` : `Mandando ${mc.listas.length} a tu Metricool como borrador…`);
  };
  return html`<div class="mc-barra">${I('enviar')}<span>
      ${mc.listas.length ? html`<b>${mc.listas.length} aprobada${mc.listas.length === 1 ? '' : 's'}</b> lista${mc.listas.length === 1 ? '' : 's'} para Metricool. ` : ''}
      ${enMc ? `${enMc} ya en Metricool. ` : ''}${mc.enCurso ? `${mc.enCurso} mandándose. ` : ''}
      ${mc.sinFecha ? html`<small>${mc.sinFecha} aprobada${mc.sinFecha === 1 ? '' : 's'} sin fecha futura o sin visto bueno del médico: ábrelas para ponérselo.</small>` : ''}</span>
    ${mc.listas.length > 0 && html`<button class="btn prim" disabled=${mandando} onClick=${mandar}>${mandando ? 'Preparando…' : mio.ok ? 'Mandar a mi Metricool (borrador)' : 'Conectar mi Metricool'}</button>`}</div>`;
}

// ---------- Inicio general: todos los clientes de un vistazo ----------
function resumenDe(db, yo, ids) {
  const hoy = hoyIso();
  const piezas = (db.studio_piezas || []).filter((p) => ids.includes(p.marca));
  const encs = (db.studio_encargos || []).filter((e) => ids.includes(e.marca) && ['pendiente', 'trabajando'].includes(e.estado));
  const enPieza = new Set(encs.map((e) => e.pieza).filter(Boolean));
  return {
    piezas, encs,
    trabajando: piezas.filter((p) => p.estado === 'produccion' || enPieza.has(p.id)),
    revisar: piezas.filter((p) => ['revision', 'cambios'].includes(p.estado)),
    listas: piezas.filter((p) => ['aprobada', 'programada'].includes(p.estado) && (!p.fecha || p.fecha >= hoy)).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9')),
    ideas: piezas.filter((p) => p.estado === 'idea' && !enPieza.has(p.id)),
    planes: encs.filter((e) => e.tipo === 'parrilla'),
  };
}
export function InicioGeneral({ ctx }) {
  const { db, yo } = ctx;
  const [auto, setAuto] = useState(false);
  const [nuevo, setNuevo] = useState(false);
  const marcas = marcasDe(db).filter((m) => !m.archivada);
  const R = resumenDe(db, yo, marcas.map((m) => m.id));
  const col = (t, ico, lista, vacio, mas) => html`<section class="iv-col"><h3>${I(ico)}${t}<em>${lista.length}</em></h3>
    ${lista.length ? lista.slice(0, 6).map((p) => html`<${Fila} key=${p.id} p=${p} db=${db} conMarca />`) : html`<p class="iv-nada">${vacio}</p>`}
    ${lista.length > 6 && mas}</section>`;
  return html`<${Cabecera} titulo="Spark Studio" sub="Todos tus clientes de un vistazo">
      <button class="btn" onClick=${() => setNuevo(true)}>${I('mas')}Nuevo cliente</button><//>
    <div class="iv-acc">
      <button type="button" class="iv-big prim" onClick=${() => setAuto(true)}>${I('repetir')}<b>Generar automático</b><small>Eliges cliente y periodo; Claude hace el resto</small></button>
      <a class="iv-big" href="#/studio/crear/_">${I('mas')}<b>Crear una pieza</b><small>Post, carrusel, reel, blog, portada…</small></a>
      <a class="iv-big" href="#/studio/revisar">${I('check')}<b>Revisar${R.revisar.length ? html` <em class="st-cuenta">${R.revisar.length}</em>` : ''}</b><small>${R.revisar.length ? 'De todos los clientes' : 'Nada pendiente'}</small></a>
    </div>
    ${R.planes.map((plan) => { const mk = marcas.find((x) => x.id === plan.marca); return html`<p key=${plan.id} class="iv-aviso">${I('reloj')}<span><b>${mk?.nombre || ''}</b> · ${plan.estado === 'trabajando' ? 'Claude está armando' : puenteActivo(db) ? 'Por empezar:' : 'En fila (puente apagado):'} ${plan.cuantas || ''} pieza${plan.cuantas === 1 ? '' : 's'} del ${fechaCorta(plan.desde)} al ${fechaCorta(plan.hasta)}.</span></p>`; })}
    <${BotonMetricool} ctx=${ctx} piezas=${R.piezas} />
    <section class="pt-panel">
      <h2 class="pt-h">Tus clientes</h2>
      <div class="ig-clientes">
        ${marcas.map((m) => { const r = resumenDe(db, yo, [m.id]); const prox = r.listas[0]; return html`<a key=${m.id} class="ig-cli" href=${'#/studio/inicio/' + m.id} onClick=${() => guardarPrefs(yo, { studioMarca: m.id })}>
          <span class="ig-cli-cab"><${Logo} m=${m} /><b>${m.nombre}</b></span>
          <span class="ig-cli-num">${r.revisar.length > 0 && html`<em class="rev">${r.revisar.length} por revisar</em>`}${r.trabajando.length > 0 && html`<em>${r.trabajando.length} en proceso</em>`}${r.ideas.length > 0 && html`<em>${r.ideas.length} ideas</em>`}${!r.revisar.length && !r.trabajando.length && !r.ideas.length && html`<em>Sin pendientes</em>`}</span>
          <small>${prox ? `Lo siguiente: ${prox.fecha ? fechaCorta(prox.fecha) : 'sin fecha'} · ${prox.tema || ''}` : 'Nada programado'}</small></a>`; })}
        <button type="button" class="ig-cli ig-nuevo" onClick=${() => setNuevo(true)}>${I('mas')}<b>Nuevo cliente</b><small>4 preguntas</small></button>
      </div>
    </section>
    <section class="pt-panel iv-viene">
      <h2 class="pt-h">Lo que viene</h2>
      <div class="iv-cols">
        ${col('Claude trabajando', 'reloj', R.trabajando, 'Nada en proceso.')}
        ${col('Para revisar', 'ojo', R.revisar, 'Nada por revisar.', html`<a class="iv-mas" href="#/studio/revisar">Ver todas</a>`)}
        ${col('Listas', 'check', R.listas, 'Aún no hay piezas aprobadas.')}
      </div>
    </section>
    ${auto && html`<${Automatico} ctx=${ctx} m=${null} cerrar=${() => setAuto(false)} />`}
    ${nuevo && html`<${NuevoCliente} ctx=${ctx} cerrar=${() => setNuevo(false)} />`}`;
}

export function InicioCliente({ marcaId, ctx }) {
  const { db, yo } = ctx;
  const [auto, setAuto] = useState(false);
  const [nuevo, setNuevo] = useState(false);
  const m = clienteActivo(db, yo, marcaId);
  if (!m) return html`<${Cabecera} titulo="Spark Studio" />
    <section class="pt-panel iv-vacio">${I('clientes')}<h2>Empieza con tu primer cliente</h2><p>Con 4 datos basta; lo demás lo llena Claude.</p>
      <button class="btn prim" onClick=${() => setNuevo(true)}>${I('mas')}Nuevo cliente</button></section>
    ${nuevo && html`<${NuevoCliente} ctx=${ctx} cerrar=${() => setNuevo(false)} />`}`;
  const hoy = hoyIso();
  const piezas = (db.studio_piezas || []).filter((p) => p.marca === m.id);
  const encs = (db.studio_encargos || []).filter((e) => e.marca === m.id && ['pendiente', 'trabajando'].includes(e.estado));
  const enPieza = new Set(encs.map((e) => e.pieza).filter(Boolean));
  const trabajando = piezas.filter((p) => p.estado === 'produccion' || enPieza.has(p.id));
  const revisar = porAprobarDe(db, yo).filter((p) => p.marca === m.id);
  const revisarTodas = piezas.filter((p) => ['revision', 'cambios'].includes(p.estado));
  const listas = piezas.filter((p) => ['aprobada', 'programada'].includes(p.estado) && (!p.fecha || p.fecha >= hoy)).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9'));
  const ideas = piezas.filter((p) => p.estado === 'idea' && !enPieza.has(p.id)).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9'));
  const plan = encs.find((e) => e.tipo === 'parrilla');
  const col = (t, ico, lista, vacio, mas) => html`<section class="iv-col"><h3>${I(ico)}${t}<em>${lista.length}</em></h3>
    ${lista.length ? lista.slice(0, 6).map((p) => html`<${Fila} key=${p.id} p=${p} db=${db} />`) : html`<p class="iv-nada">${vacio}</p>`}
    ${lista.length > 6 && mas}</section>`;
  return html`<div class="solo-celular st-espacios-cel"><${Espacios} studio /></div>
    <${BarraCliente} ctx=${ctx} m=${m} />
    <div class="iv-acc">
      <button type="button" class="iv-big prim" onClick=${() => setAuto(true)}>${I('repetir')}<b>Generar automático</b><small>1 semana · 15 días · 1 mes</small></button>
      <a class="iv-big" href=${'#/studio/crear/' + m.id}>${I('mas')}<b>Crear una pieza</b><small>Dime el tema y Claude hace lo demás</small></a>
      <a class="iv-big" href=${'#/studio/revisar/' + m.id}>${I('check')}<b>Revisar${revisarTodas.length ? html` <em class="st-cuenta">${revisarTodas.length}</em>` : ''}</b><small>${revisar.length ? 'Elige A o B y aprueba' : 'Nada pendiente'}</small></a>
    </div>
    ${plan && html`<p class="iv-aviso">${I('reloj')}<span>${plan.estado === 'trabajando' ? 'Claude está armando' : puenteActivo(db) ? 'Por empezar:' : 'En fila (puente apagado):'} ${plan.cuantas || ''} pieza${plan.cuantas === 1 ? '' : 's'} del ${fechaCorta(plan.desde)} al ${fechaCorta(plan.hasta)}.</span></p>`}
    <${BotonMetricool} ctx=${ctx} piezas=${piezas} />
    <section class="pt-panel iv-viene">
      <h2 class="pt-h">Lo que viene</h2>
      <div class="iv-cols">
        ${col('Claude trabajando', 'reloj', trabajando, 'Nada en proceso.')}
        ${col('Para revisar', 'ojo', revisarTodas, 'Nada por revisar.', html`<a class="iv-mas" href=${'#/studio/revisar/' + m.id}>Ver todas</a>`)}
        ${col('Listas', 'check', listas, 'Aún no hay piezas aprobadas.', html`<a class="iv-mas" href=${'#/studio/calendario/' + m.id}>Ver en el calendario</a>`)}
      </div>
      ${ideas.length > 0 && html`<p class="iv-ideas">${I('foco')}<span>${ideas.length} idea${ideas.length > 1 ? 's' : ''} sin diseñar.</span><a href=${'#/studio/pieza/' + ideas[0].id}>Ver la primera</a></p>`}
    </section>
    ${auto && html`<${Automatico} ctx=${ctx} m=${m} cerrar=${() => setAuto(false)} />`}`;
}

// ---------- Calendario: solo para ver cómo se ve el mes ----------
export function CalendarioVista({ marcaId, ctx }) {
  const { db, yo } = ctx;
  const m = clienteActivo(db, yo, marcaId);
  const [mes, setMes] = useState(hoyIso().slice(0, 7));
  if (!m) return html`<${Cabecera} titulo="Calendario" /><section class="pt-panel"><p class="pt-vacio">Primero da de alta un cliente.</p></section>`;
  const [a, mm] = mes.split('-').map(Number);
  const primero = new Date(a, mm - 1, 1, 12);
  const ini = new Date(primero); ini.setDate(1 - ((primero.getDay() + 6) % 7));
  const dias = Array.from({ length: 42 }, (_, i) => { const d = new Date(ini); d.setDate(ini.getDate() + i); return iso(d); });
  const semanas = dias[35].slice(0, 7) === mes ? 6 : 5;
  const piezas = (db.studio_piezas || []).filter((p) => p.marca === m.id && p.fecha);
  const sinFecha = (db.studio_piezas || []).filter((p) => p.marca === m.id && !p.fecha && p.estado !== 'idea').length;
  const enMes = piezas.filter((p) => p.fecha.startsWith(mes));
  const mover = (n) => { const d = new Date(a, mm - 1 + n, 1, 12); setMes(iso(d).slice(0, 7)); };
  const hoy = hoyIso();
  return html`<div class="solo-celular st-espacios-cel"><${Espacios} studio /></div>
    <${BarraCliente} ctx=${ctx} m=${m} ruta="calendario" />
    <div class="cv-barra">
      <button class="icon-btn" aria-label="Mes anterior" onClick=${() => mover(-1)}>${I('flecha')}</button>
      <h2>${MESES[mm - 1]} ${a}</h2>
      <button class="icon-btn cv-sig" aria-label="Mes siguiente" onClick=${() => mover(1)}>${I('flecha')}</button>
      <span class="cv-info">${enMes.length} pieza${enMes.length === 1 ? '' : 's'} este mes${sinFecha ? ` · ${sinFecha} sin fecha` : ''} · Solo para ver: toca una pieza para abrirla</span>
    </div>
    <div class="cv">
      ${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((x) => html`<span key=${x} class="cv-n">${x}</span>`)}
      ${dias.slice(0, semanas * 7).map((f) => { const ps = piezas.filter((p) => p.fecha === f); return html`<div key=${f} class=${'cv-d' + (f.slice(0, 7) !== mes ? ' fuera' : '') + (f === hoy ? ' hoy' : '')}>
        <span class="cv-num">${Number(f.slice(8))}</span>
        <div class="cv-ps">${ps.slice(0, 4).map((p) => { const r = portada(db, p); return html`<a key=${p.id} href=${'#/studio/pieza/' + p.id} class="cv-p" data-e=${p.estado} title=${`${p.tema || ''} · ${fmtT(p.formato)} · ${p.red || ''}`}>
          ${r?.miniatura ? html`<img src=${r.miniatura} alt="" loading="lazy" />` : I(ICO(p.formato))}</a>`; })}
          ${ps.length > 4 && html`<span class="cv-mas">+${ps.length - 4}</span>`}</div></div>`; })}
    </div>
    <p class="cv-ley"><i data-e="idea"></i>Idea <i data-e="produccion"></i>En proceso <i data-e="revision"></i>Por revisar <i data-e="aprobada"></i>Lista</p>`;
}
