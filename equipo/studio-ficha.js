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
  const tri = kitTrimestre(m);
  if (tri) l.push(tri);
  return l.join('\n');
}

// Pestañas de la ficha. Las de los bloques C y E se muestran como próximas.
export const PESTANAS = [
  { id: 'resumen', t: 'Resumen' }, { id: 'identidad', t: 'Identidad' }, { id: 'feeling', t: 'Feeling de marca' }, { id: 'plan', t: 'Plan de marca' },
  { id: 'trimestre', t: 'Plan trimestral' }, { id: 'calendario', t: 'Calendario' }, { id: 'seo', t: 'SEO' }, { id: 'personas', t: 'Personas y automático' }, { id: 'galeria', t: 'Galería' }, { id: 'sitio', t: 'Sitio y reportes' },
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

// ---------- Bloque C · Plan trimestral (16 dic 2026) ----------
// m.trimestres['2027-T1'] = { cuotas: [{ red, formato, cantidad, pilar }], metas: [{ t, meta }], fechas: [{ fecha, t }], notas }
// «Hecho» se cuenta con las piezas del cliente cuya fecha cae en el trimestre (creadas y aprobadas o programadas).
export const triDe = (fecha) => { const d = fecha ? new Date(fecha + 'T12:00') : new Date(); return `${d.getFullYear()}-T${Math.floor(d.getMonth() / 3) + 1}`; };
export const rangoTri = (t) => { const [y, q] = t.split('-T').map(Number); const ini = `${y}-${String((q - 1) * 3 + 1).padStart(2, '0')}`; const fin = `${y}-${String(q * 3).padStart(2, '0')}`; return [ini, fin]; };
const moverTri = (t, d) => { const [y, q] = t.split('-T').map(Number); const n = (y * 4 + q - 1) + d; return `${Math.floor(n / 4)}-T${(n % 4) + 1}`; };
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const triTxt = (t) => { const [y, q] = t.split('-T').map(Number); return `T${q} ${y} · ${MESES_C[(q - 1) * 3]}–${MESES_C[q * 3 - 1]}`; };
const enTri = (p, t) => { const [ini, fin] = rangoTri(t); const mes = (p.fecha || '').slice(0, 7); return !!mes && mes >= ini && mes <= fin; };
const LISTAS = ['aprobada', 'programada'];
// Piezas que cumplen una cuota (mismo formato; misma red salvo que la cuota diga «Cualquiera»).
export const deCuota = (piezas, c) => piezas.filter((p) => p.formato === c.formato && (!c.red || c.red === 'Cualquiera' || p.red === c.red) && (!c.pilar || !p.pilar || p.pilar === c.pilar));
export function avanceTri(db, m, t) {
  const tri = (m.trimestres || {})[t];
  const piezas = (db.studio_piezas || []).filter((p) => p.marca === m.id && enTri(p, t));
  return (tri?.cuotas || []).map((c) => { const ps = deCuota(piezas, c); return { c, plan: Number(c.cantidad) || 0, creadas: ps.length, listas: ps.filter((p) => LISTAS.includes(p.estado)).length }; });
}

function Barra({ plan, creadas, listas }) {
  const pct = (n) => (plan ? Math.min(100, Math.round((n / plan) * 100)) : 0);
  return html`<span class="fi-barra" title=${`${listas} listas · ${creadas} creadas · ${plan} planeadas`}><i class="cre" style=${`width:${pct(creadas)}%`}></i><i class="lis" style=${`width:${pct(listas)}%`}></i></span>`;
}

export function PlanTrimestral({ m, yo, db, formatos, redes, area, activo, toast }) {
  const [t, setT] = useState(triDe());
  const todos = m.trimestres || {};
  const tri = todos[t] || { cuotas: [], metas: [], fechas: [], notas: '' };
  const ct = (c) => guardarMarca({ ...m, trimestres: { ...todos, [t]: { ...tri, ...c } } }, yo);
  const cuotas = tri.cuotas || [];
  const ponCuota = (i, c) => ct({ cuotas: cuotas.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const lista = (k) => tri[k] || [];
  const ponEn = (k, i, c) => ct({ [k]: lista(k).map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const av = avanceTri(db, m, t);
  const pilares = (m.plan?.pilares || []).map((x) => x.nombre).filter(Boolean);
  const anterior = todos[moverTri(t, -1)];
  const porArea = ['redes', 'video', 'seo'].map((a) => { const xs = av.filter((x) => area(x.c.formato) === a); return [a, xs.reduce((s, x) => s + x.plan, 0), xs.reduce((s, x) => s + Math.min(x.creadas, x.plan), 0), xs.reduce((s, x) => s + Math.min(x.listas, x.plan), 0)]; }).filter(([, p]) => p);
  const nombreArea = { redes: 'Redes', video: 'Video', seo: 'SEO y anuncios' };
  // Bloque D: Claude reparte lo que falta del trimestre en el calendario (propuesta; se acepta aquí).
  const faltan = av.reduce((s, x) => s + Math.max(0, x.plan - x.creadas), 0);
  const enc = (db.studio_encargos || []).filter((e) => e.tipo === 'trimestre' && e.marca === m.id).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
  const enCurso = enc && (enc.estado === 'pendiente' || enc.estado === 'trabajando');
  const repartir = () => {
    guardarStudio('studio_encargos', { tipo: 'trimestre', marca: m.id, trimestre: t, estado: 'pendiente' }, yo);
    toast(activo ? 'Pedido a Claude' : 'En fila: el puente está apagado');
  };
  const prop = m.propuestaTri?.trimestre === t ? m.propuestaTri : null;
  return html`<div class="st-editor">
    ${prop && html`<${PropuestaTri} m=${m} yo=${yo} prop=${prop} formatos=${formatos} toast=${toast} />`}
    ${enCurso && html`<p class="sr-encargo st-ancho"><i></i>${enc.estado === 'trabajando' ? 'Claude está repartiendo el trimestre… (1 a 3 minutos)' : activo ? 'En fila para Claude…' : 'En fila: se hará cuando la Mac del puente esté prendida'}</p>`}
    ${enc?.estado === 'error' && enc.trimestre === t && html`<p class="sr-encargo error st-ancho">Claude no pudo: ${enc.error}</p>`}
    <section class="pt-panel st-ancho">
      <div class="fi-tri-cab">
        <button class="icon-btn" aria-label="Trimestre anterior" onClick=${() => setT(moverTri(t, -1))}>${I('adelante', 'rot-180')}</button>
        <b>${triTxt(t)}</b>
        <button class="icon-btn" aria-label="Trimestre siguiente" onClick=${() => setT(moverTri(t, 1))}>${I('adelante')}</button>
        ${!cuotas.length && anterior?.cuotas?.length > 0 && html`<button class="btn sr-sec" onClick=${() => ct({ cuotas: anterior.cuotas.map((c) => ({ ...c })), metas: (anterior.metas || []).map((x) => ({ ...x })) })}>${I('cadena')}Copiar del trimestre anterior</button>`}
        ${cuotas.length > 0 && html`<button class="btn prim fi-repartir" disabled=${enCurso || !faltan || !!prop} title=${faltan ? '' : 'Ya está todo creado'} onClick=${repartir}>${I('chat')}${faltan ? `Repartir ${faltan} ${faltan === 1 ? 'pieza' : 'piezas'} con Claude` : 'Todo creado'}</button>`}
      </div>
      ${porArea.length > 0 && html`<div class="fi-areas">${porArea.map(([a, plan, cre, lis]) => html`<div key=${a} class="fi-area"><small>${nombreArea[a]}</small><b>${lis} / ${plan}</b><${Barra} plan=${plan} creadas=${cre} listas=${lis} /><em>${cre} creadas · ${lis} aprobadas</em></div>`)}</div>`}
    </section>
    <section class="pt-panel st-ancho"><h2 class="pt-h">Cuántas piezas <span class="num">${cuotas.reduce((s, c) => s + (Number(c.cantidad) || 0), 0)}</span>
      <button class="st-h-acc" onClick=${() => ct({ cuotas: [...cuotas, { red: redes[0] || 'Instagram', formato: 'post45', cantidad: 4, pilar: '' }] })}>${I('mas')}Agregar</button></h2>
      ${cuotas.length ? html`<div class="fi-cuotas">
        <div class="fi-cuota fi-cuota-cab"><span>Red</span><span>Formato</span><span>Pilar</span><span>Cantidad</span><span>Avance</span><span></span></div>
        ${cuotas.map((c, i) => { const a = av[i]; return html`<div key=${i} class="fi-cuota">
          <select class="control" value=${c.red} aria-label="Red" onChange=${(e) => ponCuota(i, { red: e.target.value })}>${['Cualquiera', ...redes].map((r) => html`<option key=${r} value=${r}>${r}</option>`)}</select>
          <select class="control" value=${c.formato} aria-label="Formato" onChange=${(e) => ponCuota(i, { formato: e.target.value })}>${formatos.map((f) => html`<option key=${f.id} value=${f.id}>${f.t}</option>`)}</select>
          <select class="control" value=${c.pilar || ''} aria-label="Pilar" onChange=${(e) => ponCuota(i, { pilar: e.target.value })}><option value="">Cualquiera</option>${pilares.map((p) => html`<option key=${p} value=${p}>${p}</option>`)}</select>
          <input class="control" type="number" min="0" value=${c.cantidad} aria-label="Cantidad" onChange=${(e) => ponCuota(i, { cantidad: Number(e.target.value) || 0 })} />
          <span class="fi-av"><${Barra} plan=${a.plan} creadas=${a.creadas} listas=${a.listas} /><em>${a.listas}/${a.plan}</em></span>
          <button class="icon-btn" aria-label="Quitar" onClick=${() => ct({ cuotas: cuotas.filter((_, j) => j !== i) })}>${I('x')}</button></div>`; })}
        <p class="st-meta"><i class="fi-ley cre"></i>creadas <i class="fi-ley lis"></i>aprobadas o programadas · cuentan las piezas con fecha dentro del trimestre</p></div>`
        : html`<p class="pt-vacio">Define cuántas piezas lleva el trimestre: por ejemplo 12 posts en Instagram, 6 reels y 3 artículos de blog.</p>`}
    </section>
    <section class="pt-panel"><h2 class="pt-h">Metas <button class="st-h-acc" onClick=${() => ct({ metas: [...lista('metas'), { t: '', meta: '' }] })}>${I('mas')}Meta</button></h2>
      ${lista('metas').length ? lista('metas').map((x, i) => html`<div key=${i} class="fi-fila2">
        <input class="control" placeholder="Qué (p. ej. citas desde Instagram)" value=${x.t} onChange=${(e) => ponEn('metas', i, { t: e.target.value })} />
        <input class="control" placeholder="Cuánto" value=${x.meta} onChange=${(e) => ponEn('metas', i, { meta: e.target.value })} />
        <button class="icon-btn" aria-label="Quitar" onClick=${() => ct({ metas: lista('metas').filter((_, j) => j !== i) })}>${I('x')}</button></div>`)
        : html`<p class="pt-vacio">Lo que se debe lograr este trimestre.</p>`}</section>
    <section class="pt-panel"><h2 class="pt-h">Fechas clave <button class="st-h-acc" onClick=${() => ct({ fechas: [...lista('fechas'), { fecha: rangoTri(t)[0] + '-01', t: '' }] })}>${I('mas')}Fecha</button></h2>
      ${lista('fechas').length ? lista('fechas').map((x, i) => html`<div key=${i} class="fi-fila2">
        <input class="control" type="date" value=${x.fecha} onChange=${(e) => ponEn('fechas', i, { fecha: e.target.value })} />
        <input class="control" placeholder="Lanzamiento, día mundial, congreso…" value=${x.t} onChange=${(e) => ponEn('fechas', i, { t: e.target.value })} />
        <button class="icon-btn" aria-label="Quitar" onClick=${() => ct({ fechas: lista('fechas').filter((_, j) => j !== i) })}>${I('x')}</button></div>`)
        : html`<p class="pt-vacio">Lanzamientos, días mundiales, congresos o campañas.</p>`}</section>
    <section class="pt-panel st-ancho"><h2 class="pt-h">Notas del trimestre</h2>
      <textarea class="control" rows="3" placeholder="Enfoque, campañas, lo que pidió el cliente…" value=${tri.notas || ''} onChange=${(e) => ct({ notas: e.target.value })}></textarea></section>
  </div>`;
}

// Resumen para el kit de marca: el trimestre en curso.
export function kitTrimestre(m) {
  const t = triDe(); const tri = (m.trimestres || {})[t];
  if (!tri) return '';
  const l = [];
  if ((tri.cuotas || []).length) l.push(`PLAN ${triTxt(t)}: ` + tri.cuotas.map((c) => `${c.cantidad} ${c.formato} en ${c.red}${c.pilar ? ' (' + c.pilar + ')' : ''}`).join(' · '));
  if ((tri.metas || []).length) l.push('METAS DEL TRIMESTRE: ' + tri.metas.map((x) => `${x.t}: ${x.meta}`).join(' · '));
  if ((tri.fechas || []).length) l.push('FECHAS CLAVE: ' + tri.fechas.map((x) => `${x.fecha} ${x.t}`).join(' · '));
  if (tri.notas) l.push('ENFOQUE DEL TRIMESTRE: ' + tri.notas);
  return l.join('\n');
}

// Propuesta de reparto: cada pieza con su fecha, red, formato, pilar y tema; se eligen y se crean como «idea».
function PropuestaTri({ m, yo, prop, formatos, toast }) {
  const [sel, setSel] = useState(new Set(prop.piezas.map((_, i) => i)));
  const [lista, setLista] = useState(prop.piezas);
  const pon = (i, c) => setLista(lista.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const fT = (id) => formatos.find((f) => f.id === id)?.t || id;
  const crear = () => {
    const elegidas = lista.filter((_, i) => sel.has(i));
    for (const x of elegidas) {
      const video = !!formatos.find((f) => f.id === x.formato)?.video;
      guardarStudio('studio_piezas', { marca: m.id, red: x.red, fecha: x.fecha, hora: x.hora || '10:00', formato: x.formato, pilar: x.pilar || '', tema: x.tema, brief: x.brief || '', keyword: x.keyword || undefined,
        tipoVideo: video ? (x.tipoVideo || 'animacion') : undefined, duracion: video ? 20 : undefined, copy: '', motor: 'Claude', estado: 'idea', versiones: [], origenPlan: prop.trimestre,
        comentarios: [{ quien: yo, cuando: new Date().toISOString(), texto: `Del plan ${triTxt(prop.trimestre)}`, sistema: true }] }, yo);
    }
    guardarMarca({ ...m, propuestaTri: null }, yo);
    toast(`${elegidas.length} piezas creadas en el calendario`);
  };
  const porMes = {};
  lista.forEach((x, i) => { const k = (x.fecha || '').slice(0, 7); (porMes[k] = porMes[k] || []).push(i); });
  return html`<section class="pt-panel st-ancho fi-propuesta">
    <h2 class="pt-h">${I('chat')}Claude repartió ${lista.length} piezas <span class="num">${sel.size} elegidas</span></h2>
    ${prop.resumen && html`<p>${prop.resumen}</p>`}
    ${Object.keys(porMes).sort().map((k) => html`<div key=${k} class="fi-prop-mes"><b>${k ? new Date(k + '-15').toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }) : 'Sin fecha'}</b>
      ${porMes[k].sort((a, b) => (lista[a].fecha || '').localeCompare(lista[b].fecha || '')).map((i) => { const x = lista[i]; return html`<div key=${i} class=${'fi-prop-fila' + (sel.has(i) ? '' : ' fuera')}>
        <input type="checkbox" checked=${sel.has(i)} aria-label="Incluir" onChange=${(e) => { const s = new Set(sel); e.target.checked ? s.add(i) : s.delete(i); setSel(s); }} />
        <input class="control" type="date" value=${x.fecha} onChange=${(e) => pon(i, { fecha: e.target.value })} />
        <span class="fi-prop-chip">${x.red} · ${fT(x.formato)}</span>
        ${x.pilar ? html`<span class="fi-prop-pilar">${x.pilar}</span>` : html`<span></span>`}
        <input class="control" value=${x.tema} aria-label="Tema" onChange=${(e) => pon(i, { tema: e.target.value })} title=${x.brief || ''} /></div>`; })}</div>`)}
    <div class="sr-acc"><button class="btn prim" disabled=${!sel.size} onClick=${crear}>${I('check')}Crear ${sel.size} en el calendario</button>
      <button class="btn sr-sec" onClick=${() => guardarMarca({ ...m, propuestaTri: null }, yo)}>Descartar</button></div>
  </section>`;
}

// ---------- Bloque E · Calendario del cliente (todas las áreas) ----------
const DIAS_C = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const AREA_TXT = { redes: 'Redes', video: 'Video', seo: 'SEO y anuncios' };
export function CalendarioCliente({ m, db, area, formatos }) {
  const [mes, setMes] = useState(new Date().toISOString().slice(0, 7));
  const [ver, setVer] = useState(new Set(['redes', 'video', 'seo']));
  const [y, mm] = mes.split('-').map(Number);
  const mover = (d) => { const f = new Date(y, mm - 1 + d, 1); setMes(`${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`); };
  const piezas = (db.studio_piezas || []).filter((p) => p.marca === m.id && (p.fecha || '').startsWith(mes) && ver.has(area(p.formato)));
  const fechas = Object.values(m.trimestres || {}).flatMap((t) => t.fechas || []).filter((f) => (f.fecha || '').startsWith(mes));
  const estudios = (db.studio_estudios || []).filter((e) => e.marca === m.id && (e.creado || '').startsWith(mes));
  const primero = new Date(y, mm - 1, 1); const inicio = new Date(primero); inicio.setDate(1 - ((primero.getDay() + 6) % 7));
  const fin = new Date(y, mm, 0); const dias = [];
  for (let d = new Date(inicio); (d <= fin || dias.length % 7) && dias.length < 42; d.setDate(d.getDate() + 1)) dias.push(new Date(d));
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoy = iso(new Date());
  const cuenta = (a) => (db.studio_piezas || []).filter((p) => p.marca === m.id && (p.fecha || '').startsWith(mes) && area(p.formato) === a).length;
  const fT = (id) => formatos.find((f) => f.id === id)?.t || id;
  return html`<div class="fi-cal-barra">
      <div class="sr-mes"><button class="icon-btn" aria-label="Mes anterior" onClick=${() => mover(-1)}>${I('adelante', 'rot-180')}</button><b>${MESES_L[mm - 1]} ${y}</b><button class="icon-btn" aria-label="Mes siguiente" onClick=${() => mover(1)}>${I('adelante')}</button></div>
      ${['redes', 'video', 'seo'].map((a) => html`<label key=${a} class=${'fi-filtro fi-a-' + a}><input type="checkbox" checked=${ver.has(a)} onChange=${(e) => { const s = new Set(ver); e.target.checked ? s.add(a) : s.delete(a); setVer(s); }} /><i></i>${AREA_TXT[a]} <b>${cuenta(a)}</b></label>`)}
      ${estudios.length > 0 && html`<span class="st-meta">${estudios.length} ${estudios.length === 1 ? 'estudio' : 'estudios'} este mes</span>`}
    </div>
    <div class="sr-cal">
      ${DIAS_C.map((d) => html`<span key=${d} class="sr-dia-n">${d}</span>`)}
      ${dias.map((d) => { const f = iso(d); const fuera = d.getMonth() !== mm - 1;
        const del = fuera ? [] : piezas.filter((p) => p.fecha === f).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
        const clave = fuera ? [] : fechas.filter((x) => x.fecha === f);
        return html`<div key=${f} class=${'sr-dia' + (fuera ? ' fuera' : '') + (f === hoy ? ' hoy' : '')}>
          <span class="sr-num">${d.getDate()}</span>
          ${clave.map((x, i) => html`<span key=${'c' + i} class="fi-clave">${x.t}</span>`)}
          ${del.map((p) => html`<a key=${p.id} class=${'sr-chip fi-a-' + area(p.formato)} data-e=${p.estado} href=${'#/studio/pieza/' + p.id} title=${`${p.tema || 'Sin tema'} · ${fT(p.formato)} · ${p.red}`}><span class="sr-red" data-red=${p.red}>${(p.red || '').slice(0, 2)}</span><span>${p.tema || 'Sin tema'}</span></a>`)}
        </div>`; })}
    </div>`;
}

// ---------- Bloque E · SEO del cliente ----------
// m.seo = { keywords: [{ kw, vol, kd, intencion, pilar, origen, pieza }], resumen, cuando }
export function SeoCliente({ m, yo, db, toast, activo }) {
  const s = m.seo || {};
  const kws = s.keywords || [];
  const inv = m.investigacion || {};
  const cs = (c) => guardarMarca({ ...m, seo: { ...s, ...c } }, yo);
  const [nueva, setNueva] = useState('');
  const blogs = (db.studio_piezas || []).filter((p) => p.marca === m.id && (p.formato === 'blog' || p.formato === 'landing'));
  const estudios = (db.studio_estudios || []).filter((e) => e.marca === m.id && e.tipo === 'competencia' && e.resultado).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''));
  const enc = (db.studio_encargos || []).filter((e) => e.tipo === 'seo_plan' && e.marca === m.id).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
  const enCurso = enc && (enc.estado === 'pendiente' || enc.estado === 'trabajando');
  const ya = new Set(kws.map((k) => k.kw.toLowerCase()));
  const agregar = (lista, origen) => { const nuevas = lista.filter((k) => k.kw && !ya.has(k.kw.toLowerCase())).map((k) => ({ ...k, origen })); if (!nuevas.length) return toast('Esas palabras ya están'); cs({ keywords: [...kws, ...nuevas] }); toast(`${nuevas.length} palabras agregadas`); };
  const deEstudio = (e) => agregar((e.resultado.hallazgos || []).filter((h) => h.accion?.keyword).map((h) => ({ kw: h.accion.keyword, intencion: '', pilar: '', nota: h.titulo })), 'Investigación');
  const crearBlog = (k, i) => {
    const p = guardarStudio('studio_piezas', { marca: m.id, red: 'Blog', fecha: null, hora: '10:00', formato: 'blog', keyword: k.kw, pilar: k.pilar || '', tema: k.kw.charAt(0).toUpperCase() + k.kw.slice(1), brief: k.nota || '', copy: '', motor: 'Claude', estado: 'idea', versiones: [], comentarios: [] }, yo);
    cs({ keywords: kws.map((x, j) => (j === i ? { ...x, pieza: p.id } : x)) });
    toast('Artículo creado en SEO (sin fecha)');
  };
  const pedir = () => { guardarStudio('studio_encargos', { tipo: 'seo_plan', marca: m.id, estado: 'pendiente' }, yo); toast(activo ? 'Pedido a Claude' : 'En fila: el puente está apagado'); };
  const piezaDe = (id) => blogs.find((p) => p.id === id);
  return html`<div class="st-editor">
    <section class="pt-panel st-ancho">
      <div class="fi-tri-cab"><b class="fi-seo-dom">${inv.dominio || 'Sin sitio registrado'}</b>
        ${inv.competidores && html`<span class="st-meta">Compite con: ${inv.competidores}</span>`}
        <button class="btn prim fi-repartir" disabled=${enCurso || !inv.dominio} title=${inv.dominio ? '' : 'Escribe el sitio en Plan de marca'} onClick=${pedir}>${I('chat')}Buscar palabras con Semrush</button></div>
      ${enCurso && html`<p class="sr-encargo"><i></i>${enc.estado === 'trabajando' ? 'Claude está buscando en Semrush… (1 a 4 minutos)' : 'En fila para Claude…'}</p>`}
      ${enc?.estado === 'error' && html`<p class="sr-encargo error">Claude no pudo: ${enc.error}</p>`}
      ${s.resumen && html`<p class="fi-seo-res">${s.resumen}</p>`}
    </section>
    <section class="pt-panel st-ancho"><h2 class="pt-h">Palabras objetivo <span class="num">${kws.length}</span></h2>
      ${kws.length ? html`<div class="in-tabla-w"><table class="so-tabla fi-kw"><thead><tr><th>Palabra</th><th>Volumen</th><th>KD</th><th>Intención</th><th>Pilar</th><th>Contenido</th><th></th></tr></thead>
        <tbody>${kws.map((k, i) => { const p = piezaDe(k.pieza); return html`<tr key=${k.kw}><td><b>${k.kw}</b>${k.origen && html`<small> · ${k.origen}</small>`}</td><td>${k.vol ?? '—'}</td><td>${k.kd ?? '—'}</td><td>${k.intencion || '—'}</td><td>${k.pilar || '—'}</td>
          <td>${p ? html`<a href=${'#/studio/pieza/' + p.id}>${p.tema || 'Artículo'} · ${p.estado}</a>` : html`<button class="btn sr-sec" onClick=${() => crearBlog(k, i)}>${I('mas')}Crear artículo</button>`}</td>
          <td><button class="icon-btn" aria-label="Quitar" onClick=${() => cs({ keywords: kws.filter((_, j) => j !== i) })}>${I('x')}</button></td></tr>`; })}</tbody></table></div>`
        : html`<p class="pt-vacio">Las palabras por las que la marca quiere aparecer en Google. Búscalas con Semrush, tráelas de un estudio o escríbelas.</p>`}
      <div class="fi-fila2 fi-kw-nueva"><input class="control" placeholder="Agregar palabra a mano" value=${nueva} onInput=${(e) => setNueva(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && nueva.trim()) { agregar([{ kw: nueva.trim() }], 'Equipo'); setNueva(''); } }} />
        <button class="btn" onClick=${() => { if (nueva.trim()) { agregar([{ kw: nueva.trim() }], 'Equipo'); setNueva(''); } }}>${I('mas')}Agregar</button></div>
    </section>
    <section class="pt-panel"><h2 class="pt-h">Desde Investigación</h2>
      ${estudios.length ? estudios.slice(0, 4).map((e) => html`<div key=${e.id} class="fi-est"><a href=${'#/studio/estudio/' + e.id}>${e.titulo}</a><span class="st-meta">${new Date(e.creado).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</span>
        <button class="btn sr-sec" onClick=${() => deEstudio(e)}>${I('mas')}Usar sus palabras</button></div>`)
        : html`<p class="pt-vacio">Aún no hay estudios de competencia. <a href=${'#/studio/investigacion/' + m.id}>Hacer uno</a></p>`}</section>
    <section class="pt-panel"><h2 class="pt-h">Artículos y landings <span class="num">${blogs.length}</span></h2>
      ${blogs.length ? blogs.map((p) => html`<a key=${p.id} class="sr-fila" href=${'#/studio/pieza/' + p.id}><b>${p.fecha || 'Sin fecha'}</b><span>${p.tema || 'Sin tema'}</span><span class="in-chip">${p.keyword || p.formato}</span></a>`)
        : html`<p class="pt-vacio">Sin artículos todavía.</p>`}</section>
  </div>`;
}

// ---------- Bloque F · Tablero del cliente (pestaña Resumen) ----------
// Una vista para saber cómo va el cliente: trimestre, qué sigue, qué espera revisión, qué falta en la ficha, SEO y estudios.
const ESTADO_T = { idea: 'Idea', produccion: 'En producción', revision: 'En revisión', cambios: 'Cambios', aprobada: 'Aprobada', programada: 'Programada' };
export function completitudFicha(m) {
  const f = m.feeling || {}; const p = m.plan || {};
  const pil = (p.pilares || []).filter((x) => x.nombre);
  const suma = pil.reduce((s, x) => s + (Number(x.pct) || 0), 0);
  const tri = (m.trimestres || {})[triDe()];
  return [
    ['Logo', (m.logos || []).length > 0, 'identidad'],
    ['Colores', (m.colores || []).length > 0, 'identidad'],
    ['Perfiles de redes', (m.perfiles || []).length > 0, 'identidad'],
    ['Tono de voz', !!m.tono, 'feeling'],
    ['Personalidad y arquetipo', !!(f.personalidad && f.arquetipo), 'feeling'],
    ['Palabras sí / no', !!(f.si && f.no), 'feeling'],
    ['Propuesta de valor', !!p.propuesta, 'plan'],
    ['Públicos', !!m.publicos, 'plan'],
    ['Pilares al 100 %', pil.length > 0 && suma === 100, 'plan'],
    ['Sitio web', !!m.investigacion?.dominio, 'plan'],
    ['Plan del trimestre', !!tri?.cuotas?.length, 'trimestre'],
    ['Palabras SEO', !!(m.seo?.keywords || []).length, 'seo'],
  ];
}

export function ResumenCliente({ m, db, area, formatos }) {
  const t = triDe();
  const av = avanceTri(db, m, t);
  const plan = av.reduce((s, x) => s + x.plan, 0);
  const cre = av.reduce((s, x) => s + Math.min(x.creadas, x.plan), 0);
  const lis = av.reduce((s, x) => s + Math.min(x.listas, x.plan), 0);
  const piezas = (db.studio_piezas || []).filter((p) => p.marca === m.id);
  const hoy = new Date().toISOString().slice(0, 10);
  const en14 = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const siguen = piezas.filter((p) => p.fecha && p.fecha >= hoy && p.fecha <= en14).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
  const revisar = piezas.filter((p) => p.estado === 'revision' || p.estado === 'cambios');
  const atrasadas = piezas.filter((p) => p.fecha && p.fecha < hoy && !['aprobada', 'programada'].includes(p.estado));
  const sinFecha = piezas.filter((p) => !p.fecha).length;
  const ficha = completitudFicha(m);
  const listos = ficha.filter((x) => x[1]).length;
  const kws = m.seo?.keywords || [];
  const kwCon = kws.filter((k) => k.pieza && piezas.some((p) => p.id === k.pieza)).length;
  const estudios = (db.studio_estudios || []).filter((e) => e.marca === m.id).sort((a, b) => (b.creado || '').localeCompare(a.creado || '')).slice(0, 3);
  const tri = (m.trimestres || {})[t] || {};
  const fechas = (tri.fechas || []).filter((x) => x.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 3);
  const fT = (id) => formatos.find((f) => f.id === id)?.t || id;
  const dia = (f) => new Date(f + 'T12:00').toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
  const ir = (p) => '#/studio/marca/' + m.id + '/' + p;
  const fila = (p) => html`<a key=${p.id} class="fr-fila" href=${'#/studio/pieza/' + p.id}><span class=${'fr-pt fi-a-' + area(p.formato)}></span><b>${p.fecha ? dia(p.fecha) : 'Sin fecha'}</b><span class="fr-tema">${p.tema || 'Sin tema'}</span><small>${p.red} · ${fT(p.formato)}</small><em data-e=${p.estado}>${ESTADO_T[p.estado] || p.estado}</em></a>`;
  return html`<div class="fr-tablero">
    <div class="fr-kpis">
      <a class="fr-kpi" href=${ir('trimestre')}><small>${triTxt(t)}</small><b>${plan ? Math.round((lis / plan) * 100) + ' %' : '—'}</b>
        ${plan ? html`<span class="fi-barra"><i class="cre" style=${`width:${Math.round((cre / plan) * 100)}%`}></i><i class="lis" style=${`width:${Math.round((lis / plan) * 100)}%`}></i></span><em>${lis} de ${plan} aprobadas · ${cre} creadas</em>` : html`<em>Sin plan del trimestre</em>`}</a>
      <a class="fr-kpi" href=${'#/studio/redes/' + m.id + '/calendario'}><small>Por revisar</small><b class=${revisar.length ? 'fr-ojo' : ''}>${revisar.length}</b><em>${revisar.filter((p) => p.estado === 'cambios').length} con cambios pedidos</em></a>
      <a class="fr-kpi" href=${ir('calendario')}><small>Atrasadas</small><b class=${atrasadas.length ? 'fr-mal' : ''}>${atrasadas.length}</b><em>fecha pasada sin aprobar${sinFecha ? ` · ${sinFecha} sin fecha` : ''}</em></a>
      <a class="fr-kpi" href=${ir(ficha.find((x) => !x[1])?.[2] || 'identidad')}><small>Ficha completa</small><b>${listos}/${ficha.length}</b>
        <span class="fi-barra"><i class="lis" style=${`width:${Math.round((listos / ficha.length) * 100)}%`}></i></span><em>${listos === ficha.length ? 'todo listo' : 'falta ' + ficha.filter((x) => !x[1]).slice(0, 2).map((x) => x[0].toLowerCase()).join(', ')}</em></a>
    </div>
    ${av.length > 0 && html`<section class="pt-panel"><h2 class="pt-h">Avance por cuota</h2>
      ${av.map((x, i) => html`<div key=${i} class="fr-cuota"><span>${x.plan} ${fT(x.c.formato).toLowerCase()}${x.c.red !== 'Cualquiera' ? ' · ' + x.c.red : ''}</span>
        <span class="fi-barra"><i class="cre" style=${`width:${x.plan ? Math.min(100, Math.round((x.creadas / x.plan) * 100)) : 0}%`}></i><i class="lis" style=${`width:${x.plan ? Math.min(100, Math.round((x.listas / x.plan) * 100)) : 0}%`}></i></span><em>${x.listas}/${x.plan}</em></div>`)}</section>`}
    ${(m.web?.looker || []).some((l) => l.url) && html`<section class="pt-panel"><h2 class="pt-h">Tableros</h2><div class="fr-claves">${m.web.looker.filter((l) => l.url).map((l) => html`<a key=${l.url} class="btn sr-sec" href=${l.url} target="_blank" rel="noopener">${I('grafica')}${l.t || 'Looker Studio'}</a>`)}</div></section>`}
    <section class="pt-panel"><h2 class="pt-h">Próximos 14 días <span class="num">${siguen.length}</span></h2>
      ${siguen.length ? siguen.slice(0, 8).map(fila) : html`<p class="pt-vacio">Nada programado. <a href=${ir('trimestre')}>Repartir el trimestre</a></p>`}
      ${fechas.length > 0 && html`<div class="fr-claves">${fechas.map((x) => html`<span key=${x.fecha + x.t} class="fi-clave">${dia(x.fecha)} · ${x.t}</span>`)}</div>`}</section>
    ${(revisar.length > 0 || atrasadas.length > 0) && html`<section class="pt-panel"><h2 class="pt-h">Necesita atención</h2>
      ${[...revisar, ...atrasadas.filter((p) => !revisar.includes(p))].slice(0, 8).map(fila)}</section>`}
    <section class="pt-panel"><h2 class="pt-h">SEO <a class="st-h-acc" href=${ir('seo')}>Ver</a></h2>
      ${kws.length ? html`<div class="fr-seo"><div><b>${kws.length}</b><small>palabras objetivo</small></div><div><b>${kwCon}</b><small>con artículo</small></div><div><b>${kws.length - kwCon}</b><small>sin contenido</small></div></div>
        ${kws.filter((k) => !k.pieza).sort((a, b) => (b.vol || 0) - (a.vol || 0)).slice(0, 3).map((k) => html`<p key=${k.kw} class="st-meta">Oportunidad: <b>${k.kw}</b>${k.vol ? ` · ${k.vol} búsquedas` : ''}</p>`)}`
        : html`<p class="pt-vacio">Sin palabras objetivo. <a href=${ir('seo')}>Buscarlas con Semrush</a></p>`}</section>
    <section class="pt-panel"><h2 class="pt-h">Investigación <a class="st-h-acc" href=${'#/studio/investigacion/' + m.id}>Ver</a></h2>
      ${estudios.length ? estudios.map((e) => html`<a key=${e.id} class="fr-fila" href=${'#/studio/estudio/' + e.id}><b>${new Date(e.creado).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</b><span class="fr-tema">${e.titulo}</span><em data-e=${e.estado}>${e.estado === 'en_curso' ? 'En curso' : e.estado === 'revisado' ? 'Revisado' : e.estado === 'error' ? 'Error' : 'Borrador'}</em></a>`)
        : html`<p class="pt-vacio">Sin estudios. <a href=${'#/studio/investigacion/' + m.id}>Pedir uno</a></p>`}</section>
    ${(tri.metas || []).length > 0 && html`<section class="pt-panel"><h2 class="pt-h">Metas del trimestre</h2>${tri.metas.map((x, i) => html`<p key=${i} class="fr-meta"><span>${x.t}</span><b>${x.meta}</b></p>`)}</section>`}
  </div>`;
}
