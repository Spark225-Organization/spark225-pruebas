// Spark Studio · Inicio simple (22 dic 2026, 2.º rediseño). Primero el cliente y luego 3 acciones:
// Generar automático (1 semana, 15 días o 1 mes) · Crear una pieza · Revisar. Abajo, lo que viene.
// El calendario es solo para ver cómo se ve el mes (no se organiza ahí).
// Sin datos reales aquí: todo sale de la base (studio_marcas, studio_piezas, studio_encargos, studio_recursos).
import { html, useState, useRef } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111700';
import { guardarStudio, guardarMarca, prefsDe, guardarPrefs, nuevoIdStudio } from './store.js?v=202612111700';
import { Cabecera, Logo, marcasDe } from './studio.js?v=202612111700';
import { Espacios } from './studio-menu.js?v=202612111700';
import { FORMATOS, puenteActivo, porAprobarDe } from './studio-redes.js?v=202612111700';
import { fechaCorta } from './studio-crear2.js?v=202612111700';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mas = (f, n) => { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const hoyIso = () => iso(new Date());
const fmtT = (id) => (FORMATOS.find((f) => f.id === id) || {}).t || id;
const ultima = (p) => (p.versiones || []).find((x) => x.id === p.elegida) || (p.versiones || [])[(p.versiones || []).length - 1];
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
      ${m && ruta !== 'inicio' && html`<a class="btn" href=${'#/studio/inicio/' + m.id}>${I('inicio')}Inicio</a>`}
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
export function NuevoCliente({ ctx, cerrar }) {
  const { yo, toast } = ctx;
  const [d, setD] = useState({ nombre: '', redes: ['LinkedIn', 'Instagram'], tono: '', publico: '', logo: null, medico: false });
  const inLogo = useRef(null);
  const cd = (c) => setD((x) => ({ ...x, ...c }));
  const crear = () => {
    if (!d.nombre.trim()) return toast('Escribe el nombre del cliente');
    const m = guardarMarca({ nombre: d.nombre.trim(), cliente: null, logos: d.logo ? [{ id: nuevoIdStudio('lg'), nombre: 'Logo', src: d.logo }] : [], colores: [], tipos: {},
      perfiles: d.redes.map((red) => ({ red, url: '' })), tono: d.tono.trim(), publicos: d.publico.trim(), medico: d.medico }, yo);
    guardarPrefs(yo, { studioMarca: m.id });
    toast('Cliente creado. En su ficha, «Llenar con Claude» completa lo demás');
    cerrar(); location.hash = '#/studio/inicio/' + m.id;
  };
  return html`<div class="st-velo" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <div class="pt-panel pq nc" role="dialog" aria-label="Nuevo cliente">
      <div class="pq-cab"><b>${I('mas')}Nuevo cliente</b><button class="gv-x oscuro" aria-label="Cerrar" onClick=${cerrar}>${I('x')}</button></div>
      <label class="nc-campo"><span><em>1</em>¿Cómo se llama?</span><input class="control" autoFocus placeholder="Nombre del cliente o de la marca" value=${d.nombre} onInput=${(e) => cd({ nombre: e.target.value })} /></label>
      <div class="nc-campo"><span><em>2</em>¿En qué redes publica?</span><div class="cz-chips">${REDES.map((r) => html`<button type="button" class=${'cz-chip' + (d.redes.includes(r) ? ' on' : '')} onClick=${() => cd({ redes: d.redes.includes(r) ? d.redes.filter((x) => x !== r) : [...d.redes, r] })}>${r}</button>`)}</div></div>
      <label class="nc-campo"><span><em>3</em>¿Cómo habla y a quién le habla?</span>
        <input class="control" placeholder="Tono: cercano y experto, formal, divertido…" value=${d.tono} onInput=${(e) => cd({ tono: e.target.value })} />
        <input class="control" placeholder="Público: gerentes de marca, pacientes, médicos…" value=${d.publico} onInput=${(e) => cd({ publico: e.target.value })} /></label>
      <div class="nc-campo"><span><em>4</em>Logo <small>(opcional)</small></span>
        <div class="nc-logo">${d.logo ? html`<img src=${d.logo} alt="Logo" />` : null}
          <button type="button" class="btn" onClick=${() => inLogo.current?.click()}>${I('subir')}${d.logo ? 'Cambiar logo' : 'Subir logo'}</button>
          <label class="st-check"><input type="checkbox" checked=${d.medico} onChange=${(e) => cd({ medico: e.target.checked })} /><span>Es contenido médico (lo aprueba el médico)</span></label></div>
        <input ref=${inLogo} type="file" accept="image/*" hidden onChange=${async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) cd({ logo: await logoChico(f) }); }} /></div>
      <div class="pq-pie"><button class="btn" onClick=${cerrar}>Cancelar</button><button class="btn prim" onClick=${crear}>Crear cliente</button></div>
    </div></div>`;
}

// ---------- Generar automático: periodo + cuánto contenido; Claude planea, diseña y escribe ----------
const PERIODOS = [['semana', '1 semana', 7], ['quince', '15 días', 15], ['mes', '1 mes', 30]];
const RITMOS = {
  ligero: { t: 'Ligero', d: '3 piezas por semana', sem: { post45: 2, carrusel: 1 } },
  normal: { t: 'Normal', d: '5 piezas por semana', sem: { post45: 2, carrusel: 1, story: 1, reel: 1 } },
  intenso: { t: 'Intenso', d: '8 piezas por semana', sem: { post45: 3, carrusel: 2, story: 2, reel: 1 } },
};
const TIPOS_AUTO = [['post45', 'Visuales'], ['carrusel', 'Carruseles'], ['story', 'Stories'], ['reel', 'Reels'], ['blog', 'Blogs'], ['texto', 'Solo texto']];
const NOMBRE_T = { post45: ['visual', 'visuales'], carrusel: ['carrusel', 'carruseles'], story: ['story', 'stories'], reel: ['reel', 'reels'], blog: ['blog', 'blogs'], texto: ['texto', 'textos'] };
const mezclaDe = (ritmo, dias) => { const k = Math.max(1, Math.round(dias / 7)); const s = RITMOS[ritmo].sem; return Object.fromEntries(TIPOS_AUTO.map(([id]) => [id, (s[id] || 0) * k])); };

export function Automatico({ ctx, m, cerrar }) {
  const { db, yo, toast } = ctx;
  const propias = [...new Set((m.perfiles || []).map((p) => p.red).filter((r) => r && !['Sitio web', 'WhatsApp'].includes(r)))];
  const [d, setD] = useState({ periodo: 'semana', ritmo: 'normal', mezcla: mezclaDe('normal', 7), ajustar: false, redes: propias.length ? propias : ['LinkedIn', 'Instagram'], temas: '', disenar: true });
  const cd = (c) => setD((x) => ({ ...x, ...c }));
  const dias = PERIODOS.find((p) => p[0] === d.periodo)[2];
  const desde = mas(hoyIso(), 1); const hasta = mas(desde, dias - 1);
  const total = Object.values(d.mezcla).reduce((s, n) => s + n, 0);
  const partes = TIPOS_AUTO.filter(([id]) => d.mezcla[id]).map(([id]) => `${d.mezcla[id]} ${NOMBRE_T[id][d.mezcla[id] === 1 ? 0 : 1]}`);
  const lista = partes.length > 1 ? partes.slice(0, -1).join(', ') + ' y ' + partes.slice(-1) : partes[0] || '';
  const pon = (c) => { const n = { ...d, ...c }; if (!n.ajustar) n.mezcla = mezclaDe(n.ritmo, PERIODOS.find((p) => p[0] === n.periodo)[2]); setD(n); };
  const ir = () => {
    if (!total) return toast('Elige al menos una pieza');
    if (!d.redes.length) return toast('Elige al menos una red');
    guardarStudio('studio_encargos', { tipo: 'parrilla', marca: m.id, mes: desde.slice(0, 7), desde, hasta, mezcla: d.mezcla, cuantas: total, redes: d.redes, indicaciones: d.temas.trim(), evitar: '', disenar: d.disenar, auto: true, estado: 'pendiente' }, yo);
    toast(puenteActivo(db) ? `Claude ya está armando ${total} piezas: te avisa cuando estén para revisar` : 'En fila: arranca cuando la Mac del puente esté prendida');
    cerrar();
  };
  return html`<div class="st-velo" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <div class="pt-panel pq au" role="dialog" aria-label="Generar automático">
      <div class="pq-cab"><${Logo} m=${m} /><b>Generar automático · ${m.nombre}</b><button class="gv-x oscuro" aria-label="Cerrar" onClick=${cerrar}>${I('x')}</button></div>
      <p class="au-etq">¿Para cuánto tiempo?</p>
      <div class="au-ops">${PERIODOS.map(([id, t, n]) => html`<button key=${id} type="button" class=${'au-op' + (d.periodo === id ? ' on' : '')} onClick=${() => pon({ periodo: id })}><b>${t}</b><small>${fechaCorta(mas(hoyIso(), 1))} → ${fechaCorta(mas(hoyIso(), n))}</small></button>`)}</div>
      <p class="au-etq">¿Cuánto contenido?</p>
      <div class="au-ops">${Object.entries(RITMOS).map(([id, r]) => html`<button key=${id} type="button" class=${'au-op' + (d.ritmo === id && !d.ajustar ? ' on' : '')} onClick=${() => pon({ ritmo: id, ajustar: false })}><b>${r.t}</b><small>${r.d}</small></button>`)}</div>
      <button type="button" class="au-ajustar" onClick=${() => cd({ ajustar: !d.ajustar })}>${I(d.ajustar ? 'menos' : 'ajustes')}${d.ajustar ? 'Volver a ligero, normal o intenso' : 'Ajustar cuántas de cada tipo'}</button>
      ${d.ajustar && html`<div class="pq-mezs">${TIPOS_AUTO.map(([id, t]) => html`<div key=${id} class="pq-mez"><span>${t}</span>
        <button type="button" class="icon-btn" aria-label=${'Menos ' + t} onClick=${() => cd({ mezcla: { ...d.mezcla, [id]: Math.max(0, d.mezcla[id] - 1) } })}>−</button><b>${d.mezcla[id]}</b>
        <button type="button" class="icon-btn" aria-label=${'Más ' + t} onClick=${() => cd({ mezcla: { ...d.mezcla, [id]: Math.min(30, d.mezcla[id] + 1) } })}>+</button></div>`)}</div>`}
      <p class="au-etq">¿En qué redes?</p>
      <div class="cz-chips">${[...new Set([...propias, 'LinkedIn', 'Instagram', 'Facebook'])].map((r) => html`<button key=${r} type="button" class=${'cz-chip' + (d.redes.includes(r) ? ' on' : '')} onClick=${() => cd({ redes: d.redes.includes(r) ? d.redes.filter((x) => x !== r) : [...d.redes, r] })}>${r}</button>`)}</div>
      <p class="au-etq">¿Algo en particular? <small>(opcional)</small></p>
      <textarea class="control" rows="2" placeholder="Fechas, lanzamientos, temas que sí o que no…" value=${d.temas} onInput=${(e) => cd({ temas: e.target.value })}></textarea>
      <label class="st-check"><input type="checkbox" checked=${d.disenar} onChange=${(e) => cd({ disenar: e.target.checked })} /><span>Que también diseñe los visuales (2 opciones de cada uno)</span></label>
      <p class="au-resumen">${I('chat')}<span>Claude va a hacer <b>${total} pieza${total === 1 ? '' : 's'}</b>${lista ? ` (${lista})` : ''} del <b>${fechaCorta(desde)}</b> al <b>${fechaCorta(hasta)}</b> en ${d.redes.join(' y ') || '—'}: temas, copy y fechas${d.disenar ? ', y los diseños en A y B' : ''}. Tú solo revisas y apruebas; nada se publica solo.</span></p>
      <div class="pq-pie"><button class="btn" onClick=${cerrar}>Cancelar</button><button class="btn prim" onClick=${ir}>${I('enviar')}Generar ${total} pieza${total === 1 ? '' : 's'}</button></div>
    </div></div>`;
}

// ---------- Inicio del cliente ----------
function Fila({ p, db }) {
  const r = portada(db, p);
  return html`<a class="iv-fila" href=${'#/studio/pieza/' + p.id}>
    <span class="iv-mini">${r?.miniatura ? html`<img src=${r.miniatura} alt="" loading="lazy" />` : I(ICO(p.formato))}</span>
    <span class="iv-txt"><b>${p.tema || 'Sin tema'}</b><small>${fmtT(p.formato)} · ${p.red || '—'} · ${p.fecha ? fechaCorta(p.fecha) : 'sin fecha'}</small></span></a>`;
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
      <a class="iv-big" href=${'#/studio/crear/' + m.id}>${I('mas')}<b>Crear una pieza</b><small>Te pregunta paso a paso</small></a>
      <a class="iv-big" href=${'#/studio/revisar/' + m.id}>${I('check')}<b>Revisar${revisarTodas.length ? html` <em class="st-cuenta">${revisarTodas.length}</em>` : ''}</b><small>${revisar.length ? 'Elige A o B y aprueba' : 'Nada pendiente'}</small></a>
    </div>
    ${plan && html`<p class="iv-aviso">${I('reloj')}<span>${plan.estado === 'trabajando' ? 'Claude está armando' : puenteActivo(db) ? 'Por empezar:' : 'En fila (puente apagado):'} ${plan.cuantas || ''} piezas del ${fechaCorta(plan.desde)} al ${fechaCorta(plan.hasta)}.</span></p>`}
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
