// Spark Studio · Crear (22 dic 2026, rediseño). Una sola pantalla: Claude pregunta todo en orden
// (¿para quién? → ¿qué generas? → ¿de qué trata? → ¿cómo se ve? → ¿dónde y cuándo?) y a la derecha se ve el encargo completo.
// Sin datos reales aquí: todo sale de la base (studio_marcas, studio_piezas, studio_recursos).
import { html, useState, useRef } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';
import { guardarStudio, guardarMarca, prefsDe, guardarPrefs } from './store.js?v=202612301600';
import { Cabecera, Logo, marcasDe, subirRecursos } from './studio.js?v=202612301600';
import { personasListas } from './studio-personas.js?v=202612301600';
import { fotosIA, NOMBRE_MOTOR } from './studio-conexiones.js?v=202612301600';
import { FORMATOS, tiposVideo, promptPieza, promptVideo, puenteActivo, puedeAprobar } from './studio-redes.js?v=202612301600';
import { promptSeo } from './studio-seo.js?v=202612301600';
import { avanceTri, triDe } from './studio-ficha.js?v=202612301600';
import { posesDe } from './studio-galeria.js?v=202612301600';
import { BarraCliente } from './studio-inicio2.js?v=202612301600';
import { Espacios } from './studio-menu.js?v=202612301600';

// Qué se puede generar. Cada tipo trae sus propias preguntas.
export const TIPOS = [
  { id: 'visual', t: 'Visual', d: 'Una imagen para el feed', ico: 'diseno', formatos: [['post45', 'Vertical 4:5'], ['post11', 'Cuadrado 1:1'], ['horizontal', 'Horizontal'], ['infografia', 'Infografía']] },
  { id: 'carrusel', t: 'Carrusel', d: 'Láminas que se deslizan', ico: 'columnas', formatos: [['carrusel', 'Carrusel 4:5']] },
  { id: 'story', t: 'Story', d: 'Vertical a pantalla completa', ico: 'celular', formatos: [['story', 'Story 9:16']] },
  { id: 'reel', t: 'Reel o video', d: 'Animación, avatar o edición', ico: 'video', formatos: [['reel', 'Vertical 9:16'], ['video45', 'Feed 4:5'], ['video11', 'Cuadrado'], ['video169', 'Horizontal 16:9']] },
  { id: 'blog', t: 'Blog', d: 'Artículo con SEO', ico: 'documento', formatos: [['blog', 'Artículo']] },
  { id: 'anuncio', t: 'Anuncio', d: 'Meta o Google', ico: 'bandera', formatos: [['meta', 'Meta (Instagram y Facebook)'], ['google', 'Google (búsqueda)']] },
  { id: 'texto', t: 'Solo texto', d: 'El copy, sin imagen', ico: 'nota', formatos: [['texto', 'Solo texto']] },
  { id: 'perfil', t: 'Portada o perfil', d: 'Banner y foto de la cuenta', ico: 'persona', formatos: [['banner_li', 'Portada LinkedIn'], ['portada_fb', 'Portada Facebook'], ['banner_yt', 'Banner YouTube'], ['perfil', 'Foto de perfil']] },
];
export const tipoDeFormato = (f) => TIPOS.find((t) => t.formatos.some(([id]) => id === f))?.id || 'visual';
const VISUALES = ['visual', 'carrusel', 'story', 'perfil'];
const CTAS = ['Agenda una cita', 'Lee el artículo', 'Comenta', 'Escríbenos', 'Descarga', 'Sin llamada'];
const ESTILOS = ['Editorial', 'Minimalista', 'Con datos grandes', 'Atrevido', 'Cálido y humano'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fechaCorta = (f) => { if (!f) return 'Sin fecha'; const d = new Date(f + 'T12:00'); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`; };
const fmt = (id) => FORMATOS.find((f) => f.id === id) || FORMATOS[0];
const REDES_TIPO = { reel: ['Instagram', 'TikTok', 'YouTube', 'LinkedIn', 'Facebook'], blog: ['Blog', 'Sitio web'], anuncio: ['Instagram', 'Facebook', 'Google'] };
function redesPara(m, tipo, formato) {
  if (formato === 'google') return ['Google'];
  const fija = { banner_li: 'LinkedIn', portada_fb: 'Facebook', banner_yt: 'YouTube' }[formato];
  if (fija) return [fija];
  if (formato === 'meta') return ['Instagram', 'Facebook'];
  const propias = [...new Set((m?.perfiles || []).map((p) => p.red).filter(Boolean))];
  const lim = REDES_TIPO[tipo];
  const sociales = propias.filter((r) => !['Blog', 'Sitio web', 'WhatsApp'].includes(r));
  if (!lim) return sociales.length ? sociales : ['LinkedIn', 'Instagram', 'Facebook'];
  const cruce = propias.filter((r) => lim.includes(r));
  return cruce.length ? cruce : lim.slice(0, 2);
}
// Siguiente día hábil sin pieza de ese cliente en esa red.
export function huecoLibre(db, marca, red) {
  const ocup = new Set((db.studio_piezas || []).filter((p) => p.marca === marca && p.red === red && p.fecha).map((p) => p.fecha));
  const d = new Date(); d.setDate(d.getDate() + 1);
  for (let i = 0; i < 90; i++, d.setDate(d.getDate() + 1)) if (d.getDay() % 6 && !ocup.has(iso(d))) return iso(d);
  return iso(d);
}

// Botón chip y bloque de pregunta.
const chip = (on, txt, al, title, extra = '') => html`<button type="button" class=${'cz-chip' + (on ? ' on' : '') + extra} title=${title || ''} aria-pressed=${!!on} onClick=${al}>${txt}</button>`;
const Pregunta = ({ n, t, sub, children }) => html`<section class="pt-panel cz-preg">
  <h2 class="cz-preg-t"><span class="cz-n">${n}</span>${t}</h2>${sub && html`<p class="cz-sub">${sub}</p>`}${children}</section>`;

export function Crear({ marcaId: fija, semilla, ctx }) {
  const { db, yo, toast } = ctx;
  const marcas = marcasDe(db).filter((m) => !m.archivada);
  const pref = prefsDe(yo).studioMarca;
  const [mid, setMid] = useState(fija === '_' ? null : marcas.some((m) => m.id === fija) ? fija : marcas.some((m) => m.id === pref) ? pref : null);
  const m = marcas.find((x) => x.id === mid);
  // Semilla: idea de Claude, día del plan o chat.
  const deChat = semilla === 'chat' ? (() => { try { return JSON.parse(sessionStorage.getItem('studio-semilla') || 'null'); } catch (_) { return null; } })() : null;
  const deIdea = semilla?.startsWith('idea-') ? (m?.ideas?.lista || [])[Number(semilla.slice(5))] : null;
  const idea = deIdea || deChat;
  const fechaSem = semilla?.startsWith('fecha-') ? semilla.slice(6) : null;
  const fIni = idea?.formato && FORMATOS.some((f) => f.id === idea.formato) ? idea.formato : 'post45';
  const [d, setD] = useState(() => ({
    tipo: tipoDeFormato(fIni), formato: fIni, tema: idea?.tema || '', brief: idea?.brief || '', keyword: idea?.keyword || '', pilar: idea?.pilar || '',
    red: idea?.red || '', cuando: fechaSem ? 'fecha' : 'hueco', fecha: fechaSem || '', hora: '10:00', video_drive: '',
    laminas: 6, duracion: 30, tipoVideo: 'animacion', extension: 1200, variantes: 3, cta: '', modo: 'auto', texto: 'medio', estilo: '', indicaciones: '',
    imagen: 'ia', fotoPrompt: '', fotoRec: null, refs: [], gustos: true,
  }));
  const [subiendo, setSubiendo] = useState('');
  const [sinCliente] = useState(!mid);
  const [paso, setPaso] = useState(0);
  const inRefs = useRef(null); const inFotos = useRef(null);
  const cd = (c) => setD((x) => ({ ...x, ...c }));
  const fIA = fotosIA(db);

  // ---------- 1 · ¿Para quién? ----------
  const elegirMarca = (id) => { setMid(id); guardarPrefs(yo, { studioMarca: id }); cd({ red: '', imagen: 'ia', fotoRec: null }); };
  if (!marcas.length) return html`<${Cabecera} titulo="Crear" /><section class="pt-panel"><p class="pt-vacio">Primero da de alta un cliente.</p><a class="btn prim" href="#/studio/marca/nueva">Nuevo cliente</a></section>`;

  const tipo = TIPOS.find((t) => t.id === d.tipo);
  const f = fmt(d.formato);
  const redes = m ? redesPara(m, d.tipo, d.formato) : [];
  const red = redes.includes(d.red) ? d.red : redes[0];
  const hueco = m && red ? huecoLibre(db, m.id, red) : '';
  const fecha = d.cuando === 'sin' ? '' : d.cuando === 'fecha' ? d.fecha : hueco;
  const visual = VISUALES.includes(d.tipo);
  const personas = m ? personasListas(m) : [];
  const poses = m ? posesDe(db, m) : [];
  const recs = db.studio_recursos || [];
  const refs = d.refs.map((id) => recs.find((r) => r.id === id)).filter(Boolean);
  const gustosSi = m ? recs.filter((r) => r.marca === m.id && r.gusto === 'si' && !r.borrado) : [];
  const gustosNo = m ? recs.filter((r) => r.marca === m.id && r.gusto === 'no' && !r.borrado) : [];
  const fotoRec = d.fotoRec && recs.find((r) => r.id === d.fotoRec);
  const elegirTipo = (t) => { const x = TIPOS.find((y) => y.id === t); cd({ tipo: t, formato: x.formatos[0][0] }); };

  // Sugerencias para «¿De qué trata?»: ideas de Claude, pilares, palabras SEO y fechas clave.
  const hoy = iso(new Date());
  const ideas = (m?.ideas?.lista || []).slice(0, 6);
  const pilares = (m?.plan?.pilares || []).filter((x) => x.nombre);
  const kws = (m?.seo?.keywords || []).filter((k) => !k.pieza).sort((a, b) => (b.vol || 0) - (a.vol || 0)).slice(0, 5);
  const fechasClave = Object.values(m?.trimestres || {}).flatMap((x) => x.fechas || []).filter((x) => x.t && x.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 3);
  const falta = m ? avanceTri(db, m, triDe(fecha || hoy)).filter((x) => x.c.formato === d.formato && x.plan > x.creadas) : [];
  const encIdeas = m && (db.studio_encargos || []).filter((e) => e.tipo === 'ideas' && e.marca === m.id).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
  const pidiendoIdeas = encIdeas && ['pendiente', 'trabajando'].includes(encIdeas.estado);
  const pedirIdeas = () => { guardarStudio('studio_encargos', { tipo: 'ideas', marca: m.id, area: 'todo', cuantas: 10, estado: 'pendiente' }, yo); toast(puenteActivo(db) ? 'Claude piensa 10 ideas (1 min)' : 'En fila: el puente está apagado'); };

  // Subidas: ejemplos de estilo y fotos propias (quedan en la Biblioteca del cliente).
  const subirRefs = async (files) => {
    if (!files.length) return; setSubiendo('ejemplos');
    const ids = await subirRecursos(files, m.id, yo, toast, { nota: 'Ejemplo de estilo', ejemplo: true });
    cd({ refs: [...d.refs, ...ids].slice(0, 4) }); setSubiendo('');
  };
  const subirFotos = async (files) => {
    if (!files.length) return; setSubiendo('fotos');
    const ids = await subirRecursos(files, m.id, yo, toast, { nota: 'Foto para una pieza' });
    if (ids[0]) cd({ imagen: 'mias', fotoRec: ids[0] }); setSubiendo('');
  };

  // ¿Qué hará Claude? (resumen en palabras)
  const detalleTipo = d.tipo === 'carrusel' ? `de ${d.laminas} láminas` : d.tipo === 'reel' ? `de ${d.duracion} s · ${tiposVideo(db).find((x) => x.id === d.tipoVideo)?.t || ''}` : d.tipo === 'blog' ? `de ~${d.extension} palabras` : d.tipo === 'anuncio' ? `con ${d.variantes} variantes` : '';
  const txtImagen = !visual ? '' : d.imagen === 'ninguna' ? 'Solo diseño, sin foto' : d.imagen === 'ia' ? `Foto con IA sin personas` : d.imagen.startsWith('persona:') ? `Foto con IA de ${personas.find((x) => 'persona:' + x.id === d.imagen)?.nombre || ''}` : fotoRec ? `Con tu foto «${fotoRec.nombre}»` : 'Elige una foto';
  const necesitaIA = visual && (d.imagen === 'ia' || d.imagen.startsWith('persona:'));
  const faltan = [!m && 'el cliente', !d.tema.trim() && 'de qué trata', d.tipo === 'blog' && !d.keyword.trim() && 'la palabra clave', visual && ['mias', 'galeria'].includes(d.imagen) && !fotoRec && 'la foto'].filter(Boolean);

  const crear = (conClaude) => {
    if (faltan.length) return toast('Falta ' + faltan.join(', '));
    if (conClaude && necesitaIA && !fIA.listo) return toast('Para la foto con IA falta abrir sesión de Gemini o ChatGPT (Conexiones), o elige «Solo diseño»');
    const detalles = { cta: d.cta === 'Sin llamada' ? '' : d.cta, indicaciones: d.indicaciones.trim() || undefined };
    if (d.tipo === 'carrusel') detalles.laminas = d.laminas;
    if (d.tipo === 'reel') detalles.duracion = d.duracion;
    if (d.tipo === 'blog') detalles.extension = d.extension;
    if (d.tipo === 'anuncio') detalles.variantes = d.variantes;
    if (visual) Object.assign(detalles, { modo: d.modo === 'auto' ? undefined : d.modo, texto: d.texto, estilo: d.estilo || undefined, refs: d.refs, gustos: d.gustos });
    let foto;
    if (visual && d.imagen !== 'ninguna') {
      const per = d.imagen.startsWith('persona:') ? d.imagen.slice(8) : null;
      foto = fotoRec ? { recurso: fotoRec.id, persona: fotoRec.persona || null, prompt: fotoRec.prompt || '' } : { persona: per, escena: '', prompt: d.fotoPrompt.trim() || undefined };
    }
    const p = guardarStudio('studio_piezas', { marca: m.id, red, fecha: fecha || null, hora: d.hora || '10:00', formato: d.formato, tipoVideo: d.tipo === 'reel' ? d.tipoVideo : undefined,
      tema: d.tema.trim(), brief: d.brief.trim(), keyword: d.keyword.trim() || undefined, pilar: d.pilar || undefined, video_drive: d.video_drive.trim() || undefined,
      copy: '', motor: 'Claude', estado: 'idea', versiones: [], detalles, foto,
      comentarios: [{ quien: yo, cuando: new Date().toISOString(), texto: deIdea ? 'Creada desde una idea de Claude' : 'Creada en Crear', sistema: true }] }, yo);
    if (d.keyword && (m.seo?.keywords || []).some((k) => k.kw === d.keyword)) guardarMarca({ ...m, seo: { ...m.seo, keywords: m.seo.keywords.map((k) => (k.kw === d.keyword ? { ...k, pieza: p.id } : k)) } }, yo);
    if (deIdea) guardarMarca({ ...m, ideas: { ...m.ideas, lista: (m.ideas.lista || []).filter((x) => x !== deIdea) } }, yo);
    let tipoE = null; let prompt = '';
    if (conClaude) {
      if (d.tipo === 'blog' || d.tipo === 'anuncio') { tipoE = 'seo'; prompt = promptSeo(p, m, db); }
      else if (d.tipo === 'reel') {
        if (d.tipoVideo === 'grabado') { if (p.video_drive) { tipoE = 'video_editar'; prompt = promptVideo(p, m, db, 'grabado'); } }
        else { tipoE = d.tipoVideo === 'animacion' ? 'video_animar' : 'guion'; prompt = promptVideo(p, m, db, d.tipoVideo); }
      } else if (d.tipo === 'texto') { tipoE = 'copy'; prompt = promptPieza(p, m, db, 'Claude'); }
      else { tipoE = 'pieza'; prompt = promptPieza(p, m, db, 'Claude'); }
    }
    if (tipoE) {
      guardarStudio('studio_encargos', { tipo: tipoE, pieza: p.id, marca: m.id, prompt, indicaciones: d.indicaciones.trim(), estado: 'pendiente', foto: tipoE === 'pieza' ? foto : undefined }, yo);
      guardarStudio('studio_piezas', { ...p, estado: 'produccion' }, yo);
      toast(puenteActivo(db) ? 'Claude ya está trabajando: te avisa cuando estén las opciones' : 'En fila: se hace cuando la Mac del puente esté prendida');
    } else toast(d.tipo === 'reel' && conClaude ? 'Pieza creada: pega el enlace de Drive del video para editarlo' : 'Guardada como idea');
    location.hash = '#/studio/pieza/' + p.id;
  };

  const hara = !m ? 'Elige el cliente para empezar.'
    : d.tipo === 'blog' ? 'Investiga la palabra en Semrush y escribe el artículo con su meta descripción.'
    : d.tipo === 'anuncio' ? `Escribe ${d.variantes} variantes del anuncio.`
    : d.tipo === 'reel' ? { animacion: 'Anima el video con la marca y te lo deja para revisar.', heygen: 'Escribe el guion para el avatar de HeyGen.', generativa: 'Escribe los prompts de escena para el generador de video.', grabado: d.video_drive.trim() ? 'Edita tu video: cortes, subtítulos, reencuadre y logo.' : 'Crea la pieza; pega el enlace del video en Drive para que lo edite.' }[d.tipoVideo]
    : d.tipo === 'texto' ? 'Escribe el copy con el tono de la marca.'
    : `${necesitaIA ? (NOMBRE_MOTOR[fIA.motores[0]] || 'Gemini') + ' hace la foto y ' : ''}Claude diseña ${d.tipo === 'carrusel' ? `el carrusel de ${d.laminas} láminas` : 'la imagen'}, salen 2 opciones (A y B${fIA.motores.includes('chatgpt') ? '; la B con ChatGPT' : ''}) y escribe el copy.`;

  // 22 dic · una pregunta por pantalla. El cliente se elige arriba (barra); solo se pregunta si no hay ninguno elegido.
  const PASOS = [sinCliente && 'cliente', 'tipo', 'tema', 'como', 'cuando'].filter(Boolean);
  const NOMBRES = { cliente: 'Cliente', tipo: 'Qué', tema: 'De qué trata', como: visual ? 'Cómo se ve' : 'Indicaciones', cuando: 'Cuándo' };
  const ps = PASOS[Math.min(paso, PASOS.length - 1)];
  const ver = (id) => ps === id;
  const n = PASOS.indexOf(ps) + 1;
  const puedeSeguir = ps === 'cliente' ? !!m : ps === 'tema' ? !!d.tema.trim() : true;
  const ultimo = n === PASOS.length;
  const siguiente = () => { if (!puedeSeguir) return toast(ps === 'cliente' ? 'Elige el cliente' : 'Escribe de qué trata'); setPaso(Math.min(PASOS.length - 1, n)); };
  return html`<div class="solo-celular st-espacios-cel"><${Espacios} studio /></div>
    <${BarraCliente} ctx=${ctx} m=${m} ruta="crear" />
    <ol class="cz-pasos">${PASOS.map((id, i) => html`<li key=${id} class=${(i + 1 < n ? 'hecho' : '') + (i + 1 === n ? ' on' : '')}><button type="button" onClick=${() => (i + 1 <= n || (m && d.tema.trim())) && setPaso(i)}><em>${i + 1 < n ? I('check') : i + 1}</em>${NOMBRES[id]}</button></li>`)}</ol>
    <div class="cz">
      <div class="cz-pregs">
        ${ver('cliente') && html`<${Pregunta} n=${n} t="¿Para qué cliente?">
          <div class="cz-marcas">${marcas.map((x) => html`<button key=${x.id} type="button" class=${'cz-marca' + (x.id === mid ? ' on' : '')} onClick=${() => elegirMarca(x.id)}><${Logo} m=${x} /><span>${x.nombre}</span></button>`)}</div>
          ${m && html`<p class="cz-perfil">${[m.tono && 'Tono: ' + m.tono.slice(0, 80), personas.length && `${personas.length} persona${personas.length > 1 ? 's' : ''} con foto`, (gustosSi.length + gustosNo.length) && `${gustosSi.length + gustosNo.length} ejemplos de gusto`, m.medico && 'Contenido médico: lo aprueba el médico'].filter(Boolean).join(' · ') || 'Ficha sin llenar'}
            <a href=${'#/studio/marca/' + m.id}>Ver todo del cliente</a></p>`}
        <//>`}

        ${ver('tipo') && html`<${Pregunta} n=${n} t="¿Qué vas a generar?">
          <div class="cz-tipos">${TIPOS.map((t) => html`<button key=${t.id} type="button" class=${'cz-tipo' + (d.tipo === t.id ? ' on' : '')} onClick=${() => elegirTipo(t.id)}>${I(t.ico)}<b>${t.t}</b><small>${t.d}</small></button>`)}</div>
          ${tipo.formatos.length > 1 && html`<p class="cz-etq">Formato</p><div class="cz-chips">${tipo.formatos.map(([id, t]) => chip(d.formato === id, t, () => cd({ formato: id })))}</div>`}
          ${d.tipo === 'carrusel' && html`<p class="cz-etq">¿De cuántas láminas?</p><div class="cz-num">
            <button type="button" class="icon-btn" aria-label="Menos láminas" onClick=${() => cd({ laminas: Math.max(3, d.laminas - 1) })}>−</button><b>${d.laminas}</b><button type="button" class="icon-btn" aria-label="Más láminas" onClick=${() => cd({ laminas: Math.min(10, d.laminas + 1) })}>+</button>
            <small>Portada, ${d.laminas - 2} de desarrollo y cierre</small></div>`}
          ${d.tipo === 'reel' && html`<p class="cz-etq">¿Cómo se hace?</p><div class="cz-chips">${tiposVideo(db).map((x) => chip(d.tipoVideo === x.id, x.t, () => cd({ tipoVideo: x.id })))}</div>
            <p class="cz-etq">Duración</p><div class="cz-chips">${[15, 30, 45, 60, 90].map((x) => chip(d.duracion === x, x + ' s', () => cd({ duracion: x })))}</div>
            ${d.tipoVideo === 'grabado' && html`<input class="control" placeholder="Enlace del video en Drive (lo puedes pegar después)" value=${d.video_drive} onInput=${(e) => cd({ video_drive: e.target.value })} />`}`}
          ${d.tipo === 'blog' && html`<p class="cz-etq">Extensión</p><div class="cz-chips">${[800, 1200, 2000].map((x) => chip(d.extension === x, `~${x} palabras`, () => cd({ extension: x })))}</div>`}
          ${d.tipo === 'anuncio' && html`<p class="cz-etq">Variantes</p><div class="cz-chips">${[3, 5].map((x) => chip(d.variantes === x, x + ' variantes', () => cd({ variantes: x })))}</div>`}
        <//>`}

        ${ver('tema') && html`<${Pregunta} n=${n} t="¿De qué trata?" sub=${falta.length ? `Del plan del trimestre faltan ${falta.reduce((s, x) => s + x.plan - x.creadas, 0)} de este formato: esta cuenta.` : ''}>
          <textarea class="control cz-tema" rows="2" placeholder="En una frase: de qué trata la pieza" value=${d.tema} onInput=${(e) => cd({ tema: e.target.value })}></textarea>
          ${m && html`<div class="cz-sugs">
            ${ideas.map((x, i) => chip(d.tema === x.tema, html`${I('foco')}${x.tema}`, () => cd({ tema: x.tema, brief: x.brief || d.brief, pilar: x.pilar || d.pilar }), 'Idea de Claude'))}
            ${pilares.map((x) => chip(d.pilar === x.nombre, x.nombre, () => cd({ pilar: d.pilar === x.nombre ? '' : x.nombre }), 'Pilar de la marca', ' sec'))}
            ${fechasClave.map((x) => chip(d.tema === x.t, html`${I('calendario')}${x.t}`, () => cd({ tema: x.t, brief: d.brief || `Para ${x.t} (${fechaCorta(x.fecha)}).` }), 'Fecha clave'))}
            ${kws.map((k) => chip(d.keyword === k.kw, html`${I('buscar')}${k.kw}`, () => cd({ keyword: k.kw, tema: d.tema || k.kw[0].toUpperCase() + k.kw.slice(1) }), 'Palabra SEO'))}
            <button type="button" class="cz-chip sec" disabled=${pidiendoIdeas} onClick=${pedirIdeas}>${I('repetir')}${pidiendoIdeas ? 'Pensando ideas…' : ideas.length ? 'Otras ideas' : 'Dame ideas'}</button></div>`}
          <textarea class="control" rows="2" placeholder="Ángulo, dato clave o mensaje (opcional)" value=${d.brief} onInput=${(e) => cd({ brief: e.target.value })}></textarea>
          ${(d.tipo === 'blog' || d.formato === 'google') && html`<input class="control" placeholder="Palabra clave que debe posicionar" value=${d.keyword} onInput=${(e) => cd({ keyword: e.target.value })} />`}
          ${d.tipo !== 'blog' && html`<p class="cz-etq">Llamada a la acción</p><div class="cz-chips">${CTAS.map((x) => chip(d.cta === x, x, () => cd({ cta: d.cta === x ? '' : x })))}
            <input class="control cz-cta" placeholder="Otra…" value=${CTAS.includes(d.cta) ? '' : d.cta} onInput=${(e) => cd({ cta: e.target.value })} /></div>`}
        <//>`}

        ${visual && ver('como') && html`<${Pregunta} n=${n} t="¿Cómo se ve?">
          <p class="cz-etq">Imagen</p>
          <div class="cz-chips">
            ${chip(d.imagen === 'ninguna', 'Solo diseño, sin foto', () => cd({ imagen: 'ninguna', fotoRec: null }))}
            ${chip(d.imagen === 'ia', html`${I('diseno')}Foto con IA sin personas`, () => cd({ imagen: 'ia', fotoRec: null }))}
            ${personas.map((x) => chip(d.imagen === 'persona:' + x.id, html`${x.fotos[0]?.miniatura ? html`<img class="cz-cara" src=${x.fotos[0].miniatura} alt="" />` : I('persona')}Con ${x.nombre}`, () => cd({ imagen: 'persona:' + x.id, fotoRec: null }), x.rol))}
            ${chip(d.imagen === 'mias', html`${I('subir')}Subir mis fotos`, () => { cd({ imagen: 'mias' }); inFotos.current?.click(); })}
            ${poses.length > 0 && chip(d.imagen === 'galeria', html`${I('cuadricula')}De la galería`, () => cd({ imagen: 'galeria', fotoRec: null }))}
          </div>
          <input ref=${inFotos} type="file" accept="image/*" hidden onChange=${(e) => { subirFotos([...e.target.files]); e.target.value = ''; }} />
          ${subiendo === 'fotos' && html`<p class="st-subiendo"><i></i>Subiendo tu foto…</p>`}
          ${d.imagen === 'galeria' && html`<div class="cz-galeria">${poses.map((r) => html`<button key=${r.id} type="button" class=${d.fotoRec === r.id ? 'on' : ''} onClick=${() => cd({ fotoRec: r.id })} title=${r.nota || r.nombre}><img src=${r.miniatura} alt=${r.nombre} /></button>`)}</div>`}
          ${d.imagen === 'mias' && fotoRec && html`<div class="cz-galeria"><button type="button" class="on"><img src=${fotoRec.miniatura} alt="" /></button><button type="button" class="cz-otra" onClick=${() => inFotos.current?.click()}>Otra</button></div>`}
          ${(d.imagen === 'ia' || d.imagen.startsWith('persona:')) && html`<label class="cz-campo"><span>Prompt de la foto (opcional: si lo dejas vacío lo escribe Claude)</span>
            <textarea class="control" rows="2" placeholder="Quién, dónde, postura, luz y encuadre. Ej.: en una sala de juntas, explicando una gráfica, luz de ventana, plano medio" value=${d.fotoPrompt} onInput=${(e) => cd({ fotoPrompt: e.target.value })}></textarea></label>
            ${!fIA.listo && html`<p class="cz-aviso">Para fotos con IA hay que abrir sesión de Gemini en tu Mac: <a href="#/studio/conexiones">Conexiones</a>.</p>`}`}

          <p class="cz-etq">Ejemplos de cómo lo quieres <small>Claude los ve antes de diseñar</small></p>
          <div class="cz-refs">
            ${refs.map((r) => html`<span key=${r.id} class="cz-ref"><img src=${r.miniatura} alt="" /><button type="button" aria-label="Quitar ejemplo" onClick=${() => cd({ refs: d.refs.filter((x) => x !== r.id) })}>×</button></span>`)}
            ${d.refs.length < 4 && html`<button type="button" class="cz-ref-mas" onClick=${() => inRefs.current?.click()}>${I('subir')}<span>${subiendo === 'ejemplos' ? 'Subiendo…' : 'Subir ejemplo'}</span></button>`}
            ${(gustosSi.length > 0 || gustosNo.length > 0) && html`<label class="st-check cz-gustos"><input type="checkbox" checked=${d.gustos} onChange=${(e) => cd({ gustos: e.target.checked })} /><span>Usar los gustos del cliente (${gustosSi.length} sí · ${gustosNo.length} no)</span></label>`}
          </div>
          <input ref=${inRefs} type="file" accept="image/*" multiple hidden onChange=${(e) => { subirRefs([...e.target.files]); e.target.value = ''; }} />

          <div class="cz-dos">
            <div><p class="cz-etq">Fondo</p><div class="cz-chips">${[['auto', 'Que decida Claude'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([k, t]) => chip(d.modo === k, t, () => cd({ modo: k })))}</div></div>
            <div><p class="cz-etq">Texto en la imagen</p><div class="cz-chips">${[['minimo', 'Mínimo'], ['medio', 'Medio'], ['mucho', 'Mucho']].map(([k, t]) => chip(d.texto === k, t, () => cd({ texto: k })))}</div></div>
          </div>
          <p class="cz-etq">Estilo</p><div class="cz-chips">${ESTILOS.map((x) => chip(d.estilo === x, x, () => cd({ estilo: d.estilo === x ? '' : x })))}</div>
          <label class="cz-campo"><span>Algo más para Claude</span><textarea class="control" rows="2" placeholder="Ej.: que el dato vaya enorme; sin fotos de stock; usa la cita de Carlos…" value=${d.indicaciones} onInput=${(e) => cd({ indicaciones: e.target.value })}></textarea></label>
        <//>`}
        ${!visual && ver('como') && html`<${Pregunta} n=${n} t="Algo más para Claude"><textarea class="control" rows="2" placeholder="Indicaciones (opcional)" value=${d.indicaciones} onInput=${(e) => cd({ indicaciones: e.target.value })}></textarea><//>`}

        ${ver('cuando') && html`<${Pregunta} n=${n} t="¿Dónde y cuándo?">
          <p class="cz-etq">${d.tipo === 'blog' ? 'Dónde vive' : 'Red'}</p><div class="cz-chips">${redes.map((r) => chip(red === r, r, () => cd({ red: r })))}</div>
          <p class="cz-etq">Cuándo</p><div class="cz-chips">
            ${chip(d.cuando === 'hueco', `Siguiente día libre · ${fechaCorta(hueco)}`, () => cd({ cuando: 'hueco' }))}
            ${chip(d.cuando === 'fecha', 'Elegir fecha', () => cd({ cuando: 'fecha', fecha: d.fecha || hueco }))}
            ${chip(d.cuando === 'sin', 'Sin fecha (la acomodo en Plan)', () => cd({ cuando: 'sin' }))}</div>
          ${d.cuando !== 'sin' && html`<div class="cz-fecha">${d.cuando === 'fecha' && html`<input class="control" type="date" value=${d.fecha} onChange=${(e) => cd({ fecha: e.target.value })} />`}
            <input class="control" type="time" value=${d.hora} onChange=${(e) => cd({ hora: e.target.value })} /></div>`}
        <//>`}
        <div class="cz-nav">
          ${n > 1 && html`<button type="button" class="btn" onClick=${() => setPaso(n - 2)}>Atrás</button>`}
          ${!ultimo && html`<button type="button" class="btn prim" onClick=${siguiente}>Siguiente${I('adelante')}</button>`}
          ${ultimo && html`<button type="button" class="btn prim" disabled=${faltan.length > 0} onClick=${() => crear(true)}>${I('enviar')}${visual ? 'Generar 2 opciones' : 'Generar con Claude'}</button>`}
        </div>
      </div>

      <aside class="cz-resumen">
        <div class="pt-panel">
          <p class="cz-r-cab">${I('chat')}<b>Lo que va a hacer Claude</b></p>
          <h3>${d.tema.trim() || 'De qué trata…'}</h3>
          <dl>
            <dt>Generas</dt><dd>${tipo.t}${tipo.formatos.length > 1 ? ' · ' + tipo.formatos.find(([id]) => id === d.formato)?.[1] : ''} ${detalleTipo}</dd>
            ${visual && html`<dt>Imagen</dt><dd>${txtImagen}</dd>`}
            ${visual && html`<dt>Estilo</dt><dd>${[d.modo !== 'auto' && 'Fondo ' + d.modo, 'texto ' + { minimo: 'mínimo', medio: 'medio', mucho: 'abundante' }[d.texto], d.estilo, refs.length && `${refs.length} ejemplo${refs.length > 1 ? 's' : ''}`, d.gustos && (gustosSi.length + gustosNo.length) && 'gustos del cliente'].filter(Boolean).join(' · ')}</dd>`}
            ${d.cta && d.cta !== 'Sin llamada' && html`<dt>Llamada</dt><dd>${d.cta}</dd>`}
            <dt>Dónde</dt><dd>${red || '—'} · ${fecha ? fechaCorta(fecha) + ' · ' + d.hora : 'sin fecha'}</dd>
          </dl>
          <p class="cz-hara">${I('chat')}<span>${hara}</span></p>
          ${faltan.length > 0 && html`<p class="cz-falta">Falta: ${faltan.join(', ')}</p>`}
          <button class="btn prim cz-go" disabled=${faltan.length > 0} onClick=${() => crear(true)}>${I('enviar')}${visual ? 'Generar 2 opciones' : 'Generar con Claude'}</button>
          <button class="btn sr-sec cz-go" disabled=${faltan.length > 0} onClick=${() => crear(false)}>Guardar como idea</button>
          <p class="st-meta">${puenteActivo(db) ? 'Puente prendido: empieza en cuanto lo pidas.' : 'Puente apagado: queda en fila.'} Nada se publica solo${m && !puedeAprobar(m, yo) ? '; lo aprueba el responsable del cliente' : ''}.</p>
        </div>
      </aside>
    </div>`;
}
