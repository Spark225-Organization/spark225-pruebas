// Spark Studio · Conexiones (fase 3, 16 dic): Claude en la Mac de cada persona y herramientas que Studio puede usar.
// - Cada Mac con puente deja su latido (studio_encargos, tipo «latido», id puente-latido-<mac>) con su dueño y los conectores que ve.
// - Los interruptores viven en studio_encargos/studio-conexiones ({apagadas:[ids]}): el puente y Studio dejan de usar lo apagado.
// - Conectar una herramienta (Semrush, Higgsfield…) se hace en claude.ai con la cuenta de cada quien: aquí solo se ve y se prende o apaga.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';
import { guardarStudio, esAdmin } from './store.js?v=202612301600';
import { Cabecera } from './studio.js?v=202612301600';
import { miMetricool, misMarcasMc } from './studio-menu.js?v=202612301600';

export const ID_CONEXIONES = 'studio-conexiones';
const SEIS_MIN = 6 * 60000;

// conector: nombre como lo da «claude mcp list» (claude.ai <nombre>). Sin conector = se usa por fuera de Claude.
export const HERRAMIENTAS = [
  { id: 'semrush', t: 'Semrush', hace: 'Palabras clave, competencia y SEO de los blogs', conector: 'Semrush', grupo: 'Investigación' },
  { id: 'pubmed', t: 'PubMed', hace: 'Evidencia médica con cita para contenido de salud', conector: 'PubMed', grupo: 'Investigación' },
  { id: 'consensus', t: 'Consensus', hace: 'Resumen de estudios científicos', conector: 'Consensus', grupo: 'Investigación' },
  { id: 'metricool', t: 'Metricool', hace: 'Lee métricas para reportes y crea borradores de lo aprobado, cada quien con su cuenta (no publica solo)', conector: 'Metricool Social Media Management', grupo: 'Redes' },
  { id: 'metaads', t: 'Meta Ads', hace: 'Lee campañas de Meta para reportes (no cambia nada)', conector: 'MCP Meta Ads', grupo: 'Redes' },
  { id: 'geminiimg', t: 'Fotos con IA (Gemini o ChatGPT)', hace: 'Fotos para las piezas, con las caras de las personas de la marca, usando tu sesión de Gemini o ChatGPT', grupo: 'Imagen y video', local: 'gemini' },
  { id: 'arteia', t: 'Diseños completos con IA', hace: 'La opción B la hace ChatGPT (o Gemini si no hay ChatGPT) con tu sesión; Claude revisa el texto y pone el logo real', grupo: 'Imagen y video', local: 'gemini' },
  { id: 'heygen', t: 'HeyGen', hace: 'Videos con avatar', conector: 'HyperFrames by HeyGen', grupo: 'Imagen y video' },
  { id: 'higgsfield', t: 'Higgsfield', hace: 'Video e imagen con IA generativa', conector: 'Higgsfield', grupo: 'Imagen y video' },
  { id: 'editor', t: 'Editor Spark', hace: 'Corta, subtitula y anima videos grabados en la Mac del puente', grupo: 'Imagen y video', local: true },
  { id: 'gdocs', t: 'Google Docs y Drive', hace: 'Guardar blogs y reportes en Docs', conector: 'Google Docs', grupo: 'Documentos' },
  { id: 'chatgpt', t: 'ChatGPT', hace: 'Opción manual: Studio arma el prompt y tú lo pegas', grupo: 'Otras IA', manual: true },
  { id: 'gemini', t: 'Gemini', hace: 'Opción manual: Studio arma el prompt y tú lo pegas', grupo: 'Otras IA', manual: true },
];

export const apagadas = (db) => (db.studio_encargos || []).find((e) => e.id === ID_CONEXIONES)?.apagadas || [];
export const herramientaActiva = (db, id) => !apagadas(db).includes(id);
export const latidos = (db) => (db.studio_encargos || []).filter((e) => e.tipo === 'latido');
const vivo = (l) => l.estado === 'activo' && Date.now() - new Date(l.cuando).getTime() < SEIS_MIN;
// 22 dic · Fotos con IA: cada Mac dice si tiene sesión de Gemini/ChatGPT en su navegador del puente (iaweb) o la llave de la API (gemini).
export const fotosIA = (db) => {
  const v = latidos(db).filter(vivo);
  const motores = [];
  if (v.some((l) => l.iaweb?.chatgpt)) motores.push('chatgpt');
  if (v.some((l) => l.iaweb?.gemini)) motores.push('gemini');
  if (!motores.includes('gemini') && v.some((l) => l.gemini)) motores.push('api');
  return { listo: motores.length > 0 && herramientaActiva(db, 'geminiimg'), motores };
};
export const NOMBRE_MOTOR = { gemini: 'Gemini', chatgpt: 'ChatGPT', api: 'Gemini (API)' };
const hace = (iso) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 2 ? 'hace un momento' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`;
};
const comando = (yo) => `/bin/bash -c "$(curl -fsSL https://pruebas.spark225.com/equipo/puente/instalar.sh)" -- ${yo}`;

export function Conexiones({ ctx }) {
  const { db, yo, toast } = ctx;
  const admin = esAdmin(yo);
  const persona = (id) => (db.personas || []).find((p) => p.id === id);
  const lats = latidos(db).sort((a, b) => (b.cuando || '').localeCompare(a.cuando || ''));
  const mia = lats.find((l) => l.para === yo || l.cuenta === yo);
  const off = apagadas(db);
  const [abierto, setAbierto] = useState(!mia);
  // Qué ve cada conector en las Macs prendidas: autorizado en alguna, visto pero sin autorizar, o no aparece.
  const vistos = {};
  lats.filter(vivo).forEach((l) => (l.conectores || []).forEach((c) => { vistos[c.nombre] = vistos[c.nombre] || c.ok; }));

  const alternar = (h) => {
    if (!admin) return toast('Solo un administrador prende o apaga herramientas');
    const nuevas = off.includes(h.id) ? off.filter((x) => x !== h.id) : [...off, h.id];
    guardarStudio('studio_encargos', { id: ID_CONEXIONES, tipo: 'conexiones', apagadas: nuevas }, yo);
    toast(`${h.t} ${nuevas.includes(h.id) ? 'apagada: Studio deja de usarla' : 'prendida'}`);
  };
  const abrirSesion = (servicio) => {
    if (!mia || !vivo(mia)) return toast('Tu Mac tiene que estar prendida con el puente');
    if (servicio === 'chatgpt' && parseFloat(mia.version) < 3.2) { setAbierto(true); return toast('Tu Mac necesita actualizarse: copia el comando de arriba y pégalo en Terminal (ya no pide tu contraseña)'); }
    if (!('iaweb' in mia) || mia.iaweb === null) return toast('Tu Mac necesita el puente nuevo: corre otra vez el comando de «Reinstalar»');
    guardarStudio('studio_encargos', { tipo: 'sesion_ia', servicio: servicio || null, para: yo, estado: 'pendiente' }, yo);
    toast(servicio === 'chatgpt' ? 'En un momento se abre tu navegador: entra con tu cuenta de ChatGPT y autoriza' : 'En unos segundos se abre Chrome en tu Mac: entra y ciérralo con Cmd + Q');
  };
  const mc = miMetricool(db, yo);
  const mcMarcas = misMarcasMc(db, yo);
  const mcEnc = (db.studio_encargos || []).filter((e) => e.tipo === 'metricool_marcas' && e.por === yo).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
  const mcBusca = ['pendiente', 'trabajando'].includes(mcEnc?.estado);
  const comprobarMc = () => {
    if (!['ok', 'falta'].includes(mc.e)) return toast(mc.t);
    if (parseFloat(mc.l.version) < 3.4) { setAbierto(true); return toast('Tu Mac necesita actualizarse: copia el comando de arriba y pégalo en Terminal'); }
    guardarStudio('studio_encargos', { tipo: 'metricool_marcas', para: yo, estado: 'pendiente' }, yo);
    toast('Revisando tu Metricool…');
  };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(comando(yo)); toast('Comando copiado: pégalo en Terminal'); } catch { toast('Selecciona el comando y cópialo'); }
  };

  const estadoDe = (h) => {
    if (off.includes(h.id)) return { c: 'off', t: 'Apagada' };
    if (h.manual) return { c: 'ok', t: 'Manual' };
    if (h.local === 'gemini') { const f = fotosIA(db); return f.motores.length ? { c: 'ok', t: f.motores.map((x) => NOMBRE_MOTOR[x]).join(' y ') } : { c: 'falta', t: 'Falta abrir sesión' }; }
    if (h.local) return { c: lats.some(vivo) ? 'ok' : 'gris', t: lats.some(vivo) ? 'En la Mac del puente' : 'Sin Mac prendida' };
    if (!(h.conector in vistos)) return { c: 'gris', t: lats.some(vivo) ? 'No está en Claude' : 'Sin Mac prendida' };
    return vistos[h.conector] ? { c: 'ok', t: 'Conectada' } : { c: 'falta', t: 'Falta autorizar' };
  };
  const grupos = [...new Set(HERRAMIENTAS.map((h) => h.grupo))];

  return html`<${Cabecera} titulo="Conexiones" sub="Claude en tu Mac y las herramientas que usa Studio" />
    <section class="pt-panel cx-panel">
      <div class="cx-tit"><h2>Claude en las Macs del equipo</h2><span class="st-meta">Cada Mac conectada trabaja primero lo que pide su dueño; si está apagada, lo toma otra.</span></div>
      ${lats.length === 0 && html`<p class="st-meta">Todavía no hay ninguna Mac conectada.</p>`}
      <ul class="cx-macs">${lats.map((l) => {
        const v = vivo(l);
        return html`<li key=${l.id} class=${'cx-mac' + (v ? ' vivo' : '')}>
          <span class="cx-punto"></span>
          <div><b>${persona(l.para)?.corto || persona(l.para)?.nombre || 'Sin dueño'}</b><small>${l.maquina || 'Mac'} · puente ${l.version || '¿?'}${l.principal ? ' · principal (reportes del mes)' : ''}</small></div>
          <em>${v ? 'Activa' : 'Apagada · ' + hace(l.cuando)}</em>
        </li>`;
      })}</ul>
      ${mia && !abierto
        ? html`<button class="btn sr-sec" onClick=${() => setAbierto(true)}>${I('ajustes')}Reinstalar o conectar otra Mac</button>`
        : html`<div class="cx-conectar">
          <h3>${mia ? 'Conectar otra Mac o reinstalar' : 'Conecta tu Mac'}</h3>
          <p class="st-meta">Necesitas una Mac y una cuenta de Claude (Pro o Max). Toma unos 3 minutos y solo se hace una vez.</p>
          <ol class="cx-pasos">
            <li><b>Copia este comando</b>
              <div class="cx-cmd"><code>${comando(yo)}</code><button class="btn prim" onClick=${copiar}>${I('enlace')}Copiar</button></div></li>
            <li><b>Abre Terminal</b> (Cmd + Espacio, escribe «Terminal», Enter), pega el comando y presiona Enter.</li>
            <li><b>Sigue lo que te pida:</b> si no tienes Claude, lo instala y te pide entrar con tu cuenta; luego te pide tu correo y contraseña del Portal. Las contraseñas las escribes tú y la sesión queda guardada en el Llavero de tu Mac.</li>
            <li><b>Listo:</b> tu Mac aparece arriba como «Activa». Trabaja sola cada vez que la prendas; no tienes que abrir nada.</li>
          </ol>
          ${mia && html`<button class="btn sr-sec" onClick=${() => setAbierto(false)}>Cerrar</button>`}
        </div>`}
    </section>

    <section class="pt-panel cx-panel">
      <div class="cx-tit"><h2>ChatGPT y Gemini en tu Mac</h2><span class="st-meta">Studio usa tu propia cuenta de ChatGPT o Gemini, sin pagar API: hacen las fotos y la opción B de cada diseño. Después de iniciar sesión, se maneja solo.</span></div>
      ${mia
        ? html`<div class="cx-ia">
            ${['chatgpt', 'gemini'].map((s) => {
              const ok = mia.iaweb?.[s];
              return html`<div key=${s} class="cx-ia-srv"><b>${NOMBRE_MOTOR[s]}</b>${ok ? html`<span class="cx-estado ok">Conectado</span>`
                : html`<button class="btn prim" onClick=${() => abrirSesion(s)}>${I('enlace')}Conectar ${NOMBRE_MOTOR[s]}</button>`}</div>`;
            })}
            <p class="st-meta"><b>ChatGPT</b> (plan de pago): se abre tu navegador, entras y autorizas; usa Codex, la herramienta oficial de OpenAI, y se instala sola si falta. <b>Gemini</b>: se abre un Chrome aparte, entras y lo cierras con <b>Cmd + Q</b>. En un minuto dice «Conectado». Con uno basta; si tienes los dos, ChatGPT va primero.</p>
            ${mia.iaweb?.gemini && html`<button class="btn sr-sec" onClick=${() => abrirSesion('gemini')}>¿Gemini te pide verificar o entrar otra vez? Abrir la ventana</button>`}
          </div>`
        : html`<p class="st-meta">Primero conecta tu Mac (arriba).</p>`}
    </section>

    <section class="pt-panel cx-panel">
      <div class="cx-tit"><h2>Tu Metricool</h2><span class=${'cx-estado ' + (mc.ok ? 'ok' : 'falta')}>${mc.ok ? 'Conectado' : mc.t}</span></div>
      <p class="st-meta">Lo que mandas sale con <b>tu</b> cuenta de Metricool, desde tu Mac. Studio nunca usa la cuenta de otra persona ni ve tu contraseña.</p>
      <ol class="cx-pasos">
        <li><b>Conecta tu Mac</b> (arriba).</li>
        <li><b>Autoriza Metricool en Claude:</b> entra con la misma cuenta de Claude de tu Mac, busca Metricool, inicia sesión con tu cuenta y acepta. <a href="https://claude.ai/settings/connectors" target="_blank" rel="noopener">Abrir claude.ai</a></li>
        <li><b>Comprueba la conexión</b> y Studio trae las marcas que manejas. <button class="btn prim" disabled=${mcBusca} onClick=${comprobarMc}>${mcBusca ? 'Revisando…' : mcMarcas ? 'Actualizar mis marcas' : 'Comprobar mi Metricool'}</button></li>
        <li><b>Elige qué marca es cada cliente</b> en su ficha, en «Sitio y reportes».</li>
      </ol>
      ${mcEnc?.estado === 'error' && html`<p class="cz-aviso">No se pudo: ${mcEnc.error}</p>`}
      ${mcMarcas && html`<ul class="cx-lista">${mcMarcas.map((x) => html`<li key=${x.id} class="cx-herr"><div><b>${x.nombre}</b><small>${x.redes?.length ? x.redes.join(', ') : 'Sin redes conectadas en Metricool'}</small></div></li>`)}</ul>`}
    </section>

    <section class="pt-panel cx-panel">
      <div class="cx-tit"><h2>Herramientas</h2><span class="st-meta">${admin ? 'Apaga lo que no quieran usar y Studio deja de pedirlo.' : 'Solo un administrador puede prenderlas o apagarlas.'} Para conectar una nueva, autorízala en claude.ai con la cuenta de la Mac del puente.</span></div>
      ${grupos.map((g) => html`<div key=${g} class="cx-grupo"><p class="ml-etq">${g}</p>
        <ul class="cx-lista">${HERRAMIENTAS.filter((h) => h.grupo === g).map((h) => {
          const e = estadoDe(h);
          const on = !off.includes(h.id);
          return html`<li key=${h.id} class="cx-herr">
            <div><b>${h.t}</b><small>${h.hace}</small></div>
            <span class=${'cx-estado ' + e.c}>${e.t}</span>
            ${(e.c === 'falta' || e.c === 'gris') && h.conector && !off.includes(h.id) && html`<a class="btn sr-sec" href="https://claude.ai/settings/connectors" target="_blank" rel="noopener">Conectar en claude.ai</a>`}
            <button class=${'cx-switch' + (on ? ' on' : '')} role="switch" aria-checked=${on ? 'true' : 'false'} aria-label=${(on ? 'Apagar ' : 'Prender ') + h.t} disabled=${!admin} onClick=${() => alternar(h)}><i></i></button>
          </li>`;
        })}</ul></div>`)}
      <p class="st-meta cx-nota">Las contraseñas y llaves de cada herramienta nunca pasan por el Portal: se autorizan en claude.ai o quedan en el Llavero de cada Mac.</p>
    </section>`;
}
