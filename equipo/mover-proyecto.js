// Mover un proyecto (Daily 4 dic): a otro cliente, a otra cuenta o dentro de otro proyecto.
// Sus tareas y sus unidades se van con él. En Notion cambian «Cliente» y «Programa padre» (función colaborador).
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111100';
import { cuentasDe, moverProyectoLocal, etapaCliente } from './store.js?v=202612111100';
import { colaborador } from './nube.js?v=202612111100';

export function MoverProyecto({ p, ctx, cerrar }) {
  const { db, yo } = ctx;
  const [cliente, setCliente] = useState(p.cliente);
  const [cuenta, setCuenta] = useState(p.cuenta || '');
  const [programa, setPrograma] = useState(p.programa || '');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const clientes = db.clientes.filter((c) => !c.privado && !['archivado', 'terminado'].includes(etapaCliente(c)) || c.id === p.cliente).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const cuentas = cuentasDe(cliente);
  const hijos = db.proyectos.filter((u) => u.programa === p.id);
  // Dentro de: otro proyecto del mismo cliente que no sea este ni una de sus unidades.
  const padres = db.proyectos.filter((x) => x.cliente === cliente && x.id !== p.id && !String(x.id).startsWith('g-') && !x.archivado && x.programa !== p.id && x.fase !== 'terminado');
  const nTareas = db.actividades.filter((a) => !a.archivada && (a.proyecto === p.id || hijos.some((u) => u.id === a.proyecto))).length;
  const elegirCliente = (v) => { setCliente(v); setCuenta(''); setPrograma(''); };
  const cambia = cliente !== p.cliente || (cuenta || null) !== (p.cuenta || null) || (programa || null) !== (p.programa || null);

  const mover = async () => {
    setError(''); setOcupado(true);
    try {
      if (p.notionId && (cliente !== p.cliente || (programa || null) !== (p.programa || null))) {
        const r = await colaborador('proyecto_mover', { id: p.id, cliente, programa: programa || null }).catch((e) => ({ ok: false, error: e.message }));
        if (!r?.ok) { setError(r?.error || 'No se pudo mover en Notion.'); return; }
      }
      const r = moverProyectoLocal(p.id, { cliente, cuenta: cuenta || null, programa: programa || null }, yo);
      if (!r.ok) { setError(r.motivo); return; }
      ctx.registrar?.('proyectos: mover', { objeto: p.nombre, despues: { cliente, cuenta: cuenta || null, programa: programa || null } });
      ctx.toast(`Listo: «${p.nombre}» se movió${r.tareas ? ` con ${r.tareas} ${r.tareas === 1 ? 'tarea' : 'tareas'}` : ''}${p.notionId ? '. También en Notion.' : '.'}`);
      cerrar();
    } finally { setOcupado(false); }
  };

  return html`<div class="velo alto" onClick=${() => !ocupado && cerrar()}></div>
  <div class="hoja mv-hoja" role="dialog" aria-modal="true" aria-label=${'Mover ' + p.nombre}>
    <div class="fp-cab"><div class="hoja-t">Mover «${p.nombre}»</div><button class="icon-btn chico" onClick=${cerrar} disabled=${ocupado} aria-label="Cerrar">${I('x')}</button></div>
    <p class="hoja-p">Se van con él ${nTareas} ${nTareas === 1 ? 'tarea' : 'tareas'}${hijos.length ? ` y ${hijos.length} ${hijos.length === 1 ? 'unidad' : 'unidades'}` : ''}, sin importar quién las tenga.</p>
    <label class="ob-campo"><span>Cliente</span><select class="control" value=${cliente} onChange=${(e) => elegirCliente(e.target.value)}>
      ${clientes.map((c) => html`<option key=${c.id} value=${c.id}>${c.nombre}</option>`)}</select></label>
    <label class="ob-campo"><span>Cuenta</span><select class="control" value=${cuenta} onChange=${(e) => setCuenta(e.target.value)} disabled=${!cuentas.length}>
      <option value="">${cuentas.length ? 'Sin cuenta' : 'Este cliente aún no tiene cuentas'}</option>${cuentas.map((k) => html`<option key=${k.id} value=${k.id}>${k.nombre}</option>`)}</select></label>
    <label class="ob-campo"><span>Dentro de otro proyecto <small class="tenue">(opcional)</small></span><select class="control" value=${programa} onChange=${(e) => setPrograma(e.target.value)}>
      <option value="">No, va solo</option>${padres.map((x) => html`<option key=${x.id} value=${x.id}>${x.nombre}</option>`)}</select></label>
    ${error && html`<p class="asis-error" role="alert">${I('alerta')}${error}</p>`}
    <div class="fp-pie"><button class="btn fantasma" onClick=${cerrar} disabled=${ocupado}>Cancelar</button>
      <button class="btn prim" onClick=${mover} disabled=${ocupado || !cambia}>${ocupado ? 'Moviendo…' : 'Mover'}</button></div>
  </div>`;
}
