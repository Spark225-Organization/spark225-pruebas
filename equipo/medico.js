// Cuenta de médico (3 dic): la más limitada del Portal. Una sola pantalla con sus pendientes.
// Ve solo las tareas donde lo pusieron como médico (la base no le entrega nada más). Puede palomear pasos,
// marcar su parte como lista y dejar un comentario al equipo. No ve clientes, proyectos, chat ni menú.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { tareasMedico, listoMedico, comentarMedico, actualizar } from './store.js?v=202612111700';
import { I, Avatar, fechaRelativa } from './ui.js?v=202612111700';

export function AppMedico({ db, yo, toast, salir }) {
  const [abierta, setAbierta] = useState(null);
  const [verListas, setVerListas] = useState(false);
  const [texto, setTexto] = useState('');
  const yoP = db.personas.find((p) => p.id === yo);
  const per = (id) => db.personas.find((p) => p.id === id);
  const todas = tareasMedico(yo).filter((a) => a.estatus !== 'hecho');
  const lista = (a) => !!a.medicoListo?.[yo];
  const pendientes = todas.filter((a) => !lista(a)).sort((a, b) => (a.sinFecha - b.sinFecha) || (a.fecha || '').localeCompare(b.fecha || ''));
  const listas = todas.filter(lista);
  const hoy = new Date().toISOString().slice(0, 10);

  // Se arma con una función (no un componente) para que el comentario no pierda el foco al escribir.
  const tarjeta = (a) => {
    const abierto = abierta === a.id;
    const resp = per(a.responsable);
    return html`<li key=${a.id} class=${'md-t' + (lista(a) ? ' lista' : '')}>
      <button class="md-cab" aria-expanded=${abierto} onClick=${() => { setAbierta(abierto ? null : a.id); setTexto(''); }}>
        <span class="md-tit">${a.titulo}</span>
        <span class=${'md-f num' + (!a.sinFecha && a.fecha < hoy && !lista(a) ? ' rojo' : '')}>${a.sinFecha ? 'Sin fecha' : fechaRelativa(a.fecha)}</span>
        ${I('flecha', abierto ? 'rot-arriba' : 'rot-abajo')}
      </button>
      ${abierto && html`<div class="md-cuerpo">
        ${resp && html`<p class="md-quien"><${Avatar} p=${resp} />La coordina <b>${resp.corto || resp.nombre}</b></p>`}
        ${a.notas && html`<p class="md-notas">${a.notas}</p>`}
        ${(a.checklist || []).length > 0 && html`<ul class="md-pasos">${a.checklist.map((c) => html`<li key=${c.id}><label>
          <input type="checkbox" checked=${c.hecho} onChange=${() => actualizar(a.id, { checklist: a.checklist.map((x) => (x.id === c.id ? { ...x, hecho: !x.hecho } : x)) }, yo)} />
          <span class=${c.hecho ? 'hecho' : ''}>${c.texto}</span></label></li>`)}</ul>`}
        <label class="md-com"><span>Comentario para el equipo</span>
          <textarea class="control" rows="2" placeholder="Dudas, observaciones o lo que necesitas" value=${texto} onInput=${(e) => setTexto(e.target.value)}></textarea></label>
        <div class="md-acc">
          ${texto.trim() && html`<button class="btn" onClick=${() => { comentarMedico(a.id, yo, texto); setTexto(''); toast('Comentario enviado'); }}>Enviar comentario</button>`}
          ${lista(a)
            ? html`<button class="btn" onClick=${() => { listoMedico(a.id, yo, false); toast('Volvió a tus pendientes'); }}>Reabrir</button>`
            : html`<button class="btn prim" onClick=${() => { if (texto.trim()) comentarMedico(a.id, yo, texto); listoMedico(a.id, yo, true); setTexto(''); setAbierta(null); toast('Listo: el equipo ya sabe que terminaste'); }}>${I('check')}Listo de mi parte</button>`}
        </div>
      </div>`}
    </li>`;
  };

  return html`<div class="md medico-cuenta">
    <header class="md-top">
      <div><p class="md-hola">Hola, ${yoP?.corto || yoP?.nombre || 'doctor'}</p>
        <h1>${pendientes.length ? `Tienes ${pendientes.length} ${pendientes.length === 1 ? 'pendiente' : 'pendientes'}` : 'No tienes pendientes'}</h1></div>
      <button class="btn fantasma chico" onClick=${salir}>${I('salir')}Salir</button>
    </header>
    ${pendientes.length ? html`<ul class="md-lista">${pendientes.map(tarjeta)}</ul>`
      : html`<p class="md-vacio">${I('check')}Cuando el equipo te pida revisar o validar algo, aparecerá aquí.</p>`}
    ${listas.length > 0 && html`<button class="enlace md-ver" onClick=${() => setVerListas(!verListas)}>${verListas ? 'Ocultar' : 'Ver'} lo que ya marcaste como listo (${listas.length})</button>
      ${verListas && html`<ul class="md-lista">${listas.map(tarjeta)}</ul>`}`}
  </div>`;
}
