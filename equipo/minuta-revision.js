// Revisión de minuta (Daily 4 dic): cada quien acepta o rechaza SUS acuerdos, uno por uno.
// Aceptar abre la tarea con todo lo que trae el acuerdo para completar sus campos; la tarea se crea al guardarla
// y la minuta vuelve a abrirse para seguir. Rechazar se guarda al momento (se puede deshacer).
// «Ya terminé» saca la minuta de tu lista; se archiva sola cuando nadie tiene nada abierto.
import { html } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar, fechaRelativa } from './ui.js?v=202612081730';
import { revisorDe, organizadorDe, minutaPrivada, esAdmin, acuerdoAbierto, acuerdoEsMio, puedeDecidir, misAcuerdosAbiertos, cerradaPara,
  borradorDeAcuerdo, rechazarAcuerdo, cerrarMinutaPara, reabrirMinuta, minutaDuplicada, tareaExistente, marcarEsOtra } from './store.js?v=202612081730';

export function RevisionMinuta({ id, ctx, cerrar }) {
  const { db, yo } = ctx;
  const m = db.minutas.find((x) => x.id === id);
  if (!m) return null;
  const c = db.clientes.find((x) => x.id === m.cliente);
  const per = (pid) => db.personas.find((p) => p.id === pid);
  const acuerdos = m.acuerdos || [];
  const mios = acuerdos.filter((k) => acuerdoEsMio(m, k, yo));
  const otros = acuerdos.filter((k) => !acuerdoEsMio(m, k, yo));
  const abiertosMios = misAcuerdosAbiertos(m, yo).length;
  const decididos = acuerdos.filter((k) => !acuerdoAbierto(k) || tareaExistente(m, k)).length;
  const admin = esAdmin(yo);

  const aceptar = (k) => { const b = borradorDeAcuerdo(m.id, k.id, yo); if (!b) return; cerrar(); ctx.abrirBorrador(b, m.id); };
  const rechazar = (k) => { const r = rechazarAcuerdo(m.id, k.id, yo); if (!r.ok) return ctx.toast(r.motivo); ctx.toast('Rechazado', { texto: 'Deshacer', f: () => rechazarAcuerdo(m.id, k.id, yo, true) }); };
  const terminar = () => {
    const r = cerrarMinutaPara(m.id, yo); if (!r.ok) return;
    ctx.toast(r.rechazadas ? `Listo · ${r.rechazadas} ${r.rechazadas === 1 ? 'acuerdo quedó rechazado' : 'acuerdos quedaron rechazados'}` : 'Listo · ya no te sale'); cerrar();
  };

  const fila = (k) => {
    const resp = per(k.responsable);
    const tarea = k.tarea && db.actividades.find((a) => a.id === k.tarea);
    const puede = puedeDecidir(m, k, yo);
    const ya = tareaExistente(m, k);
    const estado = k.tarea ? 'hecho' : k.decision === 'descartar' ? 'rechazado' : ya ? 'existe' : 'abierto';
    return html`<li key=${k.id} class=${'rm-k e-' + estado}>
      <div class="rm-k-txt">
        <p class=${'rm-txt' + (estado === 'rechazado' ? ' tachado' : '')}>${tarea?.titulo || k.texto}</p>
        ${k.detalle && estado === 'abierto' && html`<p class="rm-det">${k.detalle}</p>`}
        ${estado === 'existe' && html`<p class="rm-det">Ya existe la tarea «${ya.titulo}»</p>`}
        <p class="rm-sug">${resp ? html`<${Avatar} p=${resp} /> ${resp.corto}` : 'Sin responsable del equipo'}${k.fecha ? ' · ' + fechaRelativa(tarea?.fecha || k.fecha) : ''}</p>
      </div>
      <div class="rm-k-acc">
        ${estado === 'hecho' ? html`<button class="hm-ok" onClick=${() => { cerrar(); ctx.abrir(k.tarea); }}>${I('check')}Tarea creada</button>`
        : estado === 'existe' ? html`<button class="hm-ok" title=${'Ya existe: ' + ya.titulo} onClick=${() => { cerrar(); ctx.abrir(ya.id); }}>${I('check')}Ya está en tareas</button>
            ${acuerdoEsMio(m, k, yo) && !m.archivada && html`<button class="enlace" onClick=${() => marcarEsOtra(m.id, k.id)}>Es otra</button>`}`
        : estado === 'rechazado' ? html`<span class="rm-rech">Rechazado${k.decidio?.por && !mismo(k.decidio.por) ? ` por ${per(k.decidio.por)?.corto || ''}` : ''}</span>
            ${(acuerdoEsMio(m, k, yo) || admin) && !m.archivada && html`<button class="enlace" onClick=${() => rechazarAcuerdo(m.id, k.id, yo, true)}>Deshacer</button>`}`
        : puede ? html`<button class="btn chico" onClick=${() => rechazar(k)}>Rechazar</button><button class="btn chico prim" onClick=${() => aceptar(k)}>${I('check')}Aceptar</button>`
        : html`<span class="tenue">Lo decide ${resp?.corto || per(revisorDe(m))?.corto || 'quien revisa'}</span>`}
      </div>
    </li>`;
  };
  const mismo = (pid) => pid === yo;

  return html`<div class="velo alto" onClick=${cerrar}></div>
  <div class="hoja rm-hoja" role="dialog" aria-modal="true" aria-label=${'Revisar ' + m.titulo}>
    <header class="rm-cab">
      <div><p class="rm-meta">${c?.nombre || 'Spark225'} · ${new Date(m.fecha).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}${minutaPrivada(m) ? html` · ${I('candado')} solo sus asistentes` : ''}</p>
        <h2>${m.titulo}</h2>
        <div class="rm-asis">${(m.asistentes || []).map((pid) => per(pid) && html`<${Avatar} key=${pid} p=${per(pid)} />`)}
          <small>Organiza ${per(organizadorDe(m))?.corto || '—'}${m.archivada ? ' · archivada' : ''}${minutaDuplicada(m) ? ' · hay otra versión de esta junta con más acuerdos' : ''}</small></div></div>
      <div class="rm-avance"><b class="num">${decididos} de ${acuerdos.length}</b><span>decididos</span><i style=${`--p:${acuerdos.length ? (decididos / acuerdos.length) * 100 : 0}%`}></i></div>
    </header>
    ${m.resumen && html`<p class="rm-res">${m.resumen}</p>`}
    ${mios.length > 0 && html`<h3 class="rm-sec">Tuyos <small>${abiertosMios ? `${abiertosMios} por decidir` : 'todo decidido'}</small></h3><ol class="rm-lista">${mios.map(fila)}</ol>`}
    ${otros.length > 0 && html`<h3 class="rm-sec">${mios.length ? 'De los demás' : 'Acuerdos'} <small>cada quien decide los suyos</small></h3><ol class="rm-lista">${otros.map(fila)}</ol>`}
    ${acuerdos.length === 0 && html`<p class="pt-vacio">Esta minuta no trae acuerdos.</p>`}
    <footer class="rm-pie">
      ${m.origen && html`<a href=${m.origen} target="_blank" rel="noopener">${I('correo')}Abrir las notas</a>`}
      <span class="rm-esp"></span>
      ${admin && m.archivada && html`<button class="btn fantasma" onClick=${() => { reabrirMinuta(m.id, yo); ctx.toast('Minuta reabierta'); }}>Reabrir</button>`}
      ${!m.archivada && !cerradaPara(m, yo) && mios.length > 0
        ? html`<button class="btn prim" onClick=${terminar} title=${abiertosMios ? 'Lo tuyo que no aceptaste queda rechazado' : ''}>${abiertosMios ? `Ya terminé · rechazar ${abiertosMios} ${abiertosMios === 1 ? 'pendiente' : 'pendientes'}` : 'Ya terminé'}</button>`
        : html`<button class="btn" onClick=${cerrar}>Cerrar</button>`}
    </footer>
  </div>`;
}
