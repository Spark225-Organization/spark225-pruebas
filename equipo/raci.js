// RACI (4 dic): quién aprueba (A), a quién se consulta (C) y a quién se informa (I). R = la persona principal.
// Con Aprobador, «Terminada» pasa a «En revisión» hasta que esa persona la aprueba (store.actualizar).
// Mismos campos que Notion: A — Aprobador, C — Consultados, I — Informados y la casilla «RACI validado».
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar } from './ui.js?v=202612111700';
import { personasUnicas, esAdmin, esperaAprobacion, aprobarTarea, regresarTarea } from './store.js?v=202612111700';

const ROLES = [
  { k: 'aprobador', letra: 'A', nombre: 'Aprueba', ayuda: 'Una persona. Cuando la marquen terminada, le llega para aprobarla.' },
  { k: 'consultados', letra: 'C', nombre: 'Consultados', ayuda: 'Opinan antes de cerrar. Les avisa al agregarlos.' },
  { k: 'informados', letra: 'I', nombre: 'Informados', ayuda: 'Les avisa cuando la tarea se termina.' },
];

// Filas A / C / I en la cabecera del panel. Edita el borrador; se guarda con «Guardar».
export function Raci({ b, set, db, yo }) {
  const [abierto, setAbierto] = useState(false);
  const gente = personasUnicas(yo).filter((p) => p.permiso !== 'medico');
  const per = (id) => db.personas.find((p) => p.id === id);
  const lista = (k) => (k === 'aprobador' ? (b.aprobador ? [b.aprobador] : []) : b[k] || []);
  const externos = (l) => (b.notionRaci?.[l] || []).length; // notion-sync guarda aquí solo a quienes no están en el Portal
  const puedeValidar = yo === b.responsable || esAdmin(yo);
  const alguno = ROLES.some((r) => lista(r.k).length);

  const alternar = (k, id) => {
    if (k === 'aprobador') return set('aprobador', b.aprobador === id ? null : id);
    const l = lista(k);
    set(k, l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
  };

  const resumen = html`<button class="rc-resumen" onClick=${() => setAbierto(!abierto)} aria-expanded=${abierto} title="Quién aprueba, a quién se consulta y a quién se informa">
    ${ROLES.map((r) => { const l = lista(r.k), ext = externos(r.letra);
      return html`<span key=${r.k} class=${'rc-rol' + (l.length || ext ? '' : ' rc-vacio')}><b class="rc-letra">${r.letra}</b>
        ${l.length ? l.map((id) => per(id) && html`<${Avatar} key=${id} p=${per(id)} />`) : !ext && html`<small>—</small>`}
        ${ext > 0 && html`<small class="tenue">+${ext}</small>`}</span>`; })}
    ${b.raciValidado && html`<span class="rc-ok" title="RACI validado">${I('check')}</span>`}
    <small class="rc-edit">${abierto ? 'Listo' : alguno ? 'Editar' : 'Agregar aprobador…'}</small>
  </button>`;

  return html`<div class="fila-ico arriba rc" title="RACI">
    <b class="rc-ico" aria-hidden="true">RACI</b>
    <div class="rc-caja">${resumen}
      ${abierto && html`<div class="rc-editor">
        ${ROLES.map((r) => html`<div key=${r.k} class="rc-fila">
          <p class="ac-ayuda"><b>${r.letra} · ${r.nombre}</b> <small>· ${r.ayuda}</small></p>
          <div class="ac-chips">${gente.filter((p) => p.id !== b.responsable).map((p) => { const dentro = lista(r.k).includes(p.id);
            return html`<button key=${p.id} class="per-op ac-op" aria-pressed=${dentro} onClick=${() => alternar(r.k, p.id)}
              title=${dentro ? `Quitar a ${p.corto}` : `Agregar a ${p.corto}`}><${Avatar} p=${p} />${p.corto}${dentro && html`<span class="ac-x" aria-hidden="true">×</span>`}</button>`; })}</div>
          ${externos(r.letra) > 0 && html`<small class="tenue">Y ${externos(r.letra)} ${externos(r.letra) === 1 ? 'persona' : 'personas'} fuera del Portal (se quedan en Notion).</small>`}
        </div>`)}
        <label class=${'rc-valida' + (puedeValidar ? '' : ' tenue')}><input type="checkbox" checked=${!!b.raciValidado} disabled=${!puedeValidar} onChange=${() => set('raciValidado', !b.raciValidado)} />
          RACI validado <small class="tenue">${puedeValidar ? '(el responsable confirma que los roles están bien)' : '(lo marca el responsable)'}</small></label>
      </div>`}
    </div></div>`;
}

// Aviso de aprobación arriba del cuerpo del panel: botones para el Aprobador, estado para los demás.
export function AvisoAprobacion({ a, db, yo, toast, cerrar }) {
  const [regresando, setRegresando] = useState(false);
  const [texto, setTexto] = useState('');
  const per = (id) => db.personas.find((p) => p.id === id);
  if (!a?.id || !a.aprobador) return null;
  const ap = per(a.aprobador);
  const decide = yo === a.aprobador || esAdmin(yo);

  if (a.aprobacion?.estado === 'regresada' && a.estatus !== 'hecho')
    return html`<div class="rc-aviso regresada">${I('reset')}<span><b>${per(a.aprobacion.por)?.corto || 'El Aprobador'} la regresó:</b> ${a.aprobacion.comentario}</span></div>`;
  if (a.estatus === 'hecho' && a.aprobacion?.estado === 'aprobada')
    return html`<div class="rc-aviso aprobada">${I('check')}<span>Aprobada por <b>${per(a.aprobacion.por)?.corto || ap?.corto}</b></span></div>`;
  if (!esperaAprobacion(a)) return null;
  if (!decide)
    return html`<div class="rc-aviso">${ap && html`<${Avatar} p=${ap} />`}<span>Esperando la aprobación de <b>${ap?.corto || 'el Aprobador'}</b></span></div>`;

  const aprobar = () => { const r = aprobarTarea(a.id, yo); if (!r.ok) return toast(r.motivo); toast('Aprobada: quedó terminada'); cerrar(); };
  const regresar = () => { const r = regresarTarea(a.id, yo, texto); if (!r.ok) return toast(r.motivo); toast('Regresada al responsable'); cerrar(); };
  return html`<div class="rc-aviso tuyo">
    <div class="rc-aviso-txt">${I('alerta')}<span><b>${per(a.aprobacion?.pidio)?.corto || 'El responsable'}</b> la marcó terminada. ¿La apruebas?</span></div>
    ${regresando
      ? html`<div class="rc-regresar"><input class="control" autofocus placeholder="Qué falta para aprobarla" value=${texto} onInput=${(e) => setTexto(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && regresar()} aria-label="Qué falta para aprobarla" />
          <button class="btn chico" onClick=${() => setRegresando(false)}>Cancelar</button><button class="btn chico prim" onClick=${regresar}>Regresar</button></div>`
      : html`<div class="rc-botones"><button class="btn chico" onClick=${() => setRegresando(true)}>Regresar</button><button class="btn chico prim" onClick=${aprobar}>${I('check')}Aprobar</button></div>`}
  </div>`;
}
