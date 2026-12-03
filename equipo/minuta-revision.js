// Revisión de minuta (spec 28 nov · sección 5 · Fase 5).
// Cada acuerdo: Aceptar (tarea tal cual) · Reformular (otro texto; el original se ve tachado) ·
// Modificar (responsable, cliente/proyecto, fecha y prioridad) · Descartar (no se crea tarea).
// «Guardar borrador» permite revisar en varias sesiones; «Crear N tareas y archivar minuta» la cierra.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar, fechaRelativa } from './ui.js?v=202612032035';
import { PRIORIDADES } from './datos.js?v=202612032035';
import { revisorDe, puedeRevisar, avanceRevision, decidirAcuerdo, archivarMinuta, organizadorDe, personasUnicas, minutaPrivada } from './store.js?v=202612032035';

const OPCIONES = [['aceptar', 'Aceptar'], ['reformular', 'Reformular'], ['modificar', 'Modificar'], ['descartar', 'Descartar']];

export function RevisionMinuta({ id, ctx, cerrar }) {
  const { db, yo } = ctx;
  const m = db.minutas.find((x) => x.id === id);
  const [local, setLocal] = useState(() => Object.fromEntries((m?.acuerdos || []).map((k) => [k.id, { decision: k.decision || null, textoNuevo: k.textoNuevo || '', cambios: { ...(k.cambios || {}) }, confirmado: !!k.confirmado }])));
  if (!m) return null;
  const c = db.clientes.find((x) => x.id === m.cliente);
  const revisor = revisorDe(m);
  const editable = puedeRevisar(m, yo);
  const per = (pid) => db.personas.find((p) => p.id === pid);
  const poner = (kid, cambio) => setLocal((l) => ({ ...l, [kid]: { ...l[kid], confirmado: false, ...cambio } }));
  const ponerCambio = (kid, campo, valor) => setLocal((l) => ({ ...l, [kid]: { ...l[kid], confirmado: false, cambios: { ...l[kid].cambios, [campo]: valor } } }));
  const acuerdos = m.acuerdos || [];
  // Reformular y Modificar cuentan como revisados solo después de «Confirmar cambios» (spec 2 dic).
  const pideConfirmar = (l) => ['reformular', 'modificar'].includes(l?.decision);
  const listo = (k) => { const l = local[k.id]; return !!l?.decision && (!pideConfirmar(l) || l.confirmado); };
  const hechos = acuerdos.filter((k) => k.tarea || listo(k)).length;
  const nCrear = acuerdos.filter((k) => !k.tarea && listo(k) && local[k.id].decision !== 'descartar').length;
  const persistir = () => {
    for (const k of acuerdos) {
      if (k.tarea) continue;
      const l = local[k.id];
      if (JSON.stringify({ decision: k.decision || null, textoNuevo: k.textoNuevo || '', cambios: k.cambios || {}, confirmado: !!k.confirmado }) !== JSON.stringify(l)) {
        const r = decidirAcuerdo(m.id, k.id, l, yo); if (!r.ok) { ctx.toast(r.motivo); return false; }
      }
    }
    return true;
  };
  const borrador = () => { if (persistir()) { ctx.toast('Borrador guardado'); cerrar(); } };
  const archivar = () => {
    if (!persistir()) return;
    const r = archivarMinuta(m.id, yo);
    if (!r.ok) return ctx.toast(r.motivo);
    ctx.toast(`${r.creadas} ${r.creadas === 1 ? 'tarea creada' : 'tareas creadas'} · minuta archivada`); cerrar();
  };
  const proyectosDe = (cid) => db.proyectos.filter((p) => p.cliente === cid && p.fase !== 'terminado' && !String(p.id).startsWith('g-'));

  return html`<div class="velo alto" onClick=${cerrar}></div>
  <div class="hoja rm-hoja" role="dialog" aria-modal="true" aria-label=${'Revisar ' + m.titulo}>
    <header class="rm-cab">
      <div><p class="rm-meta">${c?.nombre || 'Spark225'} · ${new Date(m.fecha).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}${minutaPrivada(m) ? html` · ${I('candado')} privada · solo sus asistentes` : ''}</p>
        <h2>${m.titulo}</h2>
        <div class="rm-asis">${(m.asistentes || []).map((pid) => per(pid) && html`<${Avatar} key=${pid} p=${per(pid)} />`)}
          <small>Organiza ${per(organizadorDe(m))?.corto || '—'} · ${m.archivada ? 'archivada' : editable ? 'te toca revisarla' : `la revisa ${per(revisor)?.corto || '—'} · solo lectura`}</small></div></div>
      <div class="rm-avance"><b class="num">${hechos} de ${acuerdos.length}</b><span>revisados</span><i style=${`--p:${acuerdos.length ? (hechos / acuerdos.length) * 100 : 0}%`}></i></div>
    </header>
    ${m.resumen && html`<p class="rm-res">${m.resumen}</p>`}
    <ol class="rm-lista">${acuerdos.map((k) => {
      const l = local[k.id] || {};
      const resp = per(l.cambios?.responsable || k.responsable);
      const cli = l.cambios?.cliente || m.cliente;
      if (k.tarea) return html`<li key=${k.id} class="rm-k hecho"><p class="rm-txt">${k.textoNuevo && k.decision === 'reformular' ? k.textoNuevo : k.texto}</p>
        <button class="hm-ok" onClick=${() => { cerrar(); ctx.abrir(k.tarea); }}>${I('check')}Tarea creada</button></li>`;
      return html`<li key=${k.id} class=${'rm-k' + (l.decision ? ' d-' + l.decision : '')}>
        <p class=${'rm-txt' + (l.decision === 'reformular' || l.decision === 'descartar' ? ' tachado' : '')}>${k.texto}</p>
        ${k.detalle && html`<p class="rm-det">${k.detalle}</p>`}
        <p class="rm-sug">${resp ? html`<${Avatar} p=${resp} /> ${resp.corto}` : 'Sin responsable'} · ${db.clientes.find((x) => x.id === cli)?.nombre || 'Spark225'}${l.cambios?.proyecto ? ' · ' + (db.proyectos.find((p) => p.id === l.cambios.proyecto)?.nombre || '') : ''} · ${fechaRelativa(l.cambios?.fecha || k.fecha)}</p>
        ${l.decision === 'reformular' && !l.confirmado && html`<textarea class="control rm-nuevo" rows="2" placeholder="Escribe la tarea como debe quedar" value=${l.textoNuevo} disabled=${!editable} onInput=${(e) => poner(k.id, { textoNuevo: e.target.value })}></textarea>`}
        ${l.decision === 'modificar' && !l.confirmado && html`<div class="rm-campos">
          <label class="ob-campo"><span>Responsable</span><select class="control" disabled=${!editable} value=${l.cambios.responsable || k.responsable} onChange=${(e) => ponerCambio(k.id, 'responsable', e.target.value)}>${personasUnicas(yo).map((p) => html`<option key=${p.id} value=${p.id}>${p.corto}</option>`)}</select></label>
          <label class="ob-campo"><span>Cliente</span><select class="control" disabled=${!editable} value=${cli} onChange=${(e) => { ponerCambio(k.id, 'cliente', e.target.value); ponerCambio(k.id, 'proyecto', null); }}>${db.clientes.filter((x) => !x.privado).map((x) => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}</select></label>
          <label class="ob-campo"><span>Proyecto</span><select class="control" disabled=${!editable} value=${l.cambios.proyecto || ''} onChange=${(e) => ponerCambio(k.id, 'proyecto', e.target.value || null)}><option value="">Elige…</option>${proyectosDe(cli).map((p) => html`<option key=${p.id} value=${p.id}>${p.nombre}</option>`)}</select></label>
          <label class="ob-campo"><span>Fecha</span><input type="date" class="control" disabled=${!editable} value=${l.cambios.fecha || k.fecha} onInput=${(e) => ponerCambio(k.id, 'fecha', e.target.value)} /></label>
          <label class="ob-campo"><span>Prioridad</span><select class="control" disabled=${!editable} value=${l.cambios.prioridad || k.prioridad || 'media'} onChange=${(e) => ponerCambio(k.id, 'prioridad', e.target.value)}>${PRIORIDADES.map((p) => html`<option key=${p.id} value=${p.id}>${p.nombre}</option>`)}</select></label>
        </div>`}
        ${pideConfirmar(l) && (l.confirmado
          ? html`<div class="rm-final"><span class="rm-listo">${I('check')}Listo para crear tarea</span>
              <p><b>${l.decision === 'reformular' ? (l.textoNuevo || '').trim() || k.texto : k.texto}</b></p>
              <small>${per(l.cambios?.responsable || k.responsable)?.corto || 'Sin responsable'} · ${db.clientes.find((x) => x.id === (l.cambios?.cliente || m.cliente))?.nombre || 'Spark225'}${l.cambios?.proyecto ? ' · ' + (db.proyectos.find((p) => p.id === l.cambios.proyecto)?.nombre || '') : ''} · ${fechaRelativa(l.cambios?.fecha || k.fecha)} · prioridad ${PRIORIDADES.find((p) => p.id === (l.cambios?.prioridad || k.prioridad || 'media'))?.nombre.toLowerCase()}</small>
              ${editable && html`<button class="enlace" onClick=${() => poner(k.id, {})}>Editar otra vez</button>`}</div>`
          : editable && html`<button class="btn chico prim rm-confirmar" disabled=${l.decision === 'reformular' && !(l.textoNuevo || '').trim()} onClick=${() => poner(k.id, { confirmado: true })}>Confirmar cambios</button>`)}
        <div class="rm-ops" role="radiogroup" aria-label="Qué hacer con este acuerdo">${OPCIONES.map(([d, t]) => html`<button key=${d} role="radio" aria-checked=${l.decision === d} class=${'rm-op o-' + d} disabled=${!editable}
          onClick=${() => poner(k.id, { decision: l.decision === d ? null : d, ...(d === 'reformular' && !l.textoNuevo ? { textoNuevo: k.texto } : {}) })}>${t}</button>`)}</div>
      </li>`;
    })}</ol>
    ${acuerdos.length === 0 && html`<p class="pt-vacio">Esta minuta no trae acuerdos.</p>`}
    <footer class="rm-pie">
      ${m.origen && html`<a href=${m.origen} target="_blank" rel="noopener">${I('correo')}Abrir las notas</a>`}
      <span class="rm-esp"></span>
      ${editable ? html`<button class="btn fantasma" onClick=${borrador}>Guardar borrador</button>
        <button class="btn prim" disabled=${hechos < acuerdos.length} title=${hechos < acuerdos.length ? 'Revisa y confirma todos los acuerdos primero' : ''} onClick=${archivar}>Crear ${nCrear} ${nCrear === 1 ? 'tarea' : 'tareas'} y archivar minuta</button>`
        : html`<button class="btn" onClick=${cerrar}>Cerrar</button>`}
    </footer>
  </div>`;
}
