// Spark Studio · bloque B · Ficha del cliente (16 dic 2026): feeling de marca y plan de marca.
// Es la base de la que Spark Studio saca todo: va en el kit de marca de cada prompt y del puente.
// «Llenar con Claude» pide al puente una propuesta (sitio web + Semrush); se revisa y se aplica, nunca se sobreescribe sola.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111700';
import { guardarMarca, guardarStudio } from './store.js?v=202612111700';

export const ARQUETIPOS = ['Cuidador', 'Sabio', 'Héroe', 'Creador', 'Explorador', 'Gobernante', 'Inocente', 'Mago', 'Amante', 'Bufón', 'Rebelde', 'Persona común'];
const lineas = (t) => (t || '').split('\n').map((x) => x.trim()).filter(Boolean);

// Texto de la ficha para el kit de marca (lo leen Claude, ChatGPT, Gemini y el puente).
export function kitFicha(m) {
  const f = m.feeling || {};
  const p = m.plan || {};
  const l = [];
  if (f.personalidad) l.push('PERSONALIDAD: ' + f.personalidad);
  if (f.arquetipo) l.push('ARQUETIPO: ' + f.arquetipo);
  if (f.emociones) l.push('CÓMO DEBE SENTIRSE LA GENTE: ' + f.emociones);
  if (f.si) l.push('PALABRAS Y EXPRESIONES QUE SÍ: ' + f.si);
  if (f.no) l.push('PALABRAS Y EXPRESIONES QUE NO: ' + f.no);
  if (f.visual) l.push('ESTILO VISUAL: ' + f.visual);
  if (f.referencias) l.push('REFERENCIAS: ' + f.referencias);
  if (f.diferenciador) l.push('DIFERENCIADOR: ' + f.diferenciador);
  if (p.propuesta) l.push('PROPUESTA DE VALOR: ' + p.propuesta);
  if (lineas(p.objetivos).length) l.push('OBJETIVOS: ' + lineas(p.objetivos).join(' · '));
  if ((p.pilares || []).length) l.push('PILARES DE CONTENIDO: ' + p.pilares.map((x) => `${x.nombre}${x.pct ? ` (${x.pct} %)` : ''}${x.desc ? ': ' + x.desc : ''}`).join(' · '));
  if (lineas(p.mensajes).length) l.push('MENSAJES CLAVE: ' + lineas(p.mensajes).join(' · '));
  if (m.investigacion?.competidores) l.push('COMPETIDORES: ' + m.investigacion.competidores);
  return l.join('\n');
}

// Pestañas de la ficha. Las de los bloques C y E se muestran como próximas.
export const PESTANAS = [
  { id: 'identidad', t: 'Identidad' }, { id: 'feeling', t: 'Feeling de marca' }, { id: 'plan', t: 'Plan de marca' },
  { id: 'trimestre', t: 'Plan trimestral', proximo: true }, { id: 'calendario', t: 'Calendario', proximo: true }, { id: 'seo', t: 'SEO', proximo: true },
];

const campo = (obj, k, etq, ph, cambiar, filas = 3) => html`<label class="ob-campo"><span>${etq}</span>
  <textarea class="control" rows=${filas} placeholder=${ph} value=${obj[k] || ''} onChange=${(e) => cambiar({ [k]: e.target.value })}></textarea></label>`;

export function FeelingMarca({ m, yo }) {
  const f = m.feeling || {};
  const cf = (c) => guardarMarca({ ...m, feeling: { ...f, ...c } }, yo);
  const cm = (c) => guardarMarca({ ...m, ...c }, yo);
  return html`<div class="st-editor">
    <section class="pt-panel st-ancho"><h2 class="pt-h">Personalidad</h2>
      <div class="st-campos tres">
        ${campo(f, 'personalidad', 'Rasgos (3 a 5)', 'Cercana, experta, optimista…', cf)}
        <label class="ob-campo"><span>Arquetipo</span><select class="control" value=${f.arquetipo || ''} onChange=${(e) => cf({ arquetipo: e.target.value })}>
          <option value="">— Sin definir —</option>${ARQUETIPOS.map((a) => html`<option key=${a} value=${a}>${a}</option>`)}</select></label>
        ${campo(f, 'emociones', 'Cómo debe sentirse la gente', 'Tranquila, acompañada, con ganas de actuar…', cf)}
      </div></section>
    <section class="pt-panel st-ancho"><h2 class="pt-h">Voz</h2>
      <div class="st-campos tres">
        ${campo(m, 'tono', 'Tono', 'Cómo habla la marca', cm, 4)}
        ${campo(f, 'si', 'Palabras y expresiones que sí', 'Una por renglón o separadas por coma', cf, 4)}
        ${campo(f, 'no', 'Palabras y expresiones que no', 'Lo que nunca diría', cf, 4)}
      </div>
      ${campo(m, 'reglas', 'Reglas', 'Reglas legales, de marca o del cliente (p. ej. COFEPRIS)', cm, 2)}</section>
    <section class="pt-panel st-ancho"><h2 class="pt-h">Estilo</h2>
      <div class="st-campos tres">
        ${campo(f, 'visual', 'Estilo visual', 'Fotografía real, ilustración, minimalista, colores…', cf)}
        ${campo(f, 'referencias', 'Referencias', 'Marcas o cuentas que inspiran (y por qué)', cf)}
        ${campo(f, 'diferenciador', 'Qué la hace distinta', 'Lo que solo esta marca puede decir', cf)}
      </div></section>
  </div>`;
}

export function PlanMarca({ m, yo }) {
  const p = m.plan || {};
  const cp = (c) => guardarMarca({ ...m, plan: { ...p, ...c } }, yo);
  const cm = (c) => guardarMarca({ ...m, ...c }, yo);
  const pilares = p.pilares || [];
  const ponPilar = (i, c) => cp({ pilares: pilares.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const suma = pilares.reduce((s, x) => s + (Number(x.pct) || 0), 0);
  const inv = m.investigacion || {};
  return html`<div class="st-editor">
    <section class="pt-panel st-ancho"><h2 class="pt-h">Rumbo</h2>
      <div class="st-campos tres">
        ${campo(p, 'propuesta', 'Propuesta de valor', 'Qué promete la marca y a quién', cp, 4)}
        ${campo(p, 'objetivos', 'Objetivos del año', 'Uno por renglón (p. ej. 30 citas al mes desde redes)', cp, 4)}
        ${campo(m, 'publicos', 'Públicos', 'A quién le habla, con qué necesidad', cm, 4)}
      </div></section>
    <section class="pt-panel st-ancho"><h2 class="pt-h">Pilares de contenido <span class=${'num' + (pilares.length && suma !== 100 ? ' fi-mal' : '')}>${pilares.length ? suma + ' %' : 0}</span>
      <button class="st-h-acc" onClick=${() => cp({ pilares: [...pilares, { nombre: '', desc: '', pct: '' }] })}>${I('mas')}Pilar</button></h2>
      ${pilares.length ? html`<div class="fi-pilares">
        <div class="fi-pilar fi-pilar-cab"><span>Pilar</span><span>De qué habla</span><span>%</span><span></span></div>
        ${pilares.map((x, i) => html`<div key=${i} class="fi-pilar">
          <input class="control" placeholder="p. ej. Educación" value=${x.nombre} onChange=${(e) => ponPilar(i, { nombre: e.target.value })} />
          <input class="control" placeholder="Temas y enfoque" value=${x.desc} onChange=${(e) => ponPilar(i, { desc: e.target.value })} />
          <input class="control" type="number" min="0" max="100" placeholder="%" value=${x.pct} onChange=${(e) => ponPilar(i, { pct: e.target.value })} />
          <button class="icon-btn" aria-label="Quitar pilar" onClick=${() => cp({ pilares: pilares.filter((_, j) => j !== i) })}>${I('x')}</button></div>`)}
        ${suma !== 100 && html`<p class="st-meta">Los porcentajes suman ${suma} %: idealmente 100 %, porque así se reparte el plan trimestral.</p>`}</div>`
        : html`<p class="pt-vacio">Los pilares son los temas fijos de la marca; el plan trimestral reparte las piezas entre ellos.</p>`}</section>
    <section class="pt-panel st-ancho"><h2 class="pt-h">Mensajes y mercado</h2>
      <div class="st-campos tres">
        ${campo(p, 'mensajes', 'Mensajes clave', 'Uno por renglón', cp, 4)}
        <label class="ob-campo"><span>Sitio web</span><input class="control" placeholder="ejemplo.com" value=${inv.dominio || ''} onChange=${(e) => cm({ investigacion: { ...inv, dominio: e.target.value.trim() } })} /></label>
        <label class="ob-campo"><span>Competidores</span><textarea class="control" rows="4" placeholder="Sitios o nombres, separados por coma" value=${inv.competidores || ''} onChange=${(e) => cm({ investigacion: { ...inv, competidores: e.target.value } })}></textarea></label>
      </div></section>
  </div>`;
}

// «Llenar con Claude»: encargo «ficha» para el puente, con la propuesta guardada aparte para revisarla.
export function LlenarClaude({ m, yo, toast, activo, cerrar }) {
  const inv = m.investigacion || {};
  const [sitio, setSitio] = useState(inv.dominio || '');
  const [ind, setInd] = useState('');
  const pedir = () => {
    if (sitio.trim() && sitio.trim() !== inv.dominio) guardarMarca({ ...m, investigacion: { ...inv, dominio: sitio.trim() } }, yo);
    guardarStudio('studio_encargos', { tipo: 'ficha', marca: m.id, sitio: sitio.trim(), indicaciones: ind.trim(), estado: 'pendiente' }, yo);
    toast(activo ? 'Pedido a Claude' : 'En fila: el puente está apagado');
    cerrar();
  };
  return html`<section class="pt-panel"><h2 class="pt-h">Llenar la ficha con Claude</h2>
    <p class="st-meta">Claude revisa el sitio y Semrush, y propone feeling y plan de marca. Tú decides qué aplicar; nada se cambia solo.</p>
    <div class="st-campos"><label class="ob-campo"><span>Sitio web o red principal</span><input class="control" placeholder="ejemplo.com o instagram.com/marca" value=${sitio} onInput=${(e) => setSitio(e.target.value)} /></label>
      <label class="ob-campo"><span>Qué sabes del cliente (opcional)</span><textarea class="control" rows="2" placeholder="Lo que dijeron en la junta, objetivos, lo que no les gusta…" value=${ind} onInput=${(e) => setInd(e.target.value)}></textarea></label></div>
    <div class="sr-acc"><button class="btn prim" onClick=${pedir}>${I('enviar')}Pedir a Claude</button><button class="btn sr-sec" onClick=${cerrar}>Cancelar</button></div>
  </section>`;
}

// Propuesta de Claude: aplicar todo, solo lo vacío, o descartar.
export function Propuesta({ m, yo, toast }) {
  const pr = m.propuestaFicha;
  if (!pr?.datos) return null;
  const d = pr.datos;
  const vacio = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
  const aplicar = (soloVacios) => {
    const mezcla = (actual = {}, nuevo = {}) => { const r = { ...actual }; for (const [k, v] of Object.entries(nuevo || {})) if (!vacio(v) && (!soloVacios || vacio(actual[k]))) r[k] = v; return r; };
    const top = {};
    for (const k of ['tono', 'reglas', 'publicos']) if (!vacio(d[k]) && (!soloVacios || vacio(m[k]))) top[k] = d[k];
    guardarMarca({ ...m, ...top, feeling: mezcla(m.feeling, d.feeling), plan: mezcla(m.plan, d.plan), propuestaFicha: null }, yo);
    toast(soloVacios ? 'Se llenó lo que faltaba' : 'Propuesta aplicada');
  };
  return html`<section class="pt-panel fi-propuesta">
    <h2 class="pt-h">${I('chat')}Claude propuso la ficha <span class="st-meta">${new Date(pr.cuando).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</span></h2>
    ${pr.resumen && html`<p>${pr.resumen}</p>`}
    <ul class="fi-prop-lista">
      ${d.feeling?.personalidad && html`<li><b>Personalidad:</b> ${d.feeling.personalidad}</li>`}
      ${d.feeling?.arquetipo && html`<li><b>Arquetipo:</b> ${d.feeling.arquetipo}</li>`}
      ${d.plan?.propuesta && html`<li><b>Propuesta de valor:</b> ${d.plan.propuesta}</li>`}
      ${(d.plan?.pilares || []).length > 0 && html`<li><b>Pilares:</b> ${d.plan.pilares.map((x) => `${x.nombre} (${x.pct} %)`).join(' · ')}</li>`}
    </ul>
    ${(pr.fuentes || []).length > 0 && html`<p class="st-meta">Fuentes: ${pr.fuentes.join(' · ')}</p>`}
    <div class="sr-acc"><button class="btn prim" onClick=${() => aplicar(true)}>${I('check')}Llenar solo lo vacío</button>
      <button class="btn" onClick=${() => { if (confirm('¿Reemplazar lo que ya está escrito con la propuesta de Claude?')) aplicar(false); }}>Aplicar todo</button>
      <button class="btn sr-sec" onClick=${() => guardarMarca({ ...m, propuestaFicha: null }, yo)}>Descartar</button></div>
  </section>`;
}
