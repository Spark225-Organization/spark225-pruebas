// «Lo que necesita» (3 dic): tareas ligadas (espera a que terminen) e insumos (qué hace falta y de quién).
// Se edita en el borrador del panel y se guarda con «Guardar»; los avisos salen al guardar (store.actualizar).
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar } from './ui.js?v=202612041530';
import { vigentes, dependenciasDe, detieneA, creariaCiclo } from './store.js?v=202612041530';

const uid = () => Math.random().toString(36).slice(2, 9);

const ESTADO = { pendiente: 'Por iniciar', en_curso: 'En curso', revision: 'En revisión', bloqueado: 'En pausa', esperando: 'En revisión', hecho: 'Terminada' };

export function LoQueNecesita({ b, set, db, yo, abrir }) {
  const [q, setQ] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [texto, setTexto] = useState('');
  const [de, setDe] = useState('');
  const [externo, setExterno] = useState('');
  const per = (id) => db.personas.find((p) => p.id === id);
  const todas = vigentes();
  const tarea = (id) => todas.find((a) => a.id === id);
  const ligadas = dependenciasDe(b).map(tarea).filter(Boolean);
  const detiene = b.id ? detieneA(b.id) : [];
  const insumos = b.insumos || [];
  const abiertas = ligadas.filter((a) => a.estatus !== 'hecho').length;
  const pendientes = insumos.filter((n) => !n.recibido).length;

  // Buscador: primero las del mismo proyecto, luego el resto; sin la propia, las ya ligadas ni las que harían círculo.
  const ya = new Set(dependenciasDe(b));
  const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const candidatas = buscando ? todas.filter((a) => a.id !== b.id && !ya.has(a.id) && a.estatus !== 'hecho' && (!q.trim() || norm(a.titulo).includes(norm(q.trim()))) && !(b.id && creariaCiclo(b.id, a.id)))
    .sort((x, y) => (y.proyecto === b.proyecto) - (x.proyecto === b.proyecto) || (x.fecha || '').localeCompare(y.fecha || '')).slice(0, 8) : [];
  const ligar = (a) => { set('dependencias', [...dependenciasDe(b), a.id]); setQ(''); setBuscando(false); };
  const desligar = (id) => { set('dependencias', dependenciasDe(b).filter((x) => x !== id)); if (b.dependeDe === id) set('dependeDe', null); };

  const agregar = (e) => {
    e?.preventDefault();
    const t = texto.trim(); if (!t) return;
    const n = { id: uid(), texto: t, de: de && de !== '__ext' ? de : null, externo: de === '__ext' ? externo.trim() || 'Externo' : null, pidio: yo, cuando: new Date().toISOString(), recibido: null };
    set('insumos', [...insumos, n]); setTexto(''); setExterno('');
  };
  const recibir = (n) => set('insumos', insumos.map((x) => (x.id === n.id ? { ...x, recibido: x.recibido ? null : new Date().toISOString() } : x)));
  const quitar = (n) => set('insumos', insumos.filter((x) => x.id !== n.id));
  const quien = (n) => (n.de ? per(n.de)?.corto || n.de : n.externo || 'Sin asignar');

  return html`<section class="ln">
    <div class="ln-cab"><b>Lo que necesita</b>
      ${abiertas || pendientes ? html`<small class="ln-res">${[abiertas && `espera ${abiertas} ${abiertas === 1 ? 'tarea' : 'tareas'}`, pendientes && `${pendientes} ${pendientes === 1 ? 'insumo pendiente' : 'insumos pendientes'}`].filter(Boolean).join(' · ')}</small>` : html`<small class="tenue">Nada la detiene</small>`}</div>

    <div class="ln-sub">Espera a que terminen</div>
    ${ligadas.length > 0 && html`<ul class="ln-lista">${ligadas.map((a) => html`<li key=${a.id} class=${'ln-t' + (a.estatus === 'hecho' ? ' lista' : '')}>
      ${I(a.estatus === 'hecho' ? 'check' : 'cadena')}
      <button class="enlace ln-tit" onClick=${() => abrir?.(a.id)} title="Abrir esta tarea">${a.titulo}</button>
      <small class="ln-est">${ESTADO[a.estatus] || a.estatus}</small>${per(a.responsable) && html`<${Avatar} p=${per(a.responsable)} />`}
      <button class="icon-btn chico" onClick=${() => desligar(a.id)} aria-label=${`Ya no esperar a «${a.titulo}»`}>${I('x')}</button></li>`)}</ul>`}
    ${buscando ? html`<div class="ln-buscar">
        <input class="control" autofocus placeholder="Busca la tarea por su nombre" value=${q} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Escape') { e.stopPropagation(); setBuscando(false); } if (e.key === 'Enter' && candidatas[0]) { e.preventDefault(); ligar(candidatas[0]); } }} aria-label="Buscar tarea para ligar" />
        <ul class="ln-ops">${candidatas.map((a) => html`<li key=${a.id}><button onClick=${() => ligar(a)}>
          <span>${a.titulo}</span><small class="tenue">${a.proyecto === b.proyecto ? 'Este proyecto' : db.proyectos.find((p) => p.id === a.proyecto)?.nombre || ''}${per(a.responsable) ? ` · ${per(a.responsable).corto}` : ''}</small></button></li>`)}
          ${!candidatas.length && html`<li class="tenue ln-vacio">No hay tareas abiertas con ese nombre.</li>`}</ul>
        <button class="enlace" onClick=${() => setBuscando(false)}>Cancelar</button></div>`
      : html`<button class="enlace ln-mas" onClick=${() => setBuscando(true)}>${I('mas')}Ligar a otra tarea</button>`}

    <div class="ln-sub">Insumos</div>
    ${insumos.length > 0 && html`<ul class="ln-lista">${insumos.map((n) => html`<li key=${n.id} class=${'ln-i' + (n.recibido ? ' lista' : '')}>
      <label class="ln-chk"><input type="checkbox" checked=${!!n.recibido} onChange=${() => recibir(n)} aria-label=${`Marcar «${n.texto}» como recibido`} /><span>${n.texto}</span></label>
      <small class="ln-de">${n.de && per(n.de) ? html`<${Avatar} p=${per(n.de)} />` : null}${quien(n)}</small>
      <button class="icon-btn chico" onClick=${() => quitar(n)} aria-label=${`Quitar «${n.texto}»`}>${I('x')}</button></li>`)}</ul>`}
    <form class="ln-nuevo" onSubmit=${agregar}>
      <input class="control sutil" placeholder="+ Qué hace falta (p. ej. aprobación del médico)" value=${texto} onInput=${(e) => setTexto(e.target.value)} aria-label="Qué hace falta" />
      ${texto.trim() && html`<select class="control chico" value=${de} onChange=${(e) => setDe(e.target.value)} aria-label="De quién">
        <option value="">De quién…</option>${db.personas.filter((p) => !p.suspendido && !p.espejoDe).map((p) => html`<option key=${p.id} value=${p.id}>${p.id === yo ? `${p.corto} (yo)` : p.corto}</option>`)}<option value="__ext">Alguien externo…</option></select>
        ${de === '__ext' && html`<input class="control chico" placeholder="Cliente, proveedor…" value=${externo} onInput=${(e) => setExterno(e.target.value)} aria-label="Quién (externo)" />`}
        <button class="btn chico prim">Agregar</button>`}
    </form>

    ${detiene.length > 0 && html`<div class="ln-sub">Esta tarea detiene a</div>
      <ul class="ln-lista">${detiene.map((a) => html`<li key=${a.id} class="ln-t">${I('alerta')}
        <button class="enlace ln-tit" onClick=${() => abrir?.(a.id)}>${a.titulo}</button>${per(a.responsable) && html`<${Avatar} p=${per(a.responsable)} />`}</li>`)}</ul>`}
  </section>`;
}
