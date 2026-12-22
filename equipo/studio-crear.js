// Spark Studio · «¿Qué hacemos con este cliente?» (16 dic 2026).
// Al elegir un cliente ya no se cae al calendario: primero se elige qué hacer, y crear una pieza es un asistente de 4 pasos
// (qué → dónde y cuándo → de qué trata → Claude lo hace). Las sugerencias salen de la ficha (pilares, SEO, plan y fechas clave).
// Nada de datos reales aquí: todo viene de la base (studio_marcas, studio_piezas).
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111700';
import { guardarStudio, guardarMarca } from './store.js?v=202612111700';
import { Cabecera, Logo, marcasDe } from './studio.js?v=202612111700';
import { personasListas } from './studio-personas.js?v=202612111700';
import { fotosIA, NOMBRE_MOTOR } from './studio-conexiones.js?v=202612111700';
import { FORMATOS, TIPOS_VIDEO, tiposVideo, promptPieza, promptVideo, puenteActivo, puedeAprobar } from './studio-redes.js?v=202612111700';
import { promptSeo, esSeo } from './studio-seo.js?v=202612111700';
import { avanceTri, triDe, triTxt } from './studio-ficha.js?v=202612111700';

const AREA_T = { redes: 'Redes', video: 'Video', seo: 'SEO y anuncios', todo: 'Crear contenido' };
// Qué formatos ofrece cada área en el asistente, con una línea que explique para qué sirve.
const GRUPOS = [
  { area: 'redes', t: 'Redes', formatos: [
    ['post45', 'Imagen vertical, la más vista en el feed'], ['carrusel', '5 a 8 láminas que se deslizan'], ['post11', 'Imagen cuadrada'],
    ['story', 'Vertical a pantalla completa'], ['infografia', 'Datos o pasos en una imagen'], ['horizontal', 'Para LinkedIn, X y enlaces'], ['texto', 'Solo el copy, sin imagen'],
  ] },
  { area: 'video', t: 'Video', formatos: [
    ['reel', 'Vertical para reels, TikTok y shorts'], ['video45', 'Vertical para el feed'], ['video11', 'Cuadrado'], ['video169', 'Horizontal para YouTube o web'],
  ] },
  { area: 'seo', t: 'SEO y anuncios', formatos: [
    ['blog', 'Artículo con palabras clave de Semrush'], ['meta', 'Variantes de anuncio para Instagram y Facebook'], ['google', 'Titulares y descripciones de búsqueda'], ['landing', 'Página de aterrizaje'],
  ] },
];
const fmt = (id) => FORMATOS.find((f) => f.id === id) || FORMATOS[0];
const areaDeFormato = (id) => (esSeo(id) ? 'seo' : fmt(id).video ? 'video' : 'redes');
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const fechaLarga = (f) => { if (!f) return 'Sin fecha'; const d = new Date(f + 'T12:00'); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`; };
// Redes que tienen sentido para cada formato; se cruzan con los perfiles del cliente.
const REDES_DE = { video: ['Instagram', 'TikTok', 'YouTube', 'LinkedIn', 'Facebook'], blog: ['Blog', 'Sitio web'], landing: ['Sitio web'], meta: ['Instagram', 'Facebook'], google: ['Google'] };
function redesPara(m, formato) {
  const propias = [...new Set((m.perfiles || []).map((p) => p.red).filter(Boolean))];
  const lim = esSeo(formato) ? REDES_DE[formato] : fmt(formato).video ? REDES_DE.video : null;
  if (!lim) return propias.filter((r) => !['Blog', 'Sitio web', 'WhatsApp'].includes(r)).length ? propias.filter((r) => !['Blog', 'Sitio web', 'WhatsApp'].includes(r)) : ['LinkedIn', 'Instagram', 'Facebook'];
  const cruce = propias.filter((r) => lim.includes(r));
  return cruce.length ? cruce : lim.slice(0, 2);
}
// Siguiente día hábil sin pieza de ese cliente en esa red.
function huecoLibre(db, m, red) {
  const ocup = new Set((db.studio_piezas || []).filter((p) => p.marca === m.id && p.red === red && p.fecha).map((p) => p.fecha));
  const d = new Date(); d.setDate(d.getDate() + 1);
  for (let i = 0; i < 60; i++, d.setDate(d.getDate() + 1)) if (d.getDay() % 6 && !ocup.has(iso(d))) return iso(d);
  return iso(d);
}
const piezasDe = (db, m, area) => (db.studio_piezas || []).filter((p) => p.marca === m.id && (area === 'todo' || areaDeFormato(p.formato) === area));
const encargoDe = (db, f) => (db.studio_encargos || []).filter(f).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
const enCurso = (e) => e && (e.estado === 'pendiente' || e.estado === 'trabajando');
const base = (area, m) => `#/studio/${area === 'todo' ? 'crear' : area}/${m.id}`;

// ---------- Pantalla del cliente ----------
export function ClienteHub({ area, marcaId, ctx }) {
  const { db, yo, toast } = ctx;
  const m = marcasDe(db).find((x) => x.id === marcaId);
  if (!m) return html`<${Cabecera} titulo=${AREA_T[area]} /><section class="pt-panel"><p class="pt-vacio">Este cliente ya no existe.</p><a class="btn" href=${'#/studio/' + (area === 'todo' ? '' : area)}>Elegir otro</a></section>`;
  const ps = piezasDe(db, m, area);
  const t = triDe(iso(new Date()));
  const falta = avanceTri(db, m, t).filter((x) => area === 'todo' || areaDeFormato(x.c.formato) === area).map((x) => ({ ...x, n: Math.max(0, x.plan - x.creadas) })).filter((x) => x.n);
  const nFalta = falta.reduce((s, x) => s + x.n, 0);
  const revisar = ps.filter((p) => p.estado === 'revision');
  const enMarcha = ps.filter((p) => ['idea', 'produccion', 'cambios'].includes(p.estado)).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9')).slice(0, 8);
  const ideas = m.ideas && (area === 'todo' || m.ideas.area === area || m.ideas.area === 'todo') ? m.ideas.lista || [] : [];
  const encI = encargoDe(db, (e) => e.tipo === 'ideas' && e.marca === m.id);
  const pedirIdeas = () => {
    guardarStudio('studio_encargos', { tipo: 'ideas', marca: m.id, area, cuantas: 10, estado: 'pendiente' }, yo);
    toast(puenteActivo(db) ? 'Pedido a Claude: llegan en un minuto' : 'En fila: el puente está apagado');
  };
  const quitarIdea = (i) => guardarMarca({ ...m, ideas: { ...m.ideas, lista: ideas.filter((_, j) => j !== i) } }, yo);
  const calendario = area === 'todo' ? `#/studio/marca/${m.id}/calendario` : base(area, m) + '/calendario';
  const resumen = [nFalta ? `${triTxt(t).split(' · ')[0]}: faltan ${nFalta} piezas del plan` : falta.length === 0 && avanceTri(db, m, t).length ? `${triTxt(t).split(' · ')[0]}: plan completo` : 'Sin plan del trimestre',
    revisar.length ? `${revisar.length} por aprobar` : '', enMarcha.length ? `${enMarcha.length} en curso` : ''].filter(Boolean).join(' · ');
  const opciones = [
    { id: 'crear', ico: 'mas', t: 'Crear una pieza', d: area === 'seo' ? 'Artículo, anuncio o landing' : area === 'video' ? 'Reel, animación, avatar o edición' : 'Post, carrusel, story, reel, blog…', href: base(area, m) + '/crear', prim: true },
    area !== 'seo' && { id: 'mes', ico: 'calendario', t: 'Llenar el mes con Claude', d: 'Propone la parrilla completa', href: (area === 'todo' ? `#/studio/redes/${m.id}` : base(area, m)) + '/calendario/proponer' },
    { id: 'tri', ico: 'bandera', t: 'Completar el trimestre', d: nFalta ? `Faltan ${nFalta}: Claude las reparte` : 'Define o revisa el plan', href: `#/studio/marca/${m.id}/trimestre` },
    { id: 'ideas', ico: 'foco', t: 'Dame ideas', d: enCurso(encI) ? 'Claude está pensando…' : '10 temas para elegir', accion: pedirIdeas, ocupado: enCurso(encI) },
    { id: 'aprobar', ico: 'check', t: 'Revisar y aprobar', d: revisar.length ? `${revisar.length} esperando` : 'Nada pendiente', href: revisar.length === 1 ? '#/studio/pieza/' + revisar[0].id : '#/studio/aprobar', cuenta: revisar.length },
    { id: 'cal', ico: 'semana', t: 'Ver calendario', d: `${ps.filter((p) => p.fecha).length} piezas con fecha`, href: calendario },
  ].filter(Boolean);
  return html`<${Cabecera} titulo=${`¿Qué hacemos con ${m.nombre}?`} sub=${resumen}>
      <a class="btn" href=${'#/studio/marca/' + m.id}>${I('paleta')}Ficha</a>
      <a class="btn" href=${area === 'todo' ? '#/studio' : '#/studio/' + area}>${I('adelante', 'rot-180')}Otro cliente</a><//>
    <div class="cr-cliente"><${Logo} m=${m} grande /><div><b>${m.nombre}</b><small>${AREA_T[area]}${m.medico ? ' · contenido médico: requiere visto bueno del médico' : ''}</small></div></div>
    <div class="cr-opciones">${opciones.map((o) => o.href
      ? html`<a key=${o.id} class=${'cr-op' + (o.prim ? ' prim' : '')} href=${o.href}>${I(o.ico)}<b>${o.t}</b><small>${o.d}</small>${o.cuenta > 0 && html`<em class="st-cuenta">${o.cuenta}</em>`}</a>`
      : html`<button key=${o.id} class="cr-op" disabled=${o.ocupado} onClick=${o.accion}>${I(o.ico)}<b>${o.t}</b><small>${o.d}</small></button>`)}</div>
    ${encI?.estado === 'error' && html`<p class="sr-encargo error">Claude no pudo con las ideas: ${encI.error}</p>`}
    ${ideas.length > 0 && html`<section class="pt-panel"><h2 class="pt-h">Ideas de Claude <span class="num">${ideas.length}</span><button class="st-h-acc" disabled=${enCurso(encI)} onClick=${pedirIdeas}>${I('repetir')}Otras</button></h2>
      <div class="cr-ideas">${ideas.map((x, i) => html`<div key=${i} class="cr-idea">
        <div><b>${x.tema}</b><small>${[fmt(x.formato).t, x.red, x.pilar].filter(Boolean).join(' · ')}</small>${x.brief && html`<p>${x.brief}</p>`}</div>
        <span class="cr-idea-acc"><a class="btn prim" href=${base(area, m) + '/crear/idea-' + i}>Crear</a><button class="icon-btn" aria-label="Descartar idea" onClick=${() => quitarIdea(i)}>${I('x')}</button></span></div>`)}</div></section>`}
    ${enMarcha.length > 0 && html`<section class="pt-panel"><h2 class="pt-h">Sigue en curso <span class="num">${enMarcha.length}</span></h2>
      <div class="cr-curso">${enMarcha.map((p) => html`<a key=${p.id} class="cr-pz" href=${'#/studio/pieza/' + p.id}><span class="sr-estado" data-e=${p.estado}>${{ idea: 'Idea', produccion: 'En producción', cambios: 'Cambios' }[p.estado]}</span><b>${p.tema || 'Sin tema'}</b><small>${fmt(p.formato).t} · ${p.red} · ${p.fecha ? fechaLarga(p.fecha) : 'sin fecha'}</small></a>`)}</div></section>`}`;
}

// ---------- Asistente para crear una pieza ----------
export function CrearPieza({ area, marcaId, semilla, ctx }) {
  const { db, yo, toast } = ctx;
  const m = marcasDe(db).find((x) => x.id === marcaId);
  const deChat = semilla === 'chat' ? (() => { try { return JSON.parse(sessionStorage.getItem('studio-semilla') || 'null'); } catch (_) { return null; } })() : null;
  const deLista = semilla?.startsWith('idea-') ? (m?.ideas?.lista || [])[Number(semilla.slice(5))] : null;
  const idea = deLista || deChat;
  const fechaSem = semilla?.startsWith('fecha-') ? semilla.slice(6) : null;
  const grupos = GRUPOS.filter((g) => area === 'todo' || g.area === area);
  const fIni = idea?.formato && FORMATOS.some((f) => f.id === idea.formato) ? idea.formato : null;
  const [paso, setPaso] = useState(fIni ? 2 : 1);
  const [d, setD] = useState(() => {
    const formato = fIni || grupos[0].formatos[0][0];
    const red = (m && idea?.red && redesPara(m, formato).includes(idea.red)) ? idea.red : m ? redesPara(m, formato)[0] : 'LinkedIn';
    return { formato, red, fecha: fechaSem || (m ? huecoLibre(db, m, red) : ''), hora: '10:00', tipoVideo: 'animacion', tema: idea?.tema || '', brief: idea?.brief || '', keyword: idea?.keyword || '', pilar: idea?.pilar || '', video_drive: '' };
  });
  // 22 dic: foto hecha con IA (Gemini), con o sin una persona de la marca. Por omisión sí, si hay una Mac con la llave.
  const VISUALES = ['post45', 'post11', 'carrusel', 'story', 'horizontal', 'infografia'];
  const fIA = fotosIA(db);
  const geminiListo = fIA.listo;
  const [foto, setFoto] = useState(() => (geminiListo ? { persona: null, escena: '' } : null));
  if (!m) return html`<${Cabecera} titulo="Crear" /><section class="pt-panel"><p class="pt-vacio">Este cliente ya no existe.</p></section>`;
  const cd = (c) => setD((x) => ({ ...x, ...c }));
  const f = fmt(d.formato);
  const seo = esSeo(d.formato);
  const video = !!f.video;
  const elegirFormato = (id) => {
    const reds = redesPara(m, id);
    const red = reds.includes(d.red) ? d.red : reds[0];
    cd({ formato: id, red, fecha: d.fecha || huecoLibre(db, m, red) });
    setPaso(2);
  };
  // Sugerencias para «De qué trata»: pilares, palabras SEO sin usar, fechas clave próximas y lo que falta del plan.
  const t = triDe(d.fecha || iso(new Date()));
  const pilares = (m.plan?.pilares || []).filter((x) => x.nombre);
  const kws = (m.seo?.keywords || []).filter((k) => !k.pieza).sort((a, b) => (b.vol || 0) - (a.vol || 0)).slice(0, 6);
  const hoy = iso(new Date());
  const fechas = Object.values(m.trimestres || {}).flatMap((x) => x.fechas || []).filter((x) => x.t && x.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 4);
  const faltaPlan = avanceTri(db, m, t).filter((x) => x.c.formato === d.formato && x.plan > x.creadas);
  const pasos = ['Qué', 'Dónde y cuándo', 'De qué trata', 'Claude lo hace'];
  const puedeIr = (n) => n <= paso || (n === 3 && d.formato) || (n === 4 && d.tema.trim());
  const crear = (conClaude) => {
    if (!d.tema.trim()) { setPaso(3); return toast('Escribe de qué trata'); }
    if (d.formato === 'blog' && !d.keyword.trim() && conClaude) { setPaso(3); return toast('El artículo necesita una palabra clave'); }
    const tipoVideo = video ? d.tipoVideo : undefined;
    const conFoto = !!foto && VISUALES.includes(d.formato);
    const p = guardarStudio('studio_piezas', { marca: m.id, red: d.red, fecha: d.fecha || null, hora: d.hora || '10:00', formato: d.formato, tipoVideo, tema: d.tema.trim(), brief: d.brief.trim(),
      keyword: d.keyword.trim() || undefined, pilar: d.pilar || undefined, video_drive: d.video_drive.trim() || undefined, copy: '', motor: 'Claude', estado: 'idea', versiones: [],
      foto: conFoto ? foto : undefined,
      comentarios: [{ quien: yo, cuando: new Date().toISOString(), texto: deLista ? 'Creada desde una idea de Claude' : deChat ? 'Creada desde el chat de Studio' : 'Creada con el asistente', sistema: true }] }, yo);
    // Se liga la palabra SEO a la pieza para que no se vuelva a sugerir.
    if (d.keyword && (m.seo?.keywords || []).some((k) => k.kw === d.keyword)) guardarMarca({ ...m, seo: { ...m.seo, keywords: m.seo.keywords.map((k) => (k.kw === d.keyword ? { ...k, pieza: p.id } : k)) } }, yo);
    if (deLista) guardarMarca({ ...m, ideas: { ...m.ideas, lista: (m.ideas.lista || []).filter((x) => x !== deLista) } }, yo);
    let tipo = null; let prompt = '';
    if (conClaude) {
      if (seo) { tipo = 'seo'; prompt = promptSeo(p, m, db); }
      else if (video) {
        if (d.tipoVideo === 'grabado') { if (p.video_drive) { tipo = 'video_editar'; prompt = promptVideo(p, m, db, 'grabado'); } }
        else { tipo = d.tipoVideo === 'animacion' ? 'video_animar' : 'guion'; prompt = promptVideo(p, m, db, d.tipoVideo); }
      } else if (d.formato === 'texto') { tipo = 'copy'; prompt = promptPieza(p, m, db, 'Claude'); }
      else { tipo = 'pieza'; prompt = promptPieza(p, m, db, 'Claude'); }
    }
    if (tipo) {
      guardarStudio('studio_encargos', { tipo, pieza: p.id, marca: m.id, prompt, indicaciones: '', estado: 'pendiente', foto: tipo === 'pieza' && conFoto ? foto : undefined }, yo);
      guardarStudio('studio_piezas', { ...p, estado: 'produccion' }, yo);
      toast(puenteActivo(db) ? 'Claude ya está trabajando en ella' : 'En fila: se hará cuando la Mac del puente esté prendida');
    } else toast(conClaude && video ? 'Pieza creada: pega el enlace de Drive del video para editarlo' : 'Pieza creada');
    location.hash = '#/studio/pieza/' + p.id;
  };
  const sug = (activo, txt, al, title) => html`<button class=${'cr-sug' + (activo ? ' on' : '')} title=${title || ''} onClick=${al}>${txt}</button>`;
  const lo = video ? (TIPOS_VIDEO.find((x) => x.id === d.tipoVideo)?.t || '') : '';
  const queHara = seo ? { blog: 'Investiga la palabra en Semrush y escribe el artículo con su meta descripción.', meta: 'Escribe variantes del anuncio (texto principal, titular y llamada a la acción).', google: 'Escribe titulares y descripciones para la campaña de búsqueda.', landing: 'Arma la landing con sus secciones y textos.' }[d.formato]
    : video ? { animacion: 'Hace la animación de marca y te deja el video listo para revisar.', heygen: 'Escribe el guion para el avatar de HeyGen.', generativa: 'Escribe los prompts de escena para el generador de video.', grabado: d.video_drive.trim() ? 'Edita tu video: cortes, subtítulos, reencuadre y logo.' : 'Crea la pieza; pega el enlace del video en Drive para que Claude lo edite.' }[d.tipoVideo]
    : d.formato === 'texto' ? 'Escribe el copy con el tono de la marca.' : `${foto && VISUALES.includes(d.formato) ? `${NOMBRE_MOTOR[foto.motor] || 'Gemini'} genera la foto${foto.persona ? ' con ' + ((m.personas || []).find((x) => x.id === foto.persona)?.nombre || '') : ''} y Claude ` : ''}diseña ${f.laminas ? 'el carrusel' : 'la imagen'} con sus colores, tipografías y logo, y escribe el copy.`;

  return html`<${Cabecera} titulo="Crear una pieza" sub=${m.nombre + (deLista ? ' · desde una idea de Claude' : deChat ? ' · desde el chat' : '')}>
      <a class="btn" href=${base(area, m)}>${I('adelante', 'rot-180')}Volver</a><//>
    <ol class="cr-pasos">${pasos.map((p, i) => html`<li key=${p}><button class=${(i + 1 === paso ? 'on' : '') + (i + 1 < paso ? ' hecho' : '')} disabled=${!puedeIr(i + 1)} onClick=${() => setPaso(i + 1)}><span>${i + 1 < paso ? I('check') : i + 1}</span>${p}</button></li>`)}</ol>

    ${paso === 1 && html`<section class="pt-panel"><h2 class="pt-h">¿Qué quieres hacer?</h2>
      ${grupos.map((g) => html`<div key=${g.area}>${grupos.length > 1 && html`<p class="cr-grupo">${g.t}</p>`}
        <div class="cr-formatos">${g.formatos.map(([id, desc]) => { const x = fmt(id); const r = x.w ? Math.min(1, x.w / x.h) : 0; return html`<button key=${id} class=${'cr-fmt' + (d.formato === id ? ' on' : '')} onClick=${() => elegirFormato(id)}>
          <span class="cr-forma">${x.w ? html`<i style=${`width:${Math.round(34 * (x.w >= x.h ? 1 : r))}px;height:${Math.round(34 * (x.w >= x.h ? x.h / x.w : 1))}px`} class=${x.video ? 'vid' : x.laminas ? 'lam' : ''}></i>` : I(esSeo(id) ? 'documento' : 'nota')}</span>
          <b>${x.t}</b><small>${desc}</small></button>`; })}</div></div>`)}
    </section>`}

    ${paso === 2 && html`<section class="pt-panel"><h2 class="pt-h">¿Dónde y cuándo? <span class="num">${f.t}</span></h2>
      ${video && html`<p class="cr-etq">¿Cómo se hace el video?</p><div class="cr-chips">${tiposVideo(db).map((x) => sug(d.tipoVideo === x.id, x.t, () => cd({ tipoVideo: x.id })))}</div>
        ${d.tipoVideo === 'grabado' && html`<input class="control" placeholder="Enlace del video en Drive (opcional: lo puedes pegar después)" value=${d.video_drive} onInput=${(e) => cd({ video_drive: e.target.value })} />`}`}
      <p class="cr-etq">${seo ? 'Dónde vive' : 'Red'}</p>
      <div class="cr-chips">${redesPara(m, d.formato).map((r) => sug(d.red === r, r, () => cd({ red: r, fecha: fechaSem || huecoLibre(db, m, r) })))}</div>
      <p class="cr-etq">Fecha</p>
      <div class="cr-fecha"><input class="control" type="date" value=${d.fecha} onChange=${(e) => cd({ fecha: e.target.value })} /><input class="control" type="time" value=${d.hora} onChange=${(e) => cd({ hora: e.target.value })} />
        <span class="st-meta">${d.fecha ? fechaLarga(d.fecha) : 'Sin fecha'}${d.fecha === huecoLibre(db, m, d.red) ? ' · primer día libre en ' + d.red : ''}</span>
        ${d.fecha && html`<button class="btn sr-sec" onClick=${() => cd({ fecha: '' })}>Sin fecha</button>`}</div>
      <div class="cr-sig"><button class="btn sr-sec" onClick=${() => setPaso(1)}>Atrás</button><button class="btn prim" onClick=${() => setPaso(3)}>Siguiente${I('adelante')}</button></div>
    </section>`}

    ${paso === 3 && html`<section class="pt-panel"><h2 class="pt-h">¿De qué trata?</h2>
      ${faltaPlan.length > 0 && html`<p class="cr-plan">${I('bandera')}Del plan del ${triTxt(t).split(' · ')[0]} faltan ${faltaPlan.reduce((s, x) => s + x.plan - x.creadas, 0)} ${f.t.toLowerCase()}${faltaPlan[0].c.pilar ? ' del pilar «' + faltaPlan[0].c.pilar + '»' : ''}: esta cuenta.</p>`}
      ${pilares.length > 0 && html`<p class="cr-etq">Pilar</p><div class="cr-chips">${pilares.map((x) => sug(d.pilar === x.nombre, x.nombre + (x.pct ? ` · ${x.pct} %` : ''), () => cd({ pilar: d.pilar === x.nombre ? '' : x.nombre }), x.desc))}</div>`}
      ${(kws.length > 0 || fechas.length > 0) && html`<p class="cr-etq">Ideas de la ficha</p><div class="cr-chips">
        ${kws.map((k) => sug(d.keyword === k.kw, html`${I('buscar')}${k.kw}${k.vol ? html` <em>${Number(k.vol).toLocaleString('es-MX')}</em>` : ''}`, () => cd({ keyword: k.kw, tema: d.tema || k.kw[0].toUpperCase() + k.kw.slice(1), pilar: d.pilar || k.pilar || '' }), 'Palabra SEO · búsquedas al mes'))}
        ${fechas.map((x) => sug(d.tema.includes(x.t), html`${I('calendario')}${x.t} <em>${fechaLarga(x.fecha)}</em>`, () => cd({ tema: x.t, brief: d.brief || `Pieza para ${x.t} (${fechaLarga(x.fecha)}).` }), 'Fecha clave del trimestre'))}</div>`}
      <label class="ob-campo"><span>Tema</span><input class="control cr-tema" placeholder="De qué trata, en una frase" value=${d.tema} onInput=${(e) => cd({ tema: e.target.value })} /></label>
      <label class="ob-campo"><span>Ángulo o datos (opcional)</span><textarea class="control" rows="2" placeholder="Enfoque, dato clave, llamada a la acción…" value=${d.brief} onInput=${(e) => cd({ brief: e.target.value })}></textarea></label>
      ${VISUALES.includes(d.formato) && html`<p class="cr-etq">Foto con IA</p>
        <div class="cr-chips">${sug(!foto, 'Sin foto (solo diseño)', () => setFoto(null))}
          ${sug(foto && !foto.persona, html`${I('diseno')}Foto sin personas`, () => (geminiListo ? setFoto({ persona: null, escena: foto?.escena || '' }) : toast('Falta abrir sesión de Gemini o ChatGPT: Studio › Conexiones')))}
          ${personasListas(m).map((x) => sug(foto?.persona === x.id, html`${x.fotos[0]?.miniatura ? html`<img class="cr-cara" src=${x.fotos[0].miniatura} alt="" />` : I('persona')}Con ${x.nombre}`, () => (geminiListo ? setFoto({ persona: x.id, escena: foto?.escena || '' }) : toast('Falta abrir sesión de Gemini o ChatGPT: Studio › Conexiones')), x.rol))}</div>
        ${foto && fIA.motores.length > 1 && html`<div class="cr-chips">${sug(!foto.motor, 'La que esté libre', () => setFoto({ ...foto, motor: undefined }))}${fIA.motores.map((x) => sug(foto.motor === x, 'Con ' + NOMBRE_MOTOR[x], () => setFoto({ ...foto, motor: x })))}</div>`}
        ${foto && html`<input class="control" placeholder="Escena (opcional): ej. en su consultorio, explicando con una tableta, luz de ventana" value=${foto.escena} onInput=${(e) => setFoto({ ...foto, escena: e.target.value })} />`}
        ${!personasListas(m).length && html`<p class="st-meta">Para que salgan el vocero o los médicos, agrégalos en la ficha › <a href=${'#/studio/marca/' + m.id + '/personas'}>Personas y automático</a>.</p>`}`}
      ${(d.formato === 'blog' || d.formato === 'google') && html`<label class="ob-campo"><span>Palabra clave</span><input class="control" placeholder="La búsqueda que debe posicionar" value=${d.keyword} onInput=${(e) => cd({ keyword: e.target.value })} /></label>`}
      <div class="cr-sig"><button class="btn sr-sec" onClick=${() => setPaso(2)}>Atrás</button><button class="btn prim" onClick=${() => (d.tema.trim() ? setPaso(4) : toast('Escribe de qué trata'))}>Siguiente${I('adelante')}</button></div>
    </section>`}

    ${paso === 4 && html`<section class="pt-panel cr-final">
      <div class="cr-resumen"><${Logo} m=${m} /><div><b>${d.tema}</b><small>${[f.t, lo, d.red, d.fecha ? fechaLarga(d.fecha) + ' · ' + d.hora : 'sin fecha', d.pilar, d.keyword && 'palabra: ' + d.keyword].filter(Boolean).join(' · ')}</small>${d.brief && html`<p>${d.brief}</p>`}</div></div>
      <p class="cr-hara">${I('chat')}<span><b>Claude:</b> ${queHara} Usa el tono, los colores y las reglas de la ficha${m.medico ? ', con las reglas COFEPRIS; el médico la aprueba antes de publicarse' : ''}.</span></p>
      <p class="st-meta">${puenteActivo(db) ? 'El puente está prendido: empieza en cuanto la crees.' : 'El puente está apagado: queda en fila hasta que se prenda la Mac.'} Nada se publica solo: la pieza llega a revisión${puedeAprobar(m, yo) ? '' : ' y la aprueba el responsable del cliente'}.</p>
      <div class="cr-sig"><button class="btn sr-sec" onClick=${() => setPaso(3)}>Atrás</button><button class="btn" onClick=${() => crear(false)}>Solo crear la pieza</button><button class="btn prim" onClick=${() => crear(true)}>${I('enviar')}Generar con Claude</button></div>
    </section>`}`;
}
