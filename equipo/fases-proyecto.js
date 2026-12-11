// «Organizar fases» de un proyecto (3 dic): ordenar, renombrar, agregar, quitar y poner fechas a cada fase.
// Todo se edita en borrador y se aplica junto al guardar. Al quitar una fase con tareas, sus tareas pasan a otra.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { fasesProyecto, organizarFases, vigentes, fueraDeFase } from './store.js?v=202612111300';
import { I } from './ui.js?v=202612111300';

const fmtDia = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' });

let n = 0;
const llave = () => 'f' + ++n;

export function OrganizarFases({ p, yo, toast, cerrar }) {
  const [filas, setFilas] = useState(() => fasesProyecto(p.id).map((f) => ({ ...f, orig: f.nombre, k: llave() })));
  const [quitadas, setQuitadas] = useState([]); // [{ nombre, destino, tareas }]
  const [nueva, setNueva] = useState('');
  const [arrastra, setArrastra] = useState(null);
  const [error, setError] = useState('');
  const tareas = vigentes().filter((a) => a.proyecto === p.id);
  const cuenta = (nombre) => tareas.filter((a) => a.fasePlan === nombre).length;

  const cambiar = (k, campo, v) => { setError(''); setFilas((l) => l.map((f) => (f.k === k ? { ...f, [campo]: v } : f))); };
  const mover = (desde, hasta) => setFilas((l) => { if (hasta < 0 || hasta >= l.length) return l; const c = [...l]; const [x] = c.splice(desde, 1); c.splice(hasta, 0, x); return c; });
  const agregar = (e) => {
    e?.preventDefault();
    const t = nueva.trim(); if (!t) return;
    if (filas.some((f) => f.nombre.trim().toLowerCase() === t.toLowerCase())) return setError(`Ya hay una fase «${t}».`);
    setFilas((l) => [...l, { nombre: t, orig: null, inicio: null, fin: null, k: llave() }]); setNueva(''); setError('');
  };
  const quitar = (f) => {
    const resto = filas.filter((x) => x.k !== f.k);
    const i = filas.indexOf(f);
    const n = f.orig ? cuenta(f.orig) : 0;
    setFilas(resto);
    if (f.orig) setQuitadas((q) => [...q, { nombre: f.orig, visible: f.nombre, tareas: n, destino: n ? (resto[i] || resto[i - 1])?.orig || (resto[i] || resto[i - 1])?.nombre || '' : '' }]);
  };
  const deshacer = (q) => {
    setQuitadas((l) => l.filter((x) => x !== q));
    setFilas((l) => [...l, { nombre: q.visible, orig: q.nombre, inicio: null, fin: null, k: llave() }]);
  };
  // El destino se guarda por el nombre original de la fase (para seguirla aunque se renombre).
  const destinos = filas.map((f) => ({ id: f.orig || f.nombre, nombre: f.nombre }));

  const guardar = () => {
    const nombres = filas.map((f) => f.nombre.trim());
    if (nombres.some((x) => !x)) return setError('Toda fase necesita nombre.');
    const rep = nombres.find((x, i) => nombres.findIndex((y) => y.toLowerCase() === x.toLowerCase()) !== i);
    if (rep) return setError(`Hay dos fases con el nombre «${rep}».`);
    const mal = filas.find((f) => f.inicio && f.fin && f.inicio > f.fin);
    if (mal) return setError(`En «${mal.nombre}» la fecha de fin es antes que la de inicio.`);
    const sinDestino = quitadas.find((q) => q.tareas && q.destino === '');
    if (sinDestino) return setError(`Elige a dónde pasan las ${sinDestino.tareas} tareas de «${sinDestino.visible}».`);
    const quitar = quitadas.map((q) => ({ nombre: q.nombre, destino: q.destino === '__sin' ? null : q.destino || null }));
    const { movidas } = organizarFases(p.id, filas.map((f) => ({ nombre: f.nombre.trim(), orig: f.orig, inicio: f.inicio, fin: f.fin })), quitar, yo);
    const fuera = vigentes().filter((a) => a.proyecto === p.id && a.estatus !== 'hecho' && fueraDeFase(a)).length;
    toast((movidas ? `Fases guardadas · ${movidas} ${movidas === 1 ? 'tarea movida' : 'tareas movidas'} (también en Notion)` : 'Fases guardadas')
      + (fuera ? ` · ${fuera} ${fuera === 1 ? 'tarea queda' : 'tareas quedan'} fuera de las fechas de su fase (marcadas en rojo)` : ''));
    cerrar();
  };

  return html`
    <div class="velo alto" onClick=${cerrar}></div>
    <div class="hoja fp" role="dialog" aria-modal="true" aria-label="Organizar fases">
      <div class="fp-cab"><div class="hoja-t">Fases de ${p.nombre}</div><button class="icon-btn chico" onClick=${cerrar} aria-label="Cerrar">${I('x')}</button></div>
      <p class="hoja-p">Arrastra para ordenarlas. Los cambios de nombre y las tareas movidas también se aplican en Notion, solo en este proyecto.</p>
      <ol class="fp-lista">${filas.map((f, i) => html`<li key=${f.k} class=${'fp-fila' + (arrastra === f.k ? ' arrastra' : '')} draggable="true"
          onDragStart=${(e) => { setArrastra(f.k); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', f.k); }}
          onDragOver=${(e) => { e.preventDefault(); if (arrastra && arrastra !== f.k) { const d = filas.findIndex((x) => x.k === arrastra); mover(d, i); } }}
          onDragEnd=${() => setArrastra(null)}>
          <span class="fp-asa" aria-hidden="true">⋮⋮</span>
          <span class="fp-n num">${i + 1}</span>
          <input class="control fp-nombre" value=${f.nombre} aria-label=${`Nombre de la fase ${i + 1}`} onInput=${(e) => cambiar(f.k, 'nombre', e.target.value)} />
          <span class="fp-fechas"><label class="fp-fecha"><span>Inicio</span><input type="date" class="control fecha-mini" value=${f.inicio || ''} onInput=${(e) => cambiar(f.k, 'inicio', e.target.value || null)} /></label>
          <label class="fp-fecha"><span>Fin</span><input type="date" class="control fecha-mini" value=${f.fin || ''} min=${f.inicio || ''} onInput=${(e) => cambiar(f.k, 'fin', e.target.value || null)} /></label></span>
          <small class="fp-cuenta tenue">${f.orig ? cuenta(f.orig) : 0} tareas</small>
          <span class="fp-acc">
            <button class="icon-btn chico" onClick=${() => mover(i, i - 1)} disabled=${i === 0} aria-label="Subir">${I('flecha', 'rot-arriba')}</button>
            <button class="icon-btn chico" onClick=${() => mover(i, i + 1)} disabled=${i === filas.length - 1} aria-label="Bajar">${I('flecha', 'rot-abajo')}</button>
            <button class="icon-btn chico peligro" onClick=${() => quitar(f)} aria-label=${`Quitar la fase ${f.nombre}`} title="Quitar la fase">${I('basura')}</button>
          </span>
        </li>`)}</ol>
      <form class="fp-nueva" onSubmit=${agregar}>${I('mas')}<input class="control sutil" placeholder="Nueva fase, p. ej. Setup" value=${nueva} onInput=${(e) => setNueva(e.target.value)} aria-label="Nombre de la fase nueva" />
        ${nueva.trim() && html`<button class="btn chico prim">Agregar</button>`}</form>
      ${quitadas.length > 0 && html`<div class="fp-quitadas"><div class="hoja-t chico">Se quitan al guardar</div>${quitadas.map((q) => html`<div key=${q.nombre} class="fp-q">
        <span><b>${q.visible}</b>${q.tareas ? ` · sus ${q.tareas} ${q.tareas === 1 ? 'tarea pasa' : 'tareas pasan'} a` : ' · sin tareas'}</span>
        ${q.tareas > 0 && html`<select class="control chico" value=${q.destino} onChange=${(e) => setQuitadas((l) => l.map((x) => (x === q ? { ...x, destino: e.target.value } : x)))}>
          <option value="">Elige la fase…</option>${destinos.map((d) => html`<option key=${d.id} value=${d.id}>${d.nombre}</option>`)}<option value="__sin">Sin fase</option></select>`}
        <button class="enlace" onClick=${() => deshacer(q)}>Deshacer</button></div>`)}</div>`}
      ${error && html`<p class="asis-error" role="alert">${I('alerta')}${error}</p>`}
      <div class="fp-pie"><button class="btn fantasma" onClick=${cerrar}>Cancelar</button><button class="btn prim" onClick=${guardar}>Guardar fases</button></div>
    </div>`;
}

// Texto corto del rango de fechas de una fase: «3 dic – 16 dic».
export function rangoFase(f) {
  if (!f || (!f.inicio && !f.fin)) return '';
  const c = (d) => fmtDia.format(new Date(d + 'T12:00:00')).replace(/\./g, '');
  return `${f.inicio ? c(f.inicio) : '…'} – ${f.fin ? c(f.fin) : '…'}`;
}
