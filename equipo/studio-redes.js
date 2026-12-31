// Portal Studio · bloque 2 · Redes (14 dic 2026): parrilla mensual por marca, piezas con versiones,
// prompts para ChatGPT y Gemini, aprobación del dueño de la marca y CSV para Metricool (borrador; nada se publica solo).
// El puente de Claude (bloque 2b) toma después los encargos de «Pedir a Claude».
import { html, useState, useRef, useEffect } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar } from './ui.js?v=202612301600';
import { guardarStudio, quitarStudio, avisoStudio, prefsDe, guardarPrefs, esAdmin, mismaPersona, nube } from './store.js?v=202612301600';
import { enlaceArchivoStudio } from './nube.js?v=202612301600';
import { Cabecera, Logo, kitMarca, marcasDe, REDES, subirRecursos, HojaRecurso } from './studio.js?v=202612301600';
import { avanceTri, triDe, triTxt } from './studio-ficha.js?v=202612301600';
import { Visor, ImgGrande, posesDe, Carrusel, CarruselAB } from './studio-galeria.js?v=202612301600';
import { FORMATOS_SEO, esSeo, tieneContenido, promptSeo, ContenidoSeo, CamposSeo, PedirArtes } from './studio-seo.js?v=202612301600';

export const FORMATOS = [
  { id: 'post45', t: 'Post 4:5', w: 1080, h: 1350 },
  { id: 'post11', t: 'Post 1:1', w: 1080, h: 1080 },
  { id: 'carrusel', t: 'Carrusel 4:5', w: 1080, h: 1350, laminas: true },
  { id: 'story', t: 'Story o reel 9:16', w: 1080, h: 1920 },
  { id: 'horizontal', t: 'Horizontal 1.91:1', w: 1200, h: 627 },
  { id: 'infografia', t: 'Infografía 4:5', w: 1080, h: 1350 },
  { id: 'texto', t: 'Solo texto', w: 0, h: 0 },
  { id: 'reel', t: 'Video 9:16 (reel)', w: 1080, h: 1920, video: true },
  { id: 'video45', t: 'Video 4:5', w: 1080, h: 1350, video: true },
  { id: 'video11', t: 'Video 1:1', w: 1080, h: 1080, video: true },
  { id: 'video169', t: 'Video 16:9', w: 1920, h: 1080, video: true },
  // 22 dic · perfiles de las cuentas: portadas y foto de perfil.
  { id: 'banner_li', t: 'Portada LinkedIn', w: 1584, h: 396, perfil: true }, { id: 'portada_fb', t: 'Portada Facebook', w: 1640, h: 624, perfil: true },
  { id: 'banner_yt', t: 'Banner YouTube', w: 2560, h: 1440, perfil: true }, { id: 'perfil', t: 'Foto de perfil', w: 800, h: 800, perfil: true },
  ...FORMATOS_SEO,
];
// Bloque 3 · Video: cómo se produce un video.
export const TIPOS_VIDEO = [
  { id: 'grabado', t: 'Editar video grabado' }, { id: 'animacion', t: 'Animación de marca' },
  { id: 'heygen', t: 'Avatar con HeyGen' }, { id: 'generativa', t: 'IA generativa (prompts)' },
];
export const ESTADOS = [
  { id: 'idea', t: 'Idea' }, { id: 'produccion', t: 'En producción' }, { id: 'revision', t: 'En revisión' },
  { id: 'cambios', t: 'Cambios' }, { id: 'aprobada', t: 'Aprobada' }, { id: 'programada', t: 'Programada' },
];
const MOTORES = ['Claude', 'ChatGPT', 'Gemini', 'Diseño propio'];
const RED_CORTO = { LinkedIn: 'in', Instagram: 'IG', Facebook: 'FB', TikTok: 'TT', YouTube: 'YT', X: 'X', Blog: 'Blog', Newsletter: 'NL', 'Sitio web': 'Web', WhatsApp: 'WA' };
const LIMITE_COPY = { LinkedIn: 3000, Instagram: 2200, TikTok: 2200, X: 280, Facebook: 5000 };
const ABRIR = { ChatGPT: 'https://chatgpt.com/', Gemini: 'https://gemini.google.com/app', Claude: 'https://claude.ai/new', HeyGen: 'https://app.heygen.com/' };
const estadoTxt = (id) => ESTADOS.find((e) => e.id === id)?.t || id;
const formato = (id) => FORMATOS.find((f) => f.id === id) || FORMATOS[0];
const hoyISO = () => new Date().toISOString().slice(0, 10);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const fechaCorta = (f) => { if (!f) return 'Sin fecha'; const [y, m, d] = f.split('-').map(Number); return `${d} ${MESES[m - 1].slice(0, 3)}`; };

// ---------- Reglas ----------
const marcaDe = (db, id) => (db.studio_marcas || []).find((m) => m.id === id);
import { puedeAprobar, porAprobarDe, versionVigente, parejaDe, laminasDe, miMetricool, misMarcasMc, marcaMcDe, ahoraLocal } from './studio-menu.js?v=202612301600';
import { fotosIA, NOMBRE_MOTOR } from './studio-conexiones.js?v=202612301600';
export { puedeAprobar, porAprobarDe };
const recursoDe = (db, id) => (db.studio_recursos || []).find((r) => r.id === id);
// Puente de Claude en la Mac: cada Mac conectada deja un latido cada 2 min (tipo «latido»; desde la 2.2, uno por Mac).
export function puenteActivo(db) {
  return (db.studio_encargos || []).some((l) => l.tipo === 'latido' && l.estado === 'activo' && Date.now() - new Date(l.cuando).getTime() < 6 * 60000);
}
// Conexiones (fase 3): lo que un administrador apagó deja de ofrecerse en Studio.
const apagadasDe = (db) => (db.studio_encargos || []).find((e) => e.id === 'studio-conexiones')?.apagadas || [];
const VIDEO_HERR = { heygen: 'heygen', generativa: 'higgsfield', grabado: 'editor' };
export const tiposVideo = (db) => TIPOS_VIDEO.filter((x) => !apagadasDe(db).includes(VIDEO_HERR[x.id]));
export const motores = (db) => MOTORES.filter((m) => !apagadasDe(db).includes(m.toLowerCase()));
const encargoDe = (db, f) => (db.studio_encargos || []).filter(f).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
const enCurso = (e) => e && (e.estado === 'pendiente' || e.estado === 'trabajando');
function EstadoEncargo({ e, db }) {
  if (!e) return null;
  if (enCurso(e)) return html`<p class="sr-encargo"><i></i>${e.estado === 'trabajando' ? (e.paso || 'Claude está trabajando…') : puenteActivo(db) ? 'En fila para Claude…' : 'En fila: se hará cuando la Mac del puente esté prendida'}</p>`;
  if (e.estado === 'error') return html`<p class="sr-encargo error">Claude no pudo: ${e.error}</p>`;
  return null;
}
const ultimaVersion = versionVigente;
// 30 dic · Pedir cambios = Claude los hace en ese momento, sobre la versión que se está viendo. Regresa el aviso para la persona.
// Lo que no hizo Claude (diseño propio, videos subidos a mano) queda anotado para su autor.
export const encargoVivo = (db, p) => encargoDe(db, (e) => e.pieza === p.id && !['parrilla', 'metricool', 'metricool_programar', 'wordpress'].includes(e.tipo) && enCurso(e));
export function pedirCambiosA(p, m, texto, db, yo) {
  const base = versionVigente(p);
  const f = formato(p.formato);
  const deClaude = !base || base.motor !== 'Diseño propio';
  let tipo = 'pieza'; let prompt = '';
  if (esSeo(p.formato)) { tipo = 'seo'; prompt = promptSeo(p, m, db); }
  else if (p.formato === 'texto') tipo = 'copy';
  else if (f.video) {
    const tv = p.tipoVideo || 'grabado';
    tipo = base?.motor !== 'Claude' ? null : tv === 'animacion' ? 'video_animar' : tv === 'grabado' && p.video_drive ? 'video_editar' : null;
    if (tipo) prompt = promptVideo(p, m, db, tv);
  } else { tipo = deClaude ? 'pieza' : null; prompt = promptPieza(p, m, db, 'Claude'); }
  guardarStudio('studio_piezas', { ...p, estado: 'cambios', comentarios: [...(p.comentarios || []), { quien: yo, cuando: new Date().toISOString(), texto, cambios: true }] }, yo);
  if (p.por && !mismaPersona(p.por, yo)) avisoStudio(p.por, `${nombreDe(db, yo)} pidió cambios en «${p.tema || 'pieza'}»: ${texto.slice(0, 80)}`, '#/studio/pieza/' + p.id);
  if (!tipo) return 'Cambios anotados: esta versión no la hizo Claude, sube tú la corregida';
  // «indicaciones» repite el pedido para las Macs que aún tengan un puente anterior al 3.3.
  guardarStudio('studio_encargos', { tipo, pieza: p.id, marca: m.id, prompt, indicaciones: 'CAMBIOS PEDIDOS: ' + texto, cambios: texto, base: base?.id || null, estado: 'pendiente' }, yo);
  return puenteActivo(db) ? 'Claude ya está haciendo los cambios' : 'En fila: se hace cuando la Mac del puente esté prendida';
}
const nombreDe = (db, id) => db.personas.find((x) => x.id === id)?.corto || 'Alguien';

export function promptPieza(p, m, db, motor) {
  const f = formato(p.formato);
  const l = [motor === 'Claude'
    ? `Diseña una pieza gráfica para ${p.red} de la marca «${m.nombre}».`
    : `Crea una imagen para ${p.red} de la marca «${m.nombre}».`];
  if (f.w) l.push(`Formato: ${f.t}, ${f.w} × ${f.h} px.`);
  if (f.id === 'perfil') l.push('Es la FOTO DE PERFIL de la cuenta: se ve en círculo y muy chica; la cara o el logo centrados y grandes, fondo limpio, sin texto.');
  else if (f.perfil) l.push(`Es la PORTADA de la cuenta en ${f.t.split(' ').pop()}: la foto de perfil tapa la esquina inferior izquierda y en celular se recortan los lados; deja lo importante al centro, poco texto (una frase y, si acaso, una línea de apoyo) y nada pegado a las orillas.`);
  const det = p.detalles || {};
  if (f.laminas) l.push(`Carrusel de ${det.laminas ? 'exactamente ' + det.laminas : '5 a 8'} láminas: portada con gancho, desarrollo con una idea por lámina y cierre con llamada a la acción.`);
  if (det.cta) l.push(`Llamada a la acción: ${det.cta}`);
  if (p.tema) l.push(`Tema: ${p.tema}`);
  if (p.brief) l.push(`Idea: ${p.brief}`);
  if (p.copy) l.push(`Texto del post (contexto; no lo copies completo en la imagen): ${p.copy}`);
  if (motor === 'Claude') l.push('Usa exactamente los colores, tipografías y el tono de la marca. Texto corto y legible en celular.');
  else l.push('Sin logotipos ni texto pequeño; deja espacio libre arriba o abajo para el logo y el titular, que se agregan después. Estilo limpio y profesional.');
  if (m.medico) l.push('Contenido de salud: sin promesas de curación, sin antes y después, sin datos de pacientes (COFEPRIS).');
  l.push('', 'KIT DE MARCA', kitMarca(m, db));
  return l.join('\n');
}

export function promptVideo(p, m, db, tipo) {
  const f = formato(p.formato);
  const l = [];
  if (tipo === 'grabado') l.push(`Edita este video para ${p.red} de la marca «${m.nombre}»: gancho fuerte en los primeros 2 segundos, quita silencios y tropiezos, subtítulos, reencuadre a ${f.w} × ${f.h} px y el logo discreto. Máximo 60 segundos salvo que el contenido pida más.`);
  if (tipo === 'animacion') l.push(`Crea una animación de marca (motion graphics) para ${p.red} de «${m.nombre}», ${f.w} × ${f.h} px: textos cortos que entran con ritmo, datos clave y cierre con logo y llamada a la acción.`);
  if (tipo === 'heygen') l.push(`Escribe el guion que dirá un avatar de HeyGen para ${p.red} de «${m.nombre}»: de 45 a 90 segundos, frases cortas para decir en voz alta, gancho en la primera frase y cierre con llamada a la acción. Solo el texto hablado; marca pausas con [pausa].`);
  if (tipo === 'generativa') l.push(`Escribe de 3 a 6 prompts de escena, en inglés, para un generador de video con IA (Veo, Sora o Runway), para un video ${f.w}×${f.h} de ${p.red} de «${m.nombre}». Numéralos; cada uno con duración, plano, movimiento de cámara, iluminación, estilo y lo que pasa. Sin texto ni logos dentro de las escenas (se agregan después).`);
  const det = p.detalles || {};
  if (det.duracion) l.push(`Duración: ${det.duracion} segundos.`);
  if (det.cta) l.push(`Llamada a la acción: ${det.cta}`);
  if (det.indicaciones) l.push(`Indicaciones del equipo: ${det.indicaciones}`);
  if (p.tema) l.push(`Tema: ${p.tema}`);
  if (p.brief) l.push(`Idea: ${p.brief}`);
  if (p.copy) l.push(`Texto del post (contexto): ${p.copy}`);
  if (m.medico) l.push('Contenido de salud: sin promesas de curación, sin antes y después, sin datos de pacientes (COFEPRIS).');
  l.push('', 'KIT DE MARCA', kitMarca(m, db));
  return l.join('\n');
}

// ---------- CSV para Metricool (carga masiva). Draft = TRUE: entra como borrador y se programa a mano. ----------
// Columnas según el anexo «Available Fields in the Template» de la ayuda de Metricool (dic 2026).
// Supuesto por verificar: que la plantilla descargada tenga estas mismas columnas y en este orden.
const COL_REDES = ['Facebook', 'Twitter/X', 'LinkedIn', 'GBP', 'Instagram', 'Pinterest', 'TikTok', 'YouTube', 'Threads', 'Bluesky'];
const RED_A_COL = { Facebook: 'Facebook', X: 'Twitter/X', LinkedIn: 'LinkedIn', Instagram: 'Instagram', TikTok: 'TikTok', YouTube: 'YouTube' };
// Enlaces privados firmados por 7 días de la última versión: Metricool los descarga (CSV o borrador directo).
// 22 dic · ¿Se puede subir a Metricool como borrador? (red con API, fecha futura, no es portada ni blog/anuncio)
const RED_MC = ['LinkedIn', 'Instagram', 'Facebook', 'TikTok', 'YouTube', 'X', 'Threads'];
export function vaAMetricool(p) {
  const f = FORMATOS.find((x) => x.id === p.formato) || {};
  return !p.origenCpg && RED_MC.includes(p.red) && !f.perfil && !['blog', 'landing', 'meta', 'google'].includes(p.formato)
    && !!p.fecha && `${p.fecha}T${p.hora || '10:00'}` > ahoraLocal();
}
// Manda UNA pieza como borrador al Metricool de quien lo pide. Regresa '' si salió, o el motivo por el que no.
export async function subirAMetricool(p, db, yo) {
  const mc = miMetricool(db, yo);
  if (!mc.ok) return mc.t;
  const medios = await mediosDe(p, db);
  if (medios.length !== archivosMc(p, db).length) return 'No se pudieron preparar todas las imágenes: inténtalo otra vez';
  const m = (db.studio_marcas || []).find((x) => x.id === p.marca);
  guardarStudio('studio_encargos', { tipo: 'metricool', pieza: p.id, marca: p.marca, marcaMc: marcaMcDe(m, yo), para: yo, medios, estado: 'pendiente' }, yo);
  return '';
}
// 30 dic · Programar: una PERSONA confirma cuenta, fecha y pieza, y Metricool la publica ese día. Claude nunca crea este encargo.
// Regresa qué falta para poder programar ('' = todo listo) y con qué marca de TU Metricool saldría.
export function paraProgramar(p, m, db, yo) {
  const mc = miMetricool(db, yo);
  const marca = (misMarcasMc(db, yo) || []).find((x) => String(x.id) === String(marcaMcDe(m, yo)));
  const n = archivosMc(p, db).length;
  const falta = p.estado !== 'aprobada' ? 'Primero hay que aprobar la pieza'
    : !puedeAprobar(m, yo) ? 'Solo programa quien aprueba esta marca'
    : m.medico && !p.medicoOk ? 'Falta el visto bueno del médico'
    : p.metricool && !p.metricool.borrador ? 'Ya está programada en Metricool'
    : !p.fecha ? 'Ponle fecha a la pieza primero'
    : !vaAMetricool(p) ? 'Esta pieza no va a Metricool, o su fecha ya pasó'
    : new Date(`${p.fecha}T${p.hora || '10:00'}`) - Date.now() < 15 * 60000 ? 'Prográmala con al menos 15 minutos de anticipación'
    : /\[(DATO|FECHA|FUENTE)/.test(p.copy || '') ? 'El copy tiene marcas como [DATO] por completar'
    : LIMITE_COPY[p.red] && (p.copy || '').length > LIMITE_COPY[p.red] ? `El copy pasa del límite de ${p.red}`
    : !n && !['LinkedIn', 'Facebook', 'X', 'Threads'].includes(p.red) ? `${p.red} necesita una imagen o un video`
    : !n && !(p.copy || '').trim() ? 'La pieza no tiene texto ni imagen'
    : !mc.ok ? mc.t
    : parseFloat(mc.l.version) < 3.5 ? 'Tu Mac necesita actualizarse: copia el comando en Conexiones'
    : !marca ? 'Elige qué marca de tu Metricool es este cliente (ficha › Sitio y reportes)'
    : marca.redes?.length && !marca.redes.some((r) => r.toLowerCase().startsWith(p.red.toLowerCase()) || (p.red === 'X' && /twitter|^x\b/i.test(r))) ? `«${marca.nombre}» no tiene ${p.red} conectado en Metricool` : '';
  return { falta, marca, n };
}
export async function programarEnMetricool(p, m, db, yo) {
  const { falta, marca, n } = paraProgramar(p, m, db, yo);
  if (falta) return falta;
  const medios = await mediosDe(p, db);
  if (medios.length !== n) return 'No se pudieron preparar todas las imágenes: inténtalo otra vez';
  // Va copiado lo que la persona confirmó: si la pieza cambia antes de que la Mac lo tome, el puente se detiene.
  guardarStudio('studio_encargos', { tipo: 'metricool_programar', pieza: p.id, marca: p.marca, marcaMc: String(marca.id), marcaMcNombre: marca.nombre, para: yo, confirmo: yo, confirmado: new Date().toISOString(),
    red: p.red, fecha: p.fecha, hora: (p.hora || '10:00').slice(0, 5), copy: p.copy || '', version: versionVigente(p)?.id || null, medios, estado: 'pendiente' }, yo);
  return '';
}
function HojaProgramar({ p, m, db, yo, toast, cerrar }) {
  const [listo, setListo] = useState(false);
  const [mandando, setMandando] = useState(false);
  const { falta, marca, n } = paraProgramar(p, m, db, yo);
  const [a, mm, d] = p.fecha.split('-').map(Number);
  const cuando = new Date(a, mm - 1, d).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const ls = laminasDe(db, versionVigente(p));
  const si = async () => {
    setMandando(true);
    const mal = await programarEnMetricool(p, m, db, yo).catch(() => 'falló la conexión');
    setMandando(false); toast(mal ? 'No se programó: ' + mal : 'Programando en tu Metricool…'); if (!mal) cerrar();
  };
  return html`<div class="st-velo" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <div class="pt-panel pq mc-prog" role="dialog" aria-modal="true" aria-label="Programar publicación">
      <div class="pq-cab"><b>${I('calendario')}Programar publicación</b><button class="gv-x oscuro" aria-label="Cerrar" onClick=${cerrar}>×</button></div>
      ${falta ? html`<p class="cz-aviso">${falta}.</p>` : html`<p class="cz-sub">Metricool la publica sola ese día y a esa hora. Revisa que todo esté bien.</p>`}
      <dl class="mc-datos">
        <dt>Cuenta</dt><dd>${marca ? marca.nombre : 'Sin elegir'} · ${p.red}</dd>
        <dt>Cuándo</dt><dd>${cuando}, ${(p.hora || '10:00').slice(0, 5)} (Ciudad de México)</dd>
        <dt>Lleva</dt><dd>${!n ? 'Solo texto' : ls.length > 1 ? `Carrusel de ${ls.length} láminas${n === 1 ? ' en PDF' : ''}` : n === 1 ? '1 archivo' : `${n} archivos`}</dd>
      </dl>
      ${ls.length > 0 && html`<${Carrusel} laminas=${ls} titulo=${p.tema || 'Pieza'} chico=${true} />`}
      <div class="mc-copy">${p.copy || 'Sin texto'}</div>
      ${p.metricool?.borrador && html`<p class="cz-aviso">Ya hay un borrador de esta pieza en Metricool. Se crea otra publicación: borra allá el borrador para no duplicarla.</p>`}
      ${!falta && html`<label class="st-check"><input type="checkbox" checked=${listo} onChange=${(e) => setListo(e.target.checked)} /><span>Revisé la cuenta, la fecha, el texto y el diseño</span></label>`}
      <div class="pq-pie"><button class="btn" onClick=${cerrar}>Cancelar</button>${falta ? html`<a class="btn" href=${/ficha/.test(falta) ? `#/studio/marca/${m.id}/sitio` : '#/studio/conexiones'}>${/ficha/.test(falta) ? 'Elegir la marca' : 'Ver Conexiones'}</a>`
        : html`<button class="btn prim" disabled=${!listo || mandando} onClick=${si}>${I('calendario')}${mandando ? 'Preparando…' : 'Programar'}</button>`}</div>
    </div></div>`;
}
// Los archivos que viajan: en LinkedIn el PDF del carrusel; en las demás redes, las imágenes o el video.
function archivosMc(p, db) {
  const recs = (versionVigente(p)?.recursos || []).map((id) => recursoDe(db, id)).filter((r) => r?.archivo);
  const pdf = recs.find((r) => (r.archivo.mime || '').includes('pdf'));
  return pdf && p.red === 'LinkedIn' ? [pdf] : recs.filter((r) => !(r.archivo.mime || '').includes('pdf')).slice(0, 10);
}
export async function mediosDe(p, db) {
  // El enlace dura hasta una semana después de la fecha: si Metricool baja el archivo al publicar, todavía sirve.
  const dias = p.fecha ? Math.max(0, Math.ceil((new Date(p.fecha + 'T23:59') - Date.now()) / 86400000)) : 0;
  return nube.activa ? (await Promise.all(archivosMc(p, db).map((r) => enlaceArchivoStudio(r.archivo.ruta, null, Math.min(365, dias + 7) * 86400).catch(() => '')))).filter(Boolean) : [];
}
async function csvMetricool(piezas, db) {
  const cab = ['Text', 'Date', 'Time', 'Draft', ...COL_REDES, ...Array.from({ length: 10 }, (_, i) => `Picture Url ${i + 1}`), 'Document title', 'Brand name'];
  const esc = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const filas = [cab];
  for (const p of piezas) {
    const v = ultimaVersion(p);
    const recs = (v?.recursos || []).map((id) => recursoDe(db, id)).filter((r) => r?.archivo);
    const pdf = recs.find((r) => (r.archivo.mime || '').includes('pdf'));
    const usar = pdf && p.red === 'LinkedIn' ? [pdf] : recs.filter((r) => !(r.archivo.mime || '').includes('pdf')).slice(0, 10);
    // Enlaces privados firmados por 7 días: Metricool los descarga al importar.
    const urls = nube.activa ? await Promise.all(usar.map((r) => enlaceArchivoStudio(r.archivo.ruta, null, 7 * 86400).catch(() => ''))) : [];
    filas.push([
      p.copy || '', p.fecha || '', (p.hora || '10:00') + ':00', 'TRUE',
      ...COL_REDES.map((c) => (RED_A_COL[p.red] === c ? 'TRUE' : 'FALSE')),
      ...Array.from({ length: 10 }, (_, i) => urls[i] || ''),
      pdf && p.red === 'LinkedIn' ? (p.tema || '').slice(0, 58) : '', '',
    ]);
  }
  return '﻿' + filas.map((f) => f.map(esc).join(',')).join('\r\n');
}

function ChipRed({ red }) { return html`<span class="sr-red" data-red=${red}>${RED_CORTO[red] || red}</span>`; }
function ChipEstado({ e }) { return html`<span class="sr-estado" data-e=${e}>${estadoTxt(e)}</span>`; }

// ---------- Parrilla ----------
export function Parrilla({ ctx, video, seo, marcaId: fijo, proponer: abrirProponer }) {
  const titulo = video ? 'Video' : seo ? 'SEO y anuncios' : 'Redes';
  const deVideo = (p) => (video ? !!formato(p.formato).video : seo ? esSeo(p.formato) : !esSeo(p.formato) && !formato(p.formato).video); // cada área ve solo lo suyo
  const { db, yo, toast } = ctx;
  const marcas = marcasDe(db);
  const pref = prefsDe(yo).studioMarca;
  const [marcaId, setMarcaL] = useState(marcas.some((m) => m.id === fijo) ? fijo : marcas.some((m) => m.id === pref) ? pref : marcas[0]?.id);
  const area = video ? 'video' : seo ? 'seo' : 'redes';
  const [mes, setMes] = useState(hoyISO().slice(0, 7));
  const [propo, setPropo] = useState(!!abrirProponer);
  if (!marcas.length) return html`<${Cabecera} titulo=${titulo} sub="Parrilla, piezas y aprobación" />
    <section class="pt-panel"><p class="pt-vacio">Primero da de alta una marca.</p><a class="btn prim" href="#/studio/marca/nueva">Nueva marca</a></section>`;
  const m = marcas.find((x) => x.id === marcaId) || marcas[0];
  const setMarca = (v) => { setMarcaL(v); guardarPrefs(yo, { studioMarca: v }); };
  const piezas = (db.studio_piezas || []).filter((p) => p.marca === m.id && (p.fecha || '').startsWith(mes) && deVideo(p)).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
  const sinFecha = (db.studio_piezas || []).filter((p) => p.marca === m.id && !p.fecha && deVideo(p));
  const [y, mm] = mes.split('-').map(Number);
  const mover = (d) => { const f = new Date(y, mm - 1 + d, 1); setMes(`${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`); };
  // 16 dic: crear abre el asistente (con la fecha del día si se eligió en el calendario).
  const nueva = (fecha) => { location.hash = `#/studio/${area}/${m.id}/crear${fecha ? '/fecha-' + fecha : ''}`; };
  const aprobadas = piezas.filter((p) => p.estado === 'aprobada' && !esSeo(p.formato));
  const encP = encargoDe(db, (e) => e.tipo === 'parrilla' && e.marca === m.id && e.mes === mes);
  const proponer = (cuantas, indicaciones) => {
    const ya = (db.studio_piezas || []).filter((p) => p.marca === m.id && (p.fecha || '').startsWith(mes)).map((p) => `${p.fecha} ${p.red}: ${p.tema}`);
    const prompt = `Eres estratega de contenido de Spark225.\n\nKIT DE MARCA\n${kitMarca(m, db)}${ya.length ? '\n\nYA PLANEADO ESTE MES (no repetir temas ni días):\n' + ya.join('\n') : ''}`;
    guardarStudio('studio_encargos', { tipo: 'parrilla', marca: m.id, mes, cuantas, indicaciones, prompt, estado: 'pendiente' }, yo);
    setPropo(false);
    toast(puenteActivo(db) ? 'Pedido a Claude' : 'En fila: el puente está apagado');
  };
  const exportar = async () => {
    if (!aprobadas.length) return toast('No hay piezas aprobadas este mes');
    toast('Preparando CSV…');
    const csv = await csvMetricool(aprobadas, db);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `metricool-${m.nombre.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${mes}.csv`; a.click();
  };
  // Semanas del mes (lunes a domingo).
  const primero = new Date(y, mm - 1, 1); const inicio = new Date(primero); inicio.setDate(1 - ((primero.getDay() + 6) % 7));
  const fin = new Date(y, mm, 0); const dias = [];
  for (let d = new Date(inicio); (d <= fin || dias.length % 7) && dias.length < 42; d.setDate(d.getDate() + 1)) dias.push(new Date(d));
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoy = hoyISO();
  const cuenta = ESTADOS.map((e) => [e, piezas.filter((p) => p.estado === e.id).length]).filter(([, n]) => n);
  const chip = (p) => html`<a key=${p.id} class="sr-chip" data-e=${p.estado} href=${'#/studio/pieza/' + p.id} title=${(p.tema || 'Sin tema') + ' · ' + estadoTxt(p.estado)}><${ChipRed} red=${p.red} /><span>${p.tema || 'Sin tema'}</span></a>`;
  return html`<${Cabecera} titulo=${titulo} sub=${m.nombre}>
      <button class="btn" onClick=${exportar} title="Piezas aprobadas del mes, como borrador para Metricool">${I('descargar')}CSV Metricool${aprobadas.length ? ` (${aprobadas.length})` : ''}</button>
      <button class="btn" disabled=${enCurso(encP)} onClick=${() => setPropo(!propo)}>${I('chat')}Proponer con Claude</button>
      <button class="btn prim" onClick=${() => nueva(null)}>${I('mas')}Pieza</button><//>
    ${propo && html`<${Proponer} mes=${MESES[mm - 1]} db=${db} enviar=${proponer} cerrar=${() => setPropo(false)} />`}
    <${EstadoEncargo} e=${encP} db=${db} />
    <div class="st-barra">
      ${fijo ? html`<a class="btn sr-sec" href=${`#/studio/${area}/${m.id}`}>${I('adelante', 'rot-180')}${m.nombre}</a>`
        : html`<select class="control chico" value=${m.id} aria-label="Marca" onChange=${(e) => setMarca(e.target.value)}>${marcas.map((x) => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}</select>`}
      <div class="sr-mes"><button class="icon-btn" aria-label="Mes anterior" onClick=${() => mover(-1)}>${I('adelante', 'rot-180')}</button><b>${MESES[mm - 1]} ${y}</b><button class="icon-btn" aria-label="Mes siguiente" onClick=${() => mover(1)}>${I('adelante')}</button></div>
      <span class="sr-cuentas">${cuenta.map(([e, n]) => html`<span key=${e.id} class="sr-estado" data-e=${e.id}>${n} ${e.t.toLowerCase()}</span>`)}</span>
    </div>
    ${(() => { // Bloque C: avance del plan trimestral de esta área
      const t = triDe(mes + '-15');
      const xs = avanceTri(db, m, t).filter((x) => deVideo({ formato: x.c.formato }));
      if (!xs.length) return html`<p class="st-meta fi-sinplan">Sin plan trimestral para ${titulo.toLowerCase()}. <a href=${'#/studio/marca/' + m.id + '/trimestre'}>Definirlo</a></p>`;
      const plan = xs.reduce((s, x) => s + x.plan, 0); const lis = xs.reduce((s, x) => s + Math.min(x.listas, x.plan), 0); const cre = xs.reduce((s, x) => s + Math.min(x.creadas, x.plan), 0);
      return html`<a class="fi-tira" href=${'#/studio/marca/' + m.id + '/trimestre'}><b>${triTxt(t)}</b><span class="fi-barra"><i class="cre" style=${`width:${Math.round(cre / plan * 100)}%`}></i><i class="lis" style=${`width:${Math.round(lis / plan * 100)}%`}></i></span>
        <span>${lis} de ${plan} aprobadas · ${cre} creadas</span>${xs.filter((x) => x.creadas < x.plan).slice(0, 3).map((x) => html`<em key=${x.c.formato + x.c.red}>faltan ${x.plan - x.creadas} ${formato(x.c.formato).t.toLowerCase()} ${x.c.red !== 'Cualquiera' ? 'en ' + x.c.red : ''}</em>`)}</a>`; })()}
    <div class="sr-cal">
      ${DIAS.map((d) => html`<span key=${d} class="sr-dia-n">${d}</span>`)}
      ${dias.map((d) => { const f = iso(d); const fuera = d.getMonth() !== mm - 1; const del = fuera ? [] : piezas.filter((p) => p.fecha === f);
        return html`<div key=${f} class=${'sr-dia' + (fuera ? ' fuera' : '') + (f === hoy ? ' hoy' : '')}>
          <span class="sr-num">${d.getDate()}</span>${!fuera && html`<button class="sr-mas" aria-label=${'Pieza el ' + fechaCorta(f)} onClick=${() => nueva(f)}>${I('mas')}</button>`}
          ${del.map(chip)}</div>`; })}
    </div>
    <div class="sr-lista">
      ${piezas.length ? piezas.map((p) => html`<a key=${p.id} class="sr-fila" href=${'#/studio/pieza/' + p.id}><b>${fechaCorta(p.fecha)}</b><${ChipRed} red=${p.red} /><span>${p.tema || 'Sin tema'}</span><${ChipEstado} e=${p.estado} /></a>`)
        : html`<p class="pt-vacio">Sin piezas en ${MESES[mm - 1]}.</p>`}
    </div>
    ${sinFecha.length > 0 && html`<section class="pt-panel"><h2 class="pt-h">Sin fecha <span class="num">${sinFecha.length}</span></h2><div class="sr-sinfecha">${sinFecha.map(chip)}</div></section>`}`;
}

function Proponer({ mes, db, enviar, cerrar }) {
  const [n, setN] = useState(8);
  const [ind, setInd] = useState('');
  return html`<section class="pt-panel sr-proponer">
    <h2 class="pt-h">Parrilla de ${mes} con Claude <${Puente} db=${db} /></h2>
    <div class="segmentado" style="align-self:flex-start" role="group" aria-label="Cuántas piezas">${[4, 8, 12, 16].map((x) => html`<button key=${x} aria-pressed=${n === x} onClick=${() => setN(x)}>${x} piezas</button>`)}</div>
    <textarea class="control" rows="2" placeholder="Indicaciones (temas, fechas clave, lanzamientos…)" value=${ind} onInput=${(e) => setInd(e.target.value)}></textarea>
    <div class="sr-acc"><button class="btn prim" onClick=${() => enviar(n, ind.trim())}>${I('enviar')}Pedir propuesta</button><button class="btn sr-sec" onClick=${cerrar}>Cancelar</button></div>
  </section>`;
}
function Puente({ db }) {
  const on = puenteActivo(db);
  return html`<span class=${'sr-puente' + (on ? ' on' : '')} title=${on ? 'El puente de Claude está prendido en la Mac' : 'El puente de Claude está apagado: lo pedido se hace al prenderlo'}>${on ? 'Puente activo' : 'Puente apagado'}</span>`;
}

// ---------- Pieza ----------
export function PiezaVista({ id, ctx }) {
  const { db, yo, toast } = ctx;
  const p = (db.studio_piezas || []).find((x) => x.id === id);
  const input = useRef(null);
  const [subiendo, setSubiendo] = useState(0);
  const [coment, setComent] = useState('');
  const [verRec, setVerRec] = useState(null);
  const [verVersion, setVerVersion] = useState(null);
  const [visor, setVisor] = useState(null);
  const [promptFoto, setPromptFoto] = useState(null);
  const nVersiones = (p?.versiones || []).length;
  useEffect(() => { setVerVersion(null); }, [id, nVersiones]); // al llegar una versión nueva, se muestra esa
  if (!p) return html`<${Cabecera} titulo="Pieza" /><section class="pt-panel"><p class="pt-vacio">Esta pieza ya no existe.</p><a class="btn" href="#/studio/redes">Ver parrilla</a></section>`;
  const m = marcaDe(db, p.marca);
  if (!m) return html`<${Cabecera} titulo="Pieza" /><section class="pt-panel"><p class="pt-vacio">La marca de esta pieza ya no existe.</p></section>`;
  const cambiar = (c) => guardarStudio('studio_piezas', { ...p, ...c }, yo);
  const areaPieza = esSeo(p.formato) ? 'seo' : formato(p.formato).video ? 'video' : 'redes';
  const comentar = (texto, extra = {}) => ({ comentarios: [...(p.comentarios || []), { quien: yo, cuando: new Date().toISOString(), texto, ...extra }] });
  const yoN = nombreDe(db, yo);
  const ruta = '#/studio/pieza/' + p.id;
  const aprobador = m.aprueba;
  const avisarAprobador = (texto) => { if (aprobador && !mismaPersona(aprobador, yo)) avisoStudio(aprobador, texto, ruta); };
  const avisarAutor = (texto) => { if (p.por && !mismaPersona(p.por, yo)) avisoStudio(p.por, texto, ruta); };
  const versiones = p.versiones || [];
  const viVig = versiones.indexOf(versionVigente(p));
  const vi = verVersion !== null && versiones[verVersion] ? verVersion : viVig;
  const v = versiones[vi];
  const recs = (v?.recursos || []).map((rid) => recursoDe(db, rid)).filter(Boolean);
  // A y B lado a lado: la pareja de la versión que se ve.
  const pareja = parejaDe(p, v);
  const laminas = laminasDe(db, v);
  const esCarrusel = laminas.length > 1;
  // Todas las imágenes de todas las versiones, para el visor (de la más nueva a la más vieja).
  const todas = versiones.map((x, i) => ({ x, i })).reverse().flatMap(({ x, i }) => (x.recursos || []).map((rid) => recursoDe(db, rid))
    .filter((r) => r?.archivo && (r.archivo.mime || '').startsWith('image/')).map((r, j, arr) => ({ r, vid: x.id, titulo: `Versión ${i + 1}${x.etiqueta ? ' · opción ' + x.etiqueta : ''}${arr.length > 1 ? ' · lámina ' + (j + 1) : ''}`, etiqueta: (i + 1) + (x.etiqueta || '') })));
  // Desde un carrusel, el visor solo pasa entre sus láminas; «Ver todas» sigue mostrando todas las versiones.
  const abrirLaminas = (r, x = v) => setVisor({ items: laminasDe(db, x).map((y, j, a) => ({ r: y, vid: x.id, titulo: `${p.tema || 'Carrusel'}${x.etiqueta ? ' · opción ' + x.etiqueta : ''} · lámina ${j + 1} de ${a.length}`, etiqueta: String(j + 1) })), i: laminasDe(db, x).findIndex((y) => y.id === r.id) });
  const abrirVisor = (r) => { const k = todas.findIndex((t) => t.r.id === r.id); if (k >= 0) setVisor({ items: todas, i: k }); else setVerRec(r.id); };
  const elegir = (x) => { const n = versiones.indexOf(x) + 1; cambiar({ elegida: x.id, ...comentar(`Eligió la opción ${x.etiqueta || ''} (versión ${n})`, { sistema: true }) }); toast(`Opción ${x.etiqueta || n} elegida`); };
  const redes = [...new Set([...(m.perfiles || []).map((x) => x.red), ...REDES])];
  const limite = LIMITE_COPY[p.red];
  const subir = async (files) => {
    if (!files.length) return;
    setSubiendo(files.length);
    const ids = await subirRecursos(files, m.id, yo, toast, { herramienta: p.motor === 'Diseño propio' ? 'Diseño propio' : p.motor, nota: p.tema || '' }, () => setSubiendo((n) => n - 1));
    if (!ids.length) return;
    cambiar({ versiones: [...versiones, { id: 'v' + (versiones.length + 1), recursos: ids, cuando: new Date().toISOString(), por: yo, motor: p.motor }], elegida: null, ...(p.medicoOk ? { medicoOk: false } : {}), estado: ['idea', 'cambios'].includes(p.estado) ? 'produccion' : p.estado });
    setVerVersion(null);
    toast(`Versión ${versiones.length + 1} lista`);
  };
  const copiarPrompt = async (motor, abrir) => {
    const t = promptPieza(p, m, db, motor);
    try { await navigator.clipboard.writeText(t); toast('Prompt copiado' + (abrir ? ': pégalo en ' + motor : '')); } catch (_) { toast('No se pudo copiar'); }
    if (abrir) window.open(ABRIR[motor], '_blank', 'noopener');
    if (p.estado === 'idea') cambiar({ estado: 'produccion' });
  };
  const aRevision = () => {
    if (esSeo(p.formato)) { if (!tieneContenido(p)) return toast('Todavía no hay contenido'); }
    else {
      if (!versiones.length && p.formato !== 'texto') return toast('Sube al menos una versión');
      if (!p.copy?.trim()) return toast('Falta el copy del post');
    }
    cambiar({ estado: 'revision', ...comentar('Mandó a revisión', { sistema: true }) });
    avisarAprobador(`${yoN} mandó a revisión «${p.tema || 'pieza'}» de ${m.nombre}.`);
    toast('En revisión');
  };
  const aprobar = () => {
    if (m.medico && !p.medicoOk) return toast('Falta el visto bueno del médico');
    cambiar({ elegida: versionVigente(p)?.id || null, estado: 'aprobada', aprobo: yo, aprobada: new Date().toISOString(), ...comentar('Aprobó', { sistema: true }) });
    avisarAutor(`${yoN} aprobó «${p.tema || 'pieza'}».`);
    toast('Aprobada · lista para Metricool');
  };
  const pedirCambios = () => {
    if (!coment.trim()) return toast('Escribe qué cambiar');
    if (encargoVivo(db, p)) return toast('Claude todavía está trabajando en esta pieza');
    const aviso = pedirCambiosA(p, m, coment.trim(), db, yo);
    setComent(''); toast(aviso);
  };
  const enviarComentario = () => { if (!coment.trim()) return; cambiar(comentar(coment.trim())); setComent(''); };
  const borrar = () => { if (!confirm(`¿Borrar la pieza «${p.tema || 'sin tema'}»? Sus archivos se quedan en la Biblioteca.`)) return; quitarStudio('studio_piezas', p.id); location.hash = `#/studio/${areaPieza}/${p.marca}/calendario`; toast('Pieza borrada'); };
  const aprueba = puedeAprobar(m, yo);
  // Fase 4: el aprobador manda la pieza aprobada a Metricool o el blog a WordPress, siempre como BORRADOR (nada se publica solo).
  const encMc = encargoDe(db, (e) => e.pieza === p.id && ['metricool', 'metricool_programar'].includes(e.tipo));
  const [progr, setProgr] = useState(false);
  // Se cortó a medias (Mac apagada): no se repite solo, porque pudo haber quedado programada.
  const mcCorto = encMc?.estado === 'trabajando' && Date.now() - new Date(encMc.empezo || encMc.creado).getTime() > 15 * 60000;
  const mcOcupado = enCurso(encMc) && !mcCorto;
  const enMcProg = p.metricool && p.metricool.borrador === false;
  const mcViejo = enMcProg && (p.metricool.fecha !== p.fecha || p.metricool.hora !== (p.hora || '10:00').slice(0, 5) || p.metricool.copy !== (p.copy || '') || (p.metricool.version || null) !== (versionVigente(p)?.id || null));
  const encWp = encargoDe(db, (e) => e.pieza === p.id && e.tipo === 'wordpress');
  const faltaMedico = m.medico && !p.medicoOk;
  const aMetricool = async () => {
    if (faltaMedico) return toast('Falta el visto bueno del médico');
    if (p.origenCpg) return toast('Es un anuncio del módulo CPG: no va a Metricool');
    if (!p.fecha) return toast('Ponle fecha a la pieza primero');
    if (p.metricool && !confirm('Ya hay un borrador de esta pieza en Metricool. Mandarla otra vez crea otro; el anterior se borra allá a mano. ¿Continuar?')) return;
    toast(await subirAMetricool(p, db, yo) || 'Mandando a tu Metricool como borrador…');
  };
  const aWordpress = () => {
    if (faltaMedico) return toast('Falta el visto bueno del médico');
    guardarStudio('studio_encargos', { tipo: 'wordpress', pieza: p.id, marca: m.id, dominio: m.investigacion?.dominio || '', estado: 'pendiente' }, yo);
    toast(puenteActivo(db) ? 'Subiendo a WordPress como borrador…' : 'En fila: el puente está apagado');
  };
  const enc = encargoDe(db, (e) => e.pieza === p.id && e.tipo !== 'parrilla');
  const esVideo = !!formato(p.formato).video;
  const seo = esSeo(p.formato);
  const [artes, setArtes] = useState(false);
  // Con texto en «Qué cambiar» se corrige la versión que hay; vacío, Claude hace una propuesta nueva desde cero.
  const siEsCambio = () => {
    if (!ind.trim() || !versiones.length) return false;
    if (encargoVivo(db, p)) toast('Claude todavía está trabajando en esta pieza');
    else { toast(pedirCambiosA(p, m, ind.trim(), db, yo)); setInd(''); }
    return true;
  };
  const pedirSeo = () => {
    if (siEsCambio()) return;
    if ((p.formato === 'blog' || p.formato === 'google') && !p.keyword?.trim()) return toast('Escribe la palabra clave');
    guardarStudio('studio_encargos', { tipo: 'seo', pieza: p.id, marca: m.id, prompt: promptSeo(p, m, db), indicaciones: ind.trim(), estado: 'pendiente' }, yo);
    if (['idea', 'cambios'].includes(p.estado)) cambiar({ estado: 'produccion' });
    setInd('');
    toast(puenteActivo(db) ? 'Pedido a Claude' : 'En fila: el puente está apagado');
  };
  const ligadas = (p.artes || []).map((aid) => (db.studio_piezas || []).find((x) => x.id === aid)).filter(Boolean);
  const origen = p.origen && (db.studio_piezas || []).find((x) => x.id === p.origen);
  const tipoV = p.tipoVideo || 'grabado';
  const pedirVideo = (tipo) => {
    if (tipo !== 'guion' && versionVigente(p)?.motor === 'Claude' && siEsCambio()) return;
    if (tipo === 'video_editar' && !p.video_drive) return toast('Pega el enlace de Drive del video');
    guardarStudio('studio_encargos', { tipo, pieza: p.id, marca: m.id, prompt: promptVideo(p, m, db, tipoV), indicaciones: ind.trim(), estado: 'pendiente' }, yo);
    if (['idea', 'cambios'].includes(p.estado)) cambiar({ estado: 'produccion' });
    setInd('');
    toast(puenteActivo(db) ? 'Pedido a Claude' : 'En fila: el puente está apagado');
  };
  const copiarGuion = async (abrir) => {
    if (!p.guion?.trim()) return toast('Primero escribe o pide el guion');
    try { await navigator.clipboard.writeText(p.guion); toast(abrir ? 'Guion copiado: pégalo en HeyGen' : 'Copiado'); } catch (_) { toast('No se pudo copiar'); }
    if (abrir) window.open(ABRIR.HeyGen, '_blank', 'noopener');
  };
  const usaPuente = seo || esVideo || p.motor === 'Claude';
  const [ind, setInd] = useState('');
  const pedirClaude = () => {
    if (siEsCambio()) return;
    guardarStudio('studio_encargos', { tipo: 'pieza', pieza: p.id, marca: m.id, prompt: promptPieza(p, m, db, 'Claude'), indicaciones: ind.trim(), estado: 'pendiente' }, yo);
    if (['idea', 'cambios'].includes(p.estado)) cambiar({ estado: 'produccion' });
    setInd('');
    toast(puenteActivo(db) ? 'Pedido a Claude' : 'En fila: el puente está apagado');
  };
  const pasoI = ESTADOS.findIndex((e) => e.id === p.estado);
  // 22 dic · Foto con IA de la pieza: se ajusta en la misma conversación de Gemini/ChatGPT o se pide una nueva; Claude rediseña encima.
  const [ajusteFoto, setAjusteFoto] = useState('');
  const poses = posesDe(db, m);
  const promptBase = p.foto?.prompt || (p.foto?.escena ? `Fotografía publicitaria realista para redes sociales de «${m.nombre}». Escena: ${p.foto.escena}.${p.foto.persona ? ' La persona principal es ' + ((m.personas || []).find((x) => x.id === p.foto.persona)?.nombre || '') + '; conserva fielmente su rostro.' : ''} Sin texto ni logos; iluminación natural, estilo editorial; deja una zona limpia para el texto.` : '');
  const encargarFoto = (foto, aviso) => {
    guardarStudio('studio_encargos', { tipo: 'pieza', pieza: p.id, marca: m.id, prompt: promptPieza(p, m, db, 'Claude'), indicaciones: ind.trim(), estado: 'pendiente', foto }, yo);
    if (['idea', 'cambios'].includes(p.estado)) cambiar({ estado: 'produccion' });
    setAjusteFoto(''); setInd(''); setPromptFoto(null);
    toast(aviso);
  };
  // modo: false = ajuste en la misma conversación · 'prompt' = foto nueva con el prompt escrito
  const pedirFoto = (modo) => {
    if (!fotosIA(db).listo) return toast('Falta abrir sesión de Gemini o ChatGPT: Studio › Conexiones');
    if (modo === 'prompt') {
      const txt = (promptFoto ?? promptBase).trim();
      if (!txt) return toast('Escribe el prompt de la foto');
      const per = p.foto?.persona || null;
      return encargarFoto({ ...(p.foto || {}), persona: per, prompt: txt, ajuste: '', nueva: true, recurso: null }, 'Generando la foto con tu prompt (~1 min) y luego A y B');
    }
    if (!ajusteFoto.trim()) return toast('Escribe qué cambiar de la foto');
    encargarFoto({ ...p.foto, ajuste: ajusteFoto.trim(), nueva: false }, 'Pedido el ajuste de la foto');
  };
  const usarFotoGaleria = (r) => encargarFoto({ persona: r.persona || p.foto?.persona || null, recurso: r.id, prompt: r.prompt || '', motor: { ChatGPT: 'chatgpt' }[r.herramienta] || 'gemini', chat: r.chat || null },
    'Claude diseña A y B con esa foto');

  return html`<${Cabecera} titulo=${p.tema || 'Pieza sin tema'} sub=${m.nombre + ' · ' + p.red + ' · ' + fechaCorta(p.fecha)}>
      ${p.origenCpg && html`<a class="btn" href=${`#/area/cpg/campanas/${p.origenCpg.plan}/anuncios/${p.origenCpg.anuncio}`}>${I('adelante', 'rot-180')}Anuncio en CPG</a>`}
      <a class="btn" href=${`#/studio/${areaPieza}/${p.marca}`}>${I('adelante', 'rot-180')}${m.nombre}</a>
      <a class="btn" href=${`#/studio/${areaPieza}/${p.marca}/calendario`}>${I('calendario')}Calendario</a><//>
    <ol class="sr-pasos">${ESTADOS.map((e, i) => html`<li key=${e.id} class=${i < pasoI ? 'hecho' : i === pasoI ? 'actual' : ''} data-e=${e.id}>${e.t}</li>`)}</ol>
    <div class="sr-pieza">
      ${seo ? html`<section class="pt-panel sr-vista so-vista">
        <h2 class="pt-h">${{ blog: 'Artículo', meta: 'Variantes del anuncio', google: 'Anuncio de búsqueda', landing: 'Landing page' }[p.formato]}</h2>
        <${ContenidoSeo} p=${p} cambiar=${cambiar} toast=${toast} />
        <div class="sr-motor">
          <button class="btn prim" disabled=${enCurso(enc)} onClick=${pedirSeo}>${I('chat')}${tieneContenido(p) ? 'Otra versión con Claude' : { blog: 'Investigar y escribir', meta: 'Variantes con Claude', google: 'Anuncio con Claude', landing: 'Landing con Claude' }[p.formato]}</button>
          ${tieneContenido(p) && html`<button class="btn" onClick=${() => setArtes(!artes)}>${I('diseno')}Pedir artes</button>`}
        </div>
        ${artes && html`<${PedirArtes} p=${p} m=${m} db=${db} yo=${yo} toast=${toast} cerrar=${() => setArtes(false)} />`}
        ${ligadas.length > 0 && html`<div class="so-ligadas"><b>Artes</b>${ligadas.map((x) => html`<a key=${x.id} class="sr-fila" href=${'#/studio/pieza/' + x.id}><${ChipRed} red=${x.red} /><span>${x.tema}</span><${ChipEstado} e=${x.estado} /></a>`)}</div>`}
        ${!enCurso(enc) && html`<input class="control sr-ind" placeholder=${versiones.length ? 'Qué cambiar de esta versión (vacío = propuesta nueva)' : 'Indicaciones para Claude (opcional)'} value=${ind} onInput=${(e) => setInd(e.target.value)} />`}
        <div class="sr-puente-fila"><${EstadoEncargo} e=${enc} db=${db} /><${Puente} db=${db} /></div>
      </section>` : html`<section class="pt-panel sr-vista">
        <h2 class="pt-h">${pareja ? `Opciones A y B · versiones ${versiones.indexOf(pareja[0]) + 1} y ${versiones.indexOf(pareja[1]) + 1} de ${versiones.length}` : versiones.length ? `Versión ${vi + 1} de ${versiones.length}` : 'Versiones'}
          ${versiones.length > 1 && html`<span class="sr-vers">${versiones.map((x, i) => html`<button key=${x.id} aria-pressed=${i === vi} onClick=${() => setVerVersion(i)} title=${x.etiqueta ? 'Opción ' + x.etiqueta : ''} class=${p.elegida === x.id ? 'elegida' : ''}>${i + 1}${x.etiqueta || ''}</button>`)}</span>`}
          ${todas.length > 1 && html`<button class="st-h-acc" onClick=${() => setVisor({ items: todas, i: 0 })}>${I('cuadricula')}Ver todas (${todas.length})</button>`}
          <button class="st-h-acc" onClick=${() => input.current?.click()}>${I('subir')}Subir versión</button></h2>
        <input ref=${input} type="file" multiple hidden accept="image/*,video/*,application/pdf" onChange=${(e) => { subir([...e.target.files]); e.target.value = ''; }} />
        ${subiendo > 0 && html`<p class="st-subiendo"><i></i>Subiendo ${subiendo}…</p>`}
        ${v?.cambios && html`<p class="cz-sub">Cambios de esta versión: ${v.cambios}</p>`}
        ${pareja && esCarrusel ? html`<${CarruselAB} key=${pareja[0].id + v.id} ver=${v.id} db=${db} p=${p} pareja=${pareja} elegir=${elegir} abrir=${abrirLaminas} />`
          : esCarrusel ? html`<${Carrusel} laminas=${laminas} titulo=${p.tema || 'Carrusel'} abrir=${(r) => abrirLaminas(r)} />
            <p class="st-meta">${v.motor || ''} · ${nombreDe(db, v.por)} · ${new Date(v.cuando).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</p>`
          : pareja ? html`<div class="pz-ab">${pareja.map((x) => { const r0 = recursoDe(db, x.recursos[0]); const n = versiones.indexOf(x) + 1; const es = p.elegida === x.id; return html`<figure key=${x.id} class=${'pz-ab-op' + (es ? ' elegida' : '')}>
            <button class="pz-ab-img" onClick=${() => r0 && abrirVisor(r0)} aria-label=${'Ver opción ' + x.etiqueta}>${r0 && html`<${ImgGrande} r=${r0} alt=${'Opción ' + x.etiqueta} />`}</button>
            <figcaption><b>Opción ${x.etiqueta}${x.motor ? ' · ' + x.motor : ''}</b><small>Versión ${n}${x.recursos.length > 1 ? ' · ' + x.recursos.length + ' láminas' : ''}</small>
              <button class=${'btn' + (es ? ' prim' : '')} onClick=${() => elegir(x)}>${es ? html`${I('check')}Elegida` : 'Elegir esta'}</button></figcaption></figure>`; })}</div>
          <p class="st-meta">${nombreDe(db, pareja[0].por)} · ${new Date(pareja[0].cuando).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} · Clic en una imagen para verla grande; ← → para pasar entre todas.</p>`
          : recs.length ? html`<div class=${'sr-laminas' + (recs.length === 1 ? ' una' : '')}>${recs.map((r, i) => html`<button key=${r.id} class="sr-lamina" onClick=${() => abrirVisor(r)} aria-label=${'Ver ' + r.nombre}>
            ${r.miniatura ? (recs.length === 1 ? html`<${ImgGrande} r=${r} />` : html`<img src=${r.miniatura} alt="" />`) : I((r.archivo?.mime || '').includes('pdf') ? 'documento' : 'archivo')}${recs.length > 1 && html`<em>${i + 1}</em>`}</button>`)}</div>
          <p class="st-meta">${v.motor || ''} · ${nombreDe(db, v.por)} · ${new Date(v.cuando).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</p>`
          : html`<button class="st-soltar grande" onClick=${() => input.current?.click()}>${I('subir')}<span>${esVideo ? 'Sube el video terminado' : 'Sube la imagen, las láminas o el PDF'}</span></button>`}
        ${esVideo ? html`<div class="sr-motor">
          ${tipoV === 'grabado' && html`<button class="btn prim" disabled=${enCurso(enc) || !p.video_drive} title=${p.video_drive ? '' : 'Pega primero el enlace de Drive'} onClick=${() => pedirVideo('video_editar')}>${I('video')}${versiones.length ? 'Otra edición con Claude' : 'Editar con Claude'}</button>`}
          ${tipoV === 'animacion' && html`<button class="btn prim" disabled=${enCurso(enc)} onClick=${() => pedirVideo('video_animar')}>${I('video')}${versiones.length ? 'Otra animación' : 'Animar con Claude'}</button>`}
          ${(tipoV === 'heygen' || tipoV === 'generativa') && html`<button class=${'btn' + (p.guion ? '' : ' prim')} disabled=${enCurso(enc)} onClick=${() => pedirVideo('guion')}>${I('chat')}${tipoV === 'heygen' ? (p.guion ? 'Otro guion' : 'Guion con Claude') : (p.guion ? 'Otros prompts' : 'Prompts con Claude')}</button>`}
          ${tipoV === 'heygen' && html`<button class=${'btn' + (p.guion ? ' prim' : '')} onClick=${() => copiarGuion(true)}>${I('externo')}Guion en HeyGen</button>`}
          ${tipoV === 'generativa' && html`<button class="btn" onClick=${() => copiarGuion(false)}>${I('cadena')}Copiar prompts</button>`}
        </div>` : html`<div class="sr-motor">
          ${p.motor === 'Claude' && html`<button class="btn prim" disabled=${enCurso(enc)} onClick=${pedirClaude}>${I('chat')}${versiones.length ? 'Otra versión con Claude' : 'Pedir a Claude'}</button>
            <button class="btn" onClick=${() => copiarPrompt('Claude', true)}>${I('externo')}Prompt en Claude</button>`}
          ${(p.motor === 'ChatGPT' || p.motor === 'Gemini') && html`<button class="btn prim" onClick=${() => copiarPrompt(p.motor, true)}>${I('externo')}Prompt en ${p.motor}</button>`}
          <button class="btn sr-sec" onClick=${() => copiarPrompt(p.motor === 'Diseño propio' ? 'ChatGPT' : p.motor, false)}>${I('cadena')}Copiar prompt</button>
        </div>`}
        ${usaPuente && !enCurso(enc) && html`<input class="control sr-ind" placeholder=${versiones.length ? 'Qué cambiar de esta versión (vacío = propuesta nueva)' : 'Indicaciones para Claude (opcional)'} value=${ind} onInput=${(e) => setInd(e.target.value)} />`}
        ${!esVideo && p.motor === 'Claude' && html`<div class="pz-foto">
          <b>Foto${p.foto?.motor ? ' con IA · ' + (NOMBRE_MOTOR[p.foto.motor] || p.foto.motor) : ''}${p.foto?.persona ? ' · con ' + ((m.personas || []).find((x) => x.id === p.foto.persona)?.nombre || 'persona') : ''}</b>
          ${!enCurso(enc) && html`<label class="pz-prompt"><span>Prompt de la imagen · edítalo y da Enter para generar otra foto (Shift+Enter = salto de línea)</span>
            <textarea class="control" rows="3" placeholder="Describe la foto: quién, dónde, postura, luz, encuadre…" value=${promptFoto ?? promptBase}
              onInput=${(e) => setPromptFoto(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); pedirFoto('prompt'); } }}></textarea></label>
            ${p.foto && html`<div class="pz-foto-fila"><input class="control" placeholder="O solo un ajuste: más luz, que sonría, otro fondo…" value=${ajusteFoto} onInput=${(e) => setAjusteFoto(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && pedirFoto(false)} />
              <button class="btn" onClick=${() => pedirFoto(false)}>${I('diseno')}Ajustar foto</button></div>`}
            ${poses.length > 0 && html`<div class="pz-galeria"><span>O usa una foto de la galería:</span><div>${poses.slice(0, 12).map((r) => html`<button key=${r.id} class=${p.foto_recurso === r.id ? 'actual' : ''} title=${r.nota || r.nombre} onClick=${() => usarFotoGaleria(r)}><img src=${r.miniatura} alt=${r.nombre} /></button>`)}
              <a class="pz-galeria-mas" href=${`#/studio/marca/${m.id}/galeria`}>Galería</a></div></div>`}`}
          ${/^https:/.test(p.foto?.chat || '') && html`<small class="st-meta"><a href=${p.foto.chat} target="_blank" rel="noopener">Ver la conversación en ${NOMBRE_MOTOR[p.foto.motor] || 'la IA'}</a> (con la misma cuenta). «Otra versión con Claude» reusa la foto actual.</small>`}
        </div>`}
        ${usaPuente && html`<div class="sr-puente-fila"><${EstadoEncargo} e=${enc} db=${db} /><${Puente} db=${db} /></div>`}
        ${origen && html`<p class="st-meta">Arte de <a href=${'#/studio/pieza/' + origen.id}>${origen.tema || 'otra pieza'}</a></p>`}
      </section>`}

      <section class="pt-panel sr-datos">
        <h2 class="pt-h">Pieza</h2>
        <div class="st-campos">
          <label class="ob-campo"><span>Red</span><select class="control" value=${p.red} onChange=${(e) => cambiar({ red: e.target.value })}>${redes.map((r) => html`<option key=${r} value=${r}>${r}</option>`)}</select></label>
          <label class="ob-campo"><span>Formato</span><select class="control" value=${p.formato} onChange=${(e) => cambiar({ formato: e.target.value })}>${FORMATOS.map((f) => html`<option key=${f.id} value=${f.id}>${f.t}</option>`)}</select></label>
          <label class="ob-campo"><span>Fecha</span><input class="control" type="date" value=${p.fecha || ''} onChange=${(e) => cambiar({ fecha: e.target.value || null })} /></label>
          <label class="ob-campo"><span>Hora</span><input class="control" type="time" value=${p.hora || '10:00'} onChange=${(e) => cambiar({ hora: e.target.value })} /></label>
          ${seo ? null : esVideo ? html`<label class="ob-campo"><span>Video</span><select class="control" value=${tipoV} onChange=${(e) => cambiar({ tipoVideo: e.target.value })}>${tiposVideo(db).map((x) => html`<option key=${x.id} value=${x.id}>${x.t}</option>`)}</select></label>`
            : html`<label class="ob-campo"><span>Lo hace</span><select class="control" value=${p.motor} onChange=${(e) => cambiar({ motor: e.target.value })}>${motores(db).map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></label>`}
          ${esVideo && tipoV === 'animacion' && html`<label class="ob-campo"><span>Segundos</span><input class="control" type="number" min="3" max="60" value=${p.duracion || 10} onChange=${(e) => cambiar({ duracion: Math.max(3, Math.min(60, Number(e.target.value) || 10)) })} /></label>`}
        </div>
        ${esVideo && tipoV === 'grabado' && html`<label class="ob-campo"><span>Video original (enlace de Drive)</span><input class="control" type="url" value=${p.video_drive || ''} placeholder="https://drive.google.com/file/d/…" onChange=${(e) => cambiar({ video_drive: e.target.value.trim() })} />
          <small class="st-meta">Compártelo como «Cualquiera con el enlace»; el puente lo baja en la Mac.</small></label>`}
        ${esVideo && (tipoV === 'heygen' || tipoV === 'generativa') && html`<label class="ob-campo"><span>${tipoV === 'heygen' ? 'Guion' : 'Prompts de escenas'}</span>
          <textarea class="control" rows="8" value=${p.guion || ''} onInput=${(e) => { const t = e.target.value; clearTimeout(e.target._g); e.target._g = setTimeout(() => cambiar({ guion: t }), 600); }}></textarea></label>`}
        <label class="ob-campo"><span>Tema</span><input class="control" value=${p.tema} placeholder="De qué trata" onChange=${(e) => cambiar({ tema: e.target.value })} /></label>
        <label class="ob-campo"><span>Idea</span><textarea class="control" rows="3" value=${p.brief} placeholder="Ángulo, datos, referencia" onChange=${(e) => cambiar({ brief: e.target.value })}></textarea></label>
        ${seo && html`<${CamposSeo} p=${p} cambiar=${cambiar} />`}
        <label class="ob-campo"><span>${seo ? 'Texto para compartir' : 'Copy del post'}${limite ? html` <em class=${'sr-cuenta' + ((p.copy || '').length > limite ? ' pasado' : '')}>${(p.copy || '').length} / ${limite}</em>` : ''}</span>
          <textarea class="control" rows="7" value=${p.copy} onInput=${(e) => { const t = e.target.value; clearTimeout(e.target._t); e.target._t = setTimeout(() => cambiar({ copy: t }), 600); }}></textarea></label>
        <p class="st-pie"><button class="btn peligro" onClick=${borrar}>${I('papelera')}Borrar pieza</button></p>
      </section>

      <section class="pt-panel sr-aprob">
        <h2 class="pt-h">Aprobación <${ChipEstado} e=${p.estado} /></h2>
        <p class="st-meta">Aprueba: ${aprobador ? nombreDe(db, aprobador) : 'un administrador'}${m.medico ? ' · con visto bueno del médico' : ''}</p>
        ${m.medico && html`<label class="st-check"><input type="checkbox" checked=${!!p.medicoOk} onChange=${(e) => cambiar({ medicoOk: e.target.checked, ...comentar(e.target.checked ? 'Marcó el visto bueno del médico' : 'Quitó el visto bueno del médico', { sistema: true }) })} /><span>Visto bueno del médico</span></label>`}
        <div class="sr-acc">
          ${['idea', 'produccion', 'cambios'].includes(p.estado) && html`<button class="btn prim" onClick=${aRevision}>${I('enviar')}Mandar a revisión</button>`}
          ${p.estado === 'revision' && aprueba && html`<button class="btn prim" onClick=${aprobar}>${I('check')}Aprobar</button><button class="btn" disabled=${!!encargoVivo(db, p)} onClick=${pedirCambios}>Pedir cambios</button>`}
          ${p.estado === 'revision' && !aprueba && html`<span class="st-meta">Esperando a ${aprobador ? nombreDe(db, aprobador) : 'un administrador'}</span>`}
          ${p.estado === 'aprobada' && aprueba && !enMcProg && !esSeo(p.formato) && !formato(p.formato).perfil && !mcOcupado && html`<button class="btn prim" onClick=${() => (p.fecha ? setProgr(true) : toast('Ponle fecha a la pieza primero'))} title="Tú confirmas y Metricool la publica en su fecha">${I('calendario')}Programar publicación</button>`}
          ${p.estado === 'aprobada' && aprueba && !enMcProg && !esSeo(p.formato) && !formato(p.formato).perfil && !mcOcupado && html`<button class="btn" onClick=${aMetricool} title="Crea un borrador en Metricool con el copy, la fecha y las imágenes. Ahí se revisa y se programa.">${I('enviar')}${p.metricool ? 'Mandar otra vez a Metricool' : 'Mandar a mi Metricool (borrador)'}</button>${!miMetricool(db, yo).ok && html`<a class="btn sr-sec" href="#/studio/conexiones">${miMetricool(db, yo).t}</a>`}`}
          ${p.estado === 'aprobada' && aprueba && p.formato === 'blog' && m.web?.plataforma === 'wordpress' && !enCurso(encWp) && html`<button class="btn" onClick=${aWordpress} title="Se sube como borrador; se publica desde WordPress.">${I('subir')}${p.wordpress ? 'Subir otra vez a WordPress' : 'Subir a WordPress (borrador)'}</button>`}
          ${p.metricool?.url && html`<a class="btn sr-sec" href=${p.metricool.url} target="_blank" rel="noopener">${I('externo')}Ver en Metricool</a>`}
          ${p.wordpress?.editar && html`<a class="btn sr-sec" href=${p.wordpress.editar} target="_blank" rel="noopener">${I('externo')}Abrir borrador en WordPress</a>`}
          ${p.estado === 'aprobada' && html`<button class="btn sr-sec" onClick=${() => cambiar({ estado: 'programada', ...comentar('La marcó programada en Metricool', { sistema: true }) })}>${I('calendario')}Ya la programé en Metricool</button>
            <button class="btn sr-sec" onClick=${() => cambiar({ estado: 'revision' })}>Regresar a revisión</button>`}
          ${p.estado === 'programada' && html`<button class="btn sr-sec" onClick=${() => (!enMcProg || confirm('Esto solo la quita de programada en Studio. En Metricool se publica igual: primero bórrala allá. ¿Ya la borraste?')) && cambiar({ estado: 'aprobada', ...(enMcProg ? { metricool: null } : {}) })}>Quitar de programada</button>`}
        </div>
        ${mcCorto && !enMcProg && html`<p class="cz-aviso">El último envío a Metricool se cortó a medias. Revisa en Metricool si quedó antes de intentarlo otra vez.</p>`}
        ${enMcProg && html`<p class=${mcViejo ? 'cz-aviso' : 'st-meta'}>${mcViejo ? 'La pieza cambió después de programarla, pero Metricool publicará lo anterior. Bórrala allá, usa «Quitar de programada» y prográmala otra vez.' : `Programada en Metricool · ${p.metricool.marca || ''} · ${fechaCorta(p.metricool.fecha)} ${p.metricool.hora}`}</p>`}
        <div class="sr-coments">
          ${(p.comentarios || []).map((c, i) => html`<div key=${i} class=${'sr-com' + (c.sistema ? ' sis' : '') + (c.cambios ? ' cambios' : '')}>
            ${!c.sistema && html`<${Avatar} p=${db.personas.find((x) => x.id === c.quien)} />`}
            <span><b>${nombreDe(db, c.quien)}</b> ${c.texto}<small>${new Date(c.cuando).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span></div>`)}
        </div>
        <div class="sr-comentar"><textarea class="control" rows="2" placeholder=${p.estado === 'revision' && aprueba ? 'Qué cambiar (para «Pedir cambios») o un comentario' : 'Comentario'} value=${coment} onInput=${(e) => setComent(e.target.value)}></textarea>
          <button class="btn" onClick=${enviarComentario} disabled=${!coment.trim()}>Comentar</button></div>
      </section>
    </div>
    ${progr && html`<${HojaProgramar} p=${p} m=${m} db=${db} yo=${yo} toast=${toast} cerrar=${() => setProgr(false)} />`}
    ${verRec && html`<${HojaRecurso} id=${verRec} ctx=${ctx} cerrar=${() => setVerRec(null)} />`}
    ${visor !== null && html`<${Visor} items=${visor.items} inicio=${Math.max(0, visor.i)} cerrar=${() => setVisor(null)}
      acciones=${(it, cerrar) => { const x = versiones.find((y) => y.id === it.vid); return x && html`<button class=${'btn' + (p.elegida === x.id ? ' prim' : '')} onClick=${() => { elegir(x); cerrar(); }}>${p.elegida === x.id ? 'Elegida' : 'Elegir esta'}</button>`; }} />`}`;
}

// ---------- Por aprobar (la bandeja del dueño de la marca) ----------
export function PorAprobar({ ctx }) {
  const { db, yo, toast } = ctx;
  const lista = porAprobarDe(db, yo).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9'));
  const [notas, setNotas] = useState({});
  const accion = (p, aprobar) => {
    const m = marcaDe(db, p.marca);
    const n = (notas[p.id] || '').trim();
    const com = (texto, extra) => [...(p.comentarios || []), { quien: yo, cuando: new Date().toISOString(), texto, ...extra }];
    if (aprobar) {
      if (m?.medico && !p.medicoOk) return toast('Falta el visto bueno del médico');
      guardarStudio('studio_piezas', { ...p, estado: 'aprobada', aprobo: yo, aprobada: new Date().toISOString(), comentarios: com(n ? 'Aprobó: ' + n : 'Aprobó', n ? {} : { sistema: true }) }, yo);
      if (p.por && !mismaPersona(p.por, yo)) avisoStudio(p.por, `${nombreDe(db, yo)} aprobó «${p.tema || 'pieza'}».`, '#/studio/pieza/' + p.id);
      toast('Aprobada');
    } else {
      if (!n) return toast('Escribe qué cambiar');
      guardarStudio('studio_piezas', { ...p, estado: 'cambios', comentarios: com(n, { cambios: true }) }, yo);
      if (p.por && !mismaPersona(p.por, yo)) avisoStudio(p.por, `${nombreDe(db, yo)} pidió cambios en «${p.tema || 'pieza'}»: ${n.slice(0, 80)}`, '#/studio/pieza/' + p.id);
      toast('Cambios pedidos');
    }
    setNotas((x) => ({ ...x, [p.id]: '' }));
  };
  return html`<${Cabecera} titulo="Por aprobar" sub=${lista.length ? `${lista.length} ${lista.length === 1 ? 'pieza' : 'piezas'}` : 'Nada pendiente'} />
    ${lista.length ? html`<div class="sr-bandeja">${lista.map((p) => {
      const m = marcaDe(db, p.marca); const v = ultimaVersion(p);
      const recs = (v?.recursos || []).map((rid) => recursoDe(db, rid)).filter(Boolean);
      return html`<article key=${p.id} class="pt-panel sr-tarj">
        <a class="sr-tarj-img" href=${'#/studio/pieza/' + p.id}>${recs[0]?.miniatura ? html`<img src=${recs[0].miniatura} alt="" />` : I('archivo')}${recs.length > 1 && html`<em>${recs.length} láminas</em>`}</a>
        <div class="sr-tarj-txt">
          <p class="sr-tarj-cab"><${Logo} m=${m} /><b>${m?.nombre}</b><${ChipRed} red=${p.red} /><span>${fechaCorta(p.fecha)}${p.hora ? ' · ' + p.hora : ''}</span></p>
          <h3>${p.tema || 'Sin tema'}</h3>
          <p class="sr-copy">${p.copy}</p>
          ${m?.medico && html`<label class="st-check"><input type="checkbox" checked=${!!p.medicoOk} onChange=${(e) => guardarStudio('studio_piezas', { ...p, medicoOk: e.target.checked }, yo)} /><span>Visto bueno del médico</span></label>`}
          <textarea class="control" rows="2" placeholder="Comentario o qué cambiar" value=${notas[p.id] || ''} onInput=${(e) => setNotas((x) => ({ ...x, [p.id]: e.target.value }))}></textarea>
          <div class="sr-acc"><button class="btn prim" onClick=${() => accion(p, true)}>${I('check')}Aprobar</button><button class="btn" onClick=${() => accion(p, false)}>Pedir cambios</button><a class="btn sr-sec" href=${'#/studio/pieza/' + p.id}>Abrir</a></div>
        </div>
      </article>`;
    })}</div>` : html`<section class="pt-panel"><p class="pt-vacio">No tienes piezas por aprobar.</p></section>`}`;
}
