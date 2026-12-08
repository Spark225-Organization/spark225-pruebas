// Operación (Daily 4 dic): el tablero de Strategic Operations de Notion, dentro del Portal y solo para administradores.
// Lo que Inicio no tiene: estancadas, entregas a 7 días, en revisión, alta prioridad, la vista por responsable
// y los huecos de gobierno (tareas sin responsable, fecha, proyecto o prioridad), que aquí mismo se corrigen en grupo.
// Cada número abre exactamente las tareas que cuenta.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar, fechaRelativa } from './ui.js?v=202612081730';
import { hoyISO, PRIORIDADES } from './datos.js?v=202612081730';
import { datosOperacion, huecosDe, diasTarde, mismaPersona, masivoReasignar, masivoFecha, actualizar } from './store.js?v=202612081730';
import { HojaDetalle } from './inicio-portal.js?v=202612081730';

const INDICADORES = [
  { k: 'activas', t: 'Tareas activas', s: 'abiertas del equipo' },
  { k: 'vencidas', t: 'Vencidas', s: 'sin contar espera de OC', alerta: true },
  { k: 'revision', t: 'En revisión', s: 'esperan aprobación' },
  { k: 'estancadas', t: 'Estancadas', s: 'sin movimiento en 7 días', alerta: true },
  { k: 'proximas', t: 'Entregas · 7 días', s: 'vencen esta semana' },
  { k: 'cerradas', t: 'Cerradas · 7 días', s: 'entregadas', bien: true },
  { k: 'huecos', t: 'Huecos de gobierno', s: 'les falta un dato clave', alerta: true },
  { k: 'alta', t: 'Prioridad alta', s: 'abiertas' },
];
const COLUMNAS = [['activas', 'Abiertas'], ['vencidas', 'Vencidas'], ['proximas', 'Próx. 7 d'], ['cerradas', 'Cerradas 7 d'], ['revision', 'En revisión'], ['estancadas', 'Estancadas'], ['alta', 'Alta']];
const HUECOS = [['responsable', 'Sin responsable'], ['fecha', 'Sin fecha'], ['proyecto', 'Sin proyecto'], ['prioridad', 'Sin prioridad']];

export function Operacion({ ctx }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const [detalle, setDetalle] = useState(null);
  const [hueco, setHueco] = useState(null);
  // Weekly 7 dic: todo el equipo lo usa (cada quien ve y corrige las tareas que le son visibles); solo quedan fuera médicos y cuentas sin aprobar.
  const quien = db.personas.find((p) => p.id === yo);
  if (!quien || quien.permiso === 'medico' || quien.permiso === 'pendiente') return html`<div class="vacio">${I('candado')}<p>El tablero de operación es para el equipo de Spark225.</p><a class="btn" href="#/">Ir a Inicio</a></div>`;
  const d = datosOperacion(yo, hoy);
  const t = (k) => INDICADORES.find((x) => x.k === k);
  const ver = (k, tareas, quien) => tareas.length && setDetalle({ titulo: t(k)?.t + (quien ? ` · ${quien}` : ''), sub: t(k)?.s, tareas });

  // Por responsable: el equipo activo y una fila para lo que no tiene a nadie del Portal.
  const gente = db.personas.filter((p) => !p.espejoDe && !p.suspendido && p.permiso !== 'medico' && p.permiso !== 'pendiente');
  const de = (p) => (l) => l.filter((a) => mismaPersona(a.responsable, p.id));
  const filas = gente.map((p) => ({ p, f: de(p) })).map((x) => ({ ...x, n: x.f(d.activas).length })).filter((x) => x.n || x.f(d.cerradas).length).sort((a, b) => b.n - a.n);
  const sinNadie = (l) => l.filter((a) => !gente.some((p) => mismaPersona(a.responsable, p.id)));
  const maxAbiertas = Math.max(1, ...filas.map((x) => x.n), sinNadie(d.activas).length);

  const prioritarias = d.vencidas.filter((a) => a.prioridad === 'alta').sort((a, b) => diasTarde(b, hoy) - diasTarde(a, hoy));
  const porHueco = Object.fromEntries(HUECOS.map(([k]) => [k, d.huecos.filter((a) => huecosDe(a).includes(k))]));
  const cli = (a) => db.clientes.find((c) => c.id === a.cliente)?.nombre || 'Spark225';
  const proy = (a) => db.proyectos.find((p) => p.id === a.proyecto && !String(p.id).startsWith('g-'))?.nombre;

  const celda = (l, k, quien, cls = '') => html`<td class=${'num ' + cls}>${l.length ? html`<button class="op-n" onClick=${() => ver(k, l, quien)}>${l.length}</button>` : html`<span class="op-cero">·</span>`}</td>`;

  return html`<div class="operacion">
    <header class="cab-inicio"><div class="cab-dia"><h1>Operación</h1><span class="sub">Todo el equipo · cada número abre sus tareas</span></div></header>

    <section class="op-ind" aria-label="Indicadores">${INDICADORES.map((x) => { const l = d[x.k];
      return html`<button key=${x.k} class=${'op-tile' + (x.alerta && l.length ? ' alerta' : '') + (x.bien && l.length ? ' bien' : '')} onClick=${() => (x.k === 'huecos' ? setHueco('todos') : ver(x.k, l))} disabled=${!l.length}>
        <span class="op-t">${x.t}</span><b class="num">${l.length}</b><small>${x.s}</small></button>`; })}</section>

    <section class="pt-panel op-panel" aria-label="Por responsable">
      <h2 class="pt-h">Por responsable</h2>
      <div class="op-tabla-caja"><table class="op-tabla">
        <thead><tr><th>Persona</th>${COLUMNAS.map(([, n]) => html`<th class="num">${n}</th>`)}</tr></thead>
        <tbody>
          ${filas.map(({ p, f, n }) => html`<tr key=${p.id}>
            <th><span class="op-per"><${Avatar} p=${p} />${p.corto}</span><i class="op-barra" style=${`--w:${(n / maxAbiertas) * 100}%`}></i></th>
            ${COLUMNAS.map(([k]) => celda(f(d[k]), k, p.corto, k === 'vencidas' && f(d[k]).length ? 'rojo' : ''))}
          </tr>`)}
          ${sinNadie(d.activas).length > 0 && html`<tr class="op-sin"><th><span class="op-per">${I('alerta')}Sin responsable</span><i class="op-barra" style=${`--w:${(sinNadie(d.activas).length / maxAbiertas) * 100}%`}></i></th>
            ${COLUMNAS.map(([k]) => celda(sinNadie(d[k]), k, 'sin responsable', k === 'vencidas' && sinNadie(d[k]).length ? 'rojo' : ''))}</tr>`}
        </tbody>
      </table></div>
    </section>

    <div class="op-dos">
      <section class="pt-panel op-panel" aria-label="Vencidas de prioridad alta">
        <h2 class="pt-h">Vencidas de prioridad alta <span class="num">${prioritarias.length}</span></h2>
        ${prioritarias.length ? html`<ul class="op-lista">${prioritarias.slice(0, 12).map((a) => { const r = db.personas.find((p) => p.id === a.responsable);
          return html`<li key=${a.id}><button class="op-tarea" onClick=${() => ctx.abrir(a.id)}><b>${a.titulo}</b><small>${cli(a)}${proy(a) ? ' › ' + proy(a) : ''}</small></button>
            ${r ? html`<${Avatar} p=${r} />` : html`<span class="tenue">—</span>`}<span class="num rojo">${diasTarde(a, hoy)} d</span></li>`; })}</ul>
          ${prioritarias.length > 12 && html`<button class="enlace" onClick=${() => setDetalle({ titulo: 'Vencidas de prioridad alta', tareas: prioritarias })}>Ver las ${prioritarias.length}</button>`}`
          : html`<p class="pt-vacio">${I('check')}Ninguna tarea de prioridad alta está vencida.</p>`}
      </section>

      <section class="pt-panel op-panel" aria-label="Huecos de gobierno">
        <h2 class="pt-h">Huecos de gobierno <span class="num">${d.huecos.length}</span></h2>
        <p class="op-ayuda">Tareas abiertas a las que les falta un dato. Sin ellos no se pueden medir ni asignar. Ábrelas para corregirlas en grupo.</p>
        <ul class="op-huecos">${HUECOS.map(([k, n]) => html`<li key=${k}><button onClick=${() => setHueco(k)} disabled=${!porHueco[k].length}>
          <span>${n}</span><b class=${'num' + (porHueco[k].length ? ' ambar' : '')}>${porHueco[k].length}</b>${I('adelante')}</button></li>`)}</ul>
      </section>
    </div>

    ${detalle && html`<${HojaDetalle} d=${detalle} ctx=${ctx} hoy=${hoy} cerrar=${() => setDetalle(null)} />`}
    ${hueco && html`<${HojaHuecos} tipo=${hueco} tareas=${hueco === 'todos' ? d.huecos : porHueco[hueco]} ctx=${ctx} hoy=${hoy} cerrar=${() => setHueco(null)} />`}
  </div>`;
}

// Corregir en grupo: elegir tareas y ponerles responsable, fecha o prioridad de una vez (cada cambio llega a Notion).
function HojaHuecos({ tipo, tareas, ctx, hoy, cerrar }) {
  const { db, yo } = ctx;
  const [sel, setSel] = useState(() => new Set());
  const [quien, setQuien] = useState('');
  const [fecha, setFecha] = useState('');
  const [pri, setPri] = useState('');
  const gente = db.personas.filter((p) => !p.espejoDe && !p.suspendido && p.permiso !== 'medico' && p.permiso !== 'pendiente');
  const nombre = { todos: 'Huecos de gobierno', ...Object.fromEntries(HUECOS) }[tipo];
  const todasSel = tareas.length > 0 && tareas.every((a) => sel.has(a.id));
  const alternar = (id) => setSel((prev) => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  const ids = [...sel];
  const hecho = (n, que) => { ctx.toast(`${n} ${n === 1 ? 'tarea' : 'tareas'}: ${que}`); setSel(new Set()); };
  const aplicar = () => {
    if (quien) hecho(masivoReasignar(ids, quien, yo), 'responsable puesto');
    if (fecha) hecho(masivoFecha(ids, fecha, 'Completar datos (tablero de operación)', yo), 'fecha puesta');
    if (pri) { let n = 0; ids.forEach((id) => { actualizar(id, { prioridad: pri }, yo); n++; }); hecho(n, 'prioridad puesta'); }
    setQuien(''); setFecha(''); setPri('');
  };
  const cli = (a) => db.clientes.find((c) => c.id === a.cliente)?.nombre || 'Spark225';
  const ETQ = { responsable: 'responsable', fecha: 'fecha', proyecto: 'proyecto', prioridad: 'prioridad' };
  return html`<div class="velo" onClick=${cerrar}></div>
  <div class="hoja ip-detalle op-hh" role="dialog" aria-modal="true" aria-label=${nombre}>
    <div class="fp-cab"><div><div class="hoja-t">${nombre} <span class="num tenue">${tareas.length}</span></div>
      <p class="hoja-p">Marca las tareas y ponles lo que les falta. El proyecto se elige abriendo cada tarea.</p></div>
      <button class="icon-btn chico" onClick=${cerrar} aria-label="Cerrar">${I('x')}</button></div>
    <div class="op-acciones">
      <label class="op-todas"><input type="checkbox" checked=${todasSel} onChange=${() => setSel(todasSel ? new Set() : new Set(tareas.map((a) => a.id)))} />${sel.size ? `${sel.size} elegidas` : 'Elegir todas'}</label>
      <select class="control chico" value=${quien} onChange=${(e) => setQuien(e.target.value)} aria-label="Responsable"><option value="">Responsable…</option>${gente.map((p) => html`<option key=${p.id} value=${p.id}>${p.corto}</option>`)}</select>
      <input type="date" class="control chico" value=${fecha} min=${hoy} onInput=${(e) => setFecha(e.target.value)} aria-label="Fecha" />
      <select class="control chico" value=${pri} onChange=${(e) => setPri(e.target.value)} aria-label="Prioridad"><option value="">Prioridad…</option>${PRIORIDADES.map((p) => html`<option key=${p.id} value=${p.id}>${p.nombre}</option>`)}</select>
      <button class="btn prim chico" disabled=${!sel.size || !(quien || fecha || pri)} onClick=${aplicar}>Aplicar</button>
    </div>
    <ul class="op-hh-lista">${tareas.map((a) => { const r = db.personas.find((p) => p.id === a.responsable);
      return html`<li key=${a.id}><input type="checkbox" checked=${sel.has(a.id)} onChange=${() => alternar(a.id)} aria-label=${'Elegir ' + a.titulo} />
        <button class="op-tarea" onClick=${() => { cerrar(); ctx.abrir(a.id); }}><b>${a.titulo}</b><small>${cli(a)} · falta ${huecosDe(a).map((h) => ETQ[h]).join(', ')}</small></button>
        ${r ? html`<${Avatar} p=${r} />` : null}<span class="num tenue">${a.sinFecha ? 'sin fecha' : fechaRelativa(a.fecha)}</span></li>`; })}</ul>
  </div>`;
}
