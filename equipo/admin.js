// Panel de administrador y Modo programador · Fase A0 (1 dic 2026).
// Poderes aparte del puesto, que la base hace cumplir (tiene_poder + RLS). Todo lo que se haga con ellos
// queda en la bitácora, que solo ven quienes tienen poderes y que nadie edita ni borra desde el Portal.
import { html, useState, useEffect } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar } from './ui.js?v=202612020510';
import { tienePoder, refrescarPersonas, reasignarTareas, vigentes, restaurar, borrarDefinitivo, masivoReasignar, masivoFecha, masivoArchivar,
  cambiarRevisor, archivarSinTareas, reabrirMinuta, porRevisar, revisorDe, avanceRevision, anuncioActual, anuncioVigente, publicarAnuncio, mantenimiento, ponerMantenimiento, mismaPersona } from './store.js?v=202612020510';
import { hoyISO, sumarDias } from './datos.js?v=202612020510';
import { leerAuditoria, cargarTodo, cambiarPerfilAdmin, rechazarPersona, aprobarPersona, invitarPersona } from './nube.js?v=202612020510';

export const MODOS = {
  administrador: { nombre: 'Modo administrador', ruta: '#/admin', ico: 'ajustes', texto: 'Control total del Portal. Todo lo que hagas queda en la bitácora.' },
  programador: { nombre: 'Modo programador', ruta: '#/programador', ico: 'diseno', texto: 'Cambia el Portal sin código. Nada se publica sin «Publicar».' },
};

// Interruptores visibles (menú lateral y página «Más» en el celular).
export function Interruptores({ ctx }) {
  const { yo, modo, cambiarModo } = ctx;
  const opciones = Object.entries(MODOS).filter(([k]) => tienePoder(yo, k));
  if (!opciones.length) return null;
  return html`<div class="pd-inter">${opciones.map(([k, m]) => html`<button key=${k} class=${'pd-btn' + (modo === k ? ' on' : '')} aria-pressed=${modo === k}
    onClick=${() => cambiarModo(modo === k ? null : k)}>${I(m.ico)}<span>${modo === k ? 'Salir de ' + m.nombre.toLowerCase() : k === 'administrador' ? 'Pasar a administrador' : 'Modo programador'}</span></button>`)}</div>`;
}

// Franja de arriba mientras un modo está activo.
export function FranjaModo({ ctx }) {
  const m = MODOS[ctx.modo];
  if (!m) return null;
  return html`<div class=${'pd-franja f-' + ctx.modo} role="status">${I(m.ico)}<b>${m.nombre}</b><span>${m.texto}</span>
    <a href=${m.ruta}>Abrir panel</a><button onClick=${() => ctx.cambiarModo(null)}>Salir</button></div>`;
}

function Bitacora({ ctx, filtroAccion }) {
  const { db } = ctx;
  const [filas, setFilas] = useState(null);
  const [quien, setQuien] = useState('');
  const [error, setError] = useState('');
  const cargar = () => { setFilas(null); leerAuditoria({ limite: 150, quien: quien || null, accion: filtroAccion || null }).then(setFilas).catch((e) => setError(e.message || 'No se pudo leer la bitácora')); };
  useEffect(cargar, [quien]);
  const per = (id) => db.personas.find((p) => p.id === id);
  const fmt = (iso) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  return html`<section class="pt-panel"><h2 class="pt-h">Bitácora${filas ? html`<span class="num">${filas.length}</span>` : null}
      <select class="control chico pd-filtro" value=${quien} onChange=${(e) => setQuien(e.target.value)} aria-label="Quién"><option value="">Todos</option>${db.personas.filter((p) => p.poderes?.length).map((p) => html`<option key=${p.id} value=${p.id}>${p.corto}</option>`)}</select></h2>
    ${error ? html`<p class="pt-vacio">${error}</p>` : !filas ? html`<p class="pt-vacio">Cargando…</p>` : !filas.length ? html`<p class="pt-vacio">Aún no hay acciones registradas.</p>`
      : html`<table class="ta-tabla"><thead><tr><th>Cuándo</th><th>Quién</th><th>Qué</th><th>Sobre</th><th>Motivo</th></tr></thead><tbody>
        ${filas.map((f) => html`<tr key=${f.id}><td class="num">${fmt(f.cuando)}</td><td>${per(f.quien) ? html`<${Avatar} p=${per(f.quien)} /> ${per(f.quien).corto}` : f.quien}</td><td>${f.accion}</td><td class="tenue">${f.objeto || ''}</td><td class="tenue">${f.motivo || ''}</td></tr>`)}
      </tbody></table>`}
  </section>`;
}

const Seccion = ({ t, d, fase, ico }) => html`<div class="pd-sec"><span class="pd-sec-ico">${I(ico)}</span><div><b>${t}</b><p>${d}</p></div><em>${fase}</em></div>`;

export function PanelAdmin({ ctx }) {
  const [pest, setPest] = useState('personas');
  if (!tienePoder(ctx.yo, 'administrador')) return html`<p class="pt-vacio">Esta sección es solo para quien tiene poder de administrador.</p>`;
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>Panel de administrador</h1><span class="sub">Control total del Portal · todo queda en la bitácora</span></div></header>
    <div class="pd-grid">
      <${Seccion} ico="ajustes" t="Configuración y salud" d="Objetivos 2027, scorecards y áreas, estado de Notion y Google, sincronizar ahora y exportar la bitácora." fase="Fase A3" />
    </div>
    <div class="pd-tabs" role="tablist">${[['personas', 'Personas y accesos'], ['tareas', 'Tareas'], ['minutas', 'Minutas'], ['papelera', 'Papelera'], ['avisos', 'Anuncio y mantenimiento'], ['bitacora', 'Bitácora']].map(([k, t]) => html`<button key=${k} role="tab" aria-selected=${pest === k} onClick=${() => setPest(k)}>${t}</button>`)}</div>
    ${pest === 'personas' && html`<${PersonasAccesos} ctx=${ctx} />`}
    ${pest === 'tareas' && html`<${TareasMasivas} ctx=${ctx} />`}
    ${pest === 'minutas' && html`<${MinutasAdmin} ctx=${ctx} />`}
    ${pest === 'papelera' && html`<${PapeleraGlobal} ctx=${ctx} />`}
    ${pest === 'avisos' && html`<${AnuncioMantenimiento} ctx=${ctx} />`}
    ${pest === 'bitacora' && html`<${Bitacora} ctx=${ctx} />`}`;
}

// ---------- Fase A1 · Personas y accesos ----------
const ROLES = { dueno: 'Dueño', admin: 'Administrador', colaborador: 'Colaborador' };
function PersonasAccesos({ ctx }) {
  const { db, yo, toast } = ctx;
  const [q, setQ] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [alta, setAlta] = useState({ nombre: '', correo: '' });
  const recargar = async () => { const { perfiles } = await cargarTodo(); refrescarPersonas(perfiles); };
  // Cada acción: se pide la base (que decide si se puede), se registra en la bitácora y se recarga.
  const hacer = async (accion, objeto, fn, extra = {}) => {
    setOcupado(true);
    try { await fn(); ctx.registrar(accion, { objeto, ...extra }); await recargar(); toast('Listo'); }
    catch (e) { toast('No se pudo: ' + (e.message || e)); }
    finally { setOcupado(false); }
  };
  const personas = db.personas.filter((p) => !q.trim() || (p.nombre + ' ' + (p.email || '') + ' ' + (p.puesto || '')).toLowerCase().includes(q.trim().toLowerCase()));
  const pend = db.pendientes || [];
  const abiertas = (id) => vigentes().filter((a) => a.responsable === id && a.estatus !== 'hecho').length;
  const motivo = (t) => { const m = prompt(t + ' · motivo (obligatorio)'); return m && m.trim() ? m.trim() : null; };
  const rol = (p, nuevo) => { if (nuevo === p.permiso) return; hacer('personas: cambió rol', p.email, () => cambiarPerfilAdmin(p.id, { permiso: nuevo }), { antes: { permiso: p.permiso }, despues: { permiso: nuevo } }); };
  const poder = (p, k) => {
    const nuevos = p.poderes.includes(k) ? p.poderes.filter((x) => x !== k) : [...p.poderes, k];
    hacer(`personas: ${p.poderes.includes(k) ? 'quitó' : 'dio'} poder ${k}`, p.email, () => cambiarPerfilAdmin(p.id, { poderes: nuevos }), { antes: { poderes: p.poderes }, despues: { poderes: nuevos } });
  };
  const suspender = (p) => {
    const m = motivo(p.suspendido ? `Reactivar a ${p.corto}` : `Suspender a ${p.corto}`); if (!m) return;
    hacer(`personas: ${p.suspendido ? 'reactivó' : 'suspendió'} acceso`, p.email, () => cambiarPerfilAdmin(p.id, { suspendido: !p.suspendido }), { motivo: m, antes: { suspendido: p.suspendido }, despues: { suspendido: !p.suspendido } });
  };
  const reasignar = (p, a) => {
    if (!a) return; const n = abiertas(p.id); const dest = db.personas.find((x) => x.id === a);
    if (!confirm(`¿Pasar ${n} tareas abiertas de ${p.corto} a ${dest?.corto}? Se quedan en su proyecto y a ${dest?.corto} le llega un aviso por cada una.`)) return;
    const m = motivo('Reasignar trabajo'); if (!m) return;
    const hechas = reasignarTareas(p.id, a, yo); ctx.registrar('personas: reasignó tareas', { objeto: p.email, motivo: m, despues: { a: dest?.email, tareas: hechas } }); toast(`${hechas} tareas reasignadas`);
  };
  const invitar = (e) => {
    e.preventDefault();
    const correo = alta.correo.trim().toLowerCase();
    if (!/^[^@\s]+@spark225\.com$/.test(correo) || !alta.nombre.trim()) return toast('Nombre y correo @spark225.com');
    const id = correo.split('@')[0].replace(/[^a-z0-9]+/g, '-');
    hacer('personas: dio de alta', correo, () => invitarPersona({ id, email: correo, nombre: alta.nombre.trim(), corto: alta.nombre.trim().split(' ')[0], permiso: 'colaborador', color: '#5C7CFA' }));
    setAlta({ nombre: '', correo: '' });
  };
  return html`<section class="pt-panel pd-personas"><h2 class="pt-h">Personas y accesos <span class="num">${db.personas.length}</span>
      <label class="mt-buscar pd-filtro">${I('buscar')}<input placeholder="Buscar persona" value=${q} onInput=${(e) => setQ(e.target.value)} /></label></h2>
    ${pend.length > 0 && html`<div class="pd-pend"><p>${I('reloj')}Esperan aprobación</p>${pend.map((p) => html`<div key=${p.id} class="pd-fila">
      <span class="pd-n"><b>${p.nombre}</b><small>${p.email}</small></span>
      <button class="btn chico prim" disabled=${ocupado} onClick=${() => hacer('personas: aprobó', p.email, () => aprobarPersona(p.id))}>Aprobar</button>
      <button class="btn chico peligro" disabled=${ocupado} onClick=${() => { if (confirm(`¿Rechazar a ${p.nombre}? Se borra su solicitud; podrá volver a pedir acceso.`)) hacer('personas: rechazó', p.email, () => rechazarPersona(p.id)); }}>Rechazar</button></div>`)}</div>`}
    <div class="pd-tabla">${personas.map((p) => { const yoMismo = p.id === yo; const n = abiertas(p.id);
      return html`<div key=${p.id} class=${'pd-fila' + (p.suspendido ? ' suspendido' : '')}>
        <span class="pd-n"><${Avatar} p=${p} /><span><b>${p.nombre}${p.espejoDe ? html` <em class="pd-tag">espejo</em>` : null}${p.suspendido ? html` <em class="pd-tag rojo">suspendido</em>` : null}</b><small>${p.email || ''} · ${p.puesto || ''} · ${n} abiertas</small></span></span>
        <select class="control chico" value=${p.permiso} disabled=${ocupado || p.permiso === 'dueno' || yoMismo} onChange=${(e) => rol(p, e.target.value)} aria-label="Rol">
          ${p.permiso === 'dueno' ? html`<option value="dueno">Dueño</option>` : html`<option value="colaborador">Colaborador</option><option value="admin">Administrador</option>`}</select>
        <span class="pd-poderes">${['administrador', 'programador'].map((k) => html`<label key=${k} class="pd-chk" title=${yoMismo && k === 'administrador' ? 'No te puedes quitar este poder a ti mismo' : ''}><input type="checkbox" checked=${p.poderes.includes(k)} disabled=${ocupado || (yoMismo && k === 'administrador')} onChange=${() => poder(p, k)} />${k === 'administrador' ? 'Admin' : 'Programador'}</label>`)}</span>
        <span class="pd-acc">
          ${!yoMismo && html`<button class="btn chico" disabled=${ocupado} onClick=${() => { const m = motivo(`Ver el Portal como ${p.corto}`); if (m) ctx.verComo(p.id, m); }}>Ver como</button>`}
          ${n > 0 && html`<select class="control chico" value="" disabled=${ocupado} onChange=${(e) => reasignar(p, e.target.value)} aria-label="Reasignar trabajo"><option value="">Reasignar…</option>${db.personas.filter((x) => x.id !== p.id && !x.suspendido && !x.espejoDe).map((x) => html`<option key=${x.id} value=${x.id}>a ${x.corto}</option>`)}</select>`}
          ${!yoMismo && html`<button class=${'btn chico' + (p.suspendido ? '' : ' peligro')} disabled=${ocupado} onClick=${() => suspender(p)}>${p.suspendido ? 'Reactivar' : 'Suspender'}</button>`}
        </span></div>`; })}</div>
    <form class="pd-alta" onSubmit=${invitar}><b>Dar de alta</b>
      <input class="control chico" placeholder="Nombre" value=${alta.nombre} onInput=${(e) => setAlta({ ...alta, nombre: e.target.value })} />
      <input class="control chico" type="email" placeholder="correo@spark225.com" value=${alta.correo} onInput=${(e) => setAlta({ ...alta, correo: e.target.value })} />
      <button class="btn chico" type="submit" disabled=${ocupado}>${I('mas')}Dar de alta</button></form>
    <p class="pt-nota">Suspender corta su acceso en la base (no ve ni escribe nada) sin borrar su perfil ni sus tareas. «Ver como» es solo lectura: lo privado de esa persona sigue oculto y nada se guarda.</p>
  </section>`;
}

// ---------- Fase A2 · Tareas: acciones masivas ----------
function TareasMasivas({ ctx }) {
  const { db, yo, toast } = ctx;
  const hoy = hoyISO();
  const [f, setF] = useState({ persona: '', cliente: '', estado: 'vencidas', q: '' });
  const [sel, setSel] = useState(new Set());
  const [destino, setDestino] = useState('');
  const [fecha, setFecha] = useState(sumarDias(hoy, 7));
  const lista = vigentes().filter((a) => a.estatus !== 'hecho' && !a.personal && a.cliente !== 'personal'
    && (!f.persona || mismaPersona(a.responsable, f.persona)) && (!f.cliente || a.cliente === f.cliente)
    && (f.estado === 'todas' || (f.estado === 'vencidas' ? !a.sinFecha && a.fecha < hoy : f.estado === 'sinfecha' ? a.sinFecha : f.estado === 'espera' ? a.estatus === 'bloqueado' : true))
    && (!f.q.trim() || (a.titulo || '').toLowerCase().includes(f.q.trim().toLowerCase()))).sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
  const ids = [...sel].filter((id) => lista.some((a) => a.id === id));
  const alternar = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const motivo = (t) => { const m = prompt(`${t} · motivo (obligatorio)`); return m && m.trim() ? m.trim() : null; };
  const aplicar = (accion, fn, extra) => {
    if (!ids.length) return toast('Elige al menos una tarea');
    const m = motivo(`${accion} ${ids.length} tareas`); if (!m) return;
    if (!confirm(`¿${accion} ${ids.length} ${ids.length === 1 ? 'tarea' : 'tareas'}? Los cambios llegan a Notion.`)) return;
    const n = fn(m); ctx.registrar('tareas: ' + accion.toLowerCase() + ' en bloque', { objeto: `${n} tareas`, motivo: m, despues: { ids, ...extra } });
    setSel(new Set()); toast(`${n} ${n === 1 ? 'tarea' : 'tareas'} · listo`);
  };
  return html`<section class="pt-panel"><h2 class="pt-h">Acciones masivas sobre tareas <span class="num">${lista.length}</span></h2>
    <div class="pd-filtros">
      <select class="control chico" value=${f.estado} onChange=${(e) => setF({ ...f, estado: e.target.value })}><option value="vencidas">Vencidas</option><option value="sinfecha">Sin fecha</option><option value="espera">En espera</option><option value="todas">Todas las abiertas</option></select>
      <select class="control chico" value=${f.persona} onChange=${(e) => setF({ ...f, persona: e.target.value })}><option value="">Todas las personas</option>${db.personas.filter((p) => !p.espejoDe).map((p) => html`<option key=${p.id} value=${p.id}>${p.corto}</option>`)}</select>
      <select class="control chico" value=${f.cliente} onChange=${(e) => setF({ ...f, cliente: e.target.value })}><option value="">Todos los clientes</option>${db.clientes.filter((c) => !c.privado).map((c) => html`<option key=${c.id} value=${c.id}>${c.nombre}</option>`)}</select>
      <label class="mt-buscar">${I('buscar')}<input placeholder="Buscar tarea" value=${f.q} onInput=${(e) => setF({ ...f, q: e.target.value })} /></label>
    </div>
    <div class="pd-barra-masiva"><b>${ids.length} elegidas</b>
      <select class="control chico" value=${destino} onChange=${(e) => setDestino(e.target.value)}><option value="">Reasignar a…</option>${db.personas.filter((p) => !p.espejoDe && !p.suspendido).map((p) => html`<option key=${p.id} value=${p.id}>${p.corto}</option>`)}</select>
      <button class="btn chico" disabled=${!destino} onClick=${() => aplicar('Reasignar', () => masivoReasignar(ids, destino, yo), { a: destino })}>Reasignar</button>
      <input type="date" class="control chico" value=${fecha} onInput=${(e) => setFecha(e.target.value)} />
      <button class="btn chico" onClick=${() => aplicar('Mover fecha de', (m) => masivoFecha(ids, fecha, m, yo), { fecha })}>Mover fecha</button>
      <button class="btn chico peligro" onClick=${() => aplicar('Archivar', () => masivoArchivar(ids, yo))}>Archivar</button>
    </div>
    <table class="ta-tabla"><thead><tr><th><input type="checkbox" aria-label="Elegir todas" checked=${lista.length > 0 && ids.length === lista.length} onChange=${(e) => setSel(new Set(e.target.checked ? lista.map((a) => a.id) : []))} /></th><th>Tarea</th><th>Cliente</th><th>Responsable</th><th>Fecha</th></tr></thead><tbody>
      ${lista.slice(0, 200).map((a) => { const p = db.personas.find((x) => x.id === a.responsable); return html`<tr key=${a.id}><td><input type="checkbox" checked=${sel.has(a.id)} onChange=${() => alternar(a.id)} /></td>
        <td><button class="mt-t" onClick=${() => ctx.abrir(a.id)}>${a.titulo}</button></td><td class="tenue">${db.clientes.find((c) => c.id === a.cliente)?.nombre || ''}</td><td>${p?.corto || ''}</td><td class=${'num' + (!a.sinFecha && a.fecha < hoy ? ' rojo' : '')}>${a.sinFecha ? 'sin fecha' : a.fecha}</td></tr>`; })}
    </tbody></table>${lista.length > 200 && html`<p class="pt-nota">Se muestran 200 de ${lista.length}; usa los filtros.</p>`}
  </section>`;
}

// ---------- Fase A2 · Minutas ----------
function MinutasAdmin({ ctx }) {
  const { db, yo, toast } = ctx;
  const [ver, setVer] = useState('pendientes');
  const lista = db.minutas.filter((m) => m.fuente !== 'notion' && (ver === 'pendientes' ? porRevisar(m) : m.archivada)).slice(0, 80);
  const per = (id) => db.personas.find((p) => p.id === id);
  const hacer = (accion, m, fn) => { const r = fn(); if (!r.ok) return toast('No se pudo'); ctx.registrar('minutas: ' + accion, { objeto: m.titulo }); toast('Listo'); };
  return html`<section class="pt-panel"><h2 class="pt-h">Minutas
      <div class="segmentado chico pd-filtro">${[['pendientes', 'Por revisar'], ['archivadas', 'Archivadas']].map(([k, t]) => html`<button key=${k} aria-pressed=${ver === k} onClick=${() => setVer(k)}>${t}</button>`)}</div></h2>
    ${!lista.length ? html`<p class="pt-vacio">Nada aquí.</p>` : html`<div class="pd-tabla">${lista.map((m) => { const av = avanceRevision(m); const r = per(revisorDe(m));
      return html`<div key=${m.id} class="pd-fila"><span class="pd-n"><span><b>${m.titulo}</b><small>${new Date(m.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} · ${av.hechos} de ${av.total} revisados · le toca a ${r?.corto || '—'}</small></span></span>
        <span class="pd-acc">
          <button class="btn chico" onClick=${() => ctx.abrirMinuta(m.id)}>Abrir</button>
          ${!m.archivada && html`<select class="control chico" value="" onChange=${(e) => e.target.value && hacer('cambió quién revisa', m, () => cambiarRevisor(m.id, e.target.value, yo))}><option value="">Que la revise…</option>${db.personas.filter((p) => !p.espejoDe && !p.suspendido).map((p) => html`<option key=${p.id} value=${p.id}>${p.corto}</option>`)}</select>`}
          ${!m.archivada ? html`<button class="btn chico" onClick=${() => confirm('¿Archivar sin crear tareas? Los acuerdos sin revisar se quedan sin tarea.') && hacer('archivó sin tareas', m, () => archivarSinTareas(m.id, yo))}>Archivar sin tareas</button>`
            : html`<button class="btn chico" onClick=${() => hacer('reabrió', m, () => reabrirMinuta(m.id, yo))}>Reabrir</button>`}
        </span></div>`; })}</div>`}
    <p class="pt-nota">Solo aparecen las minutas que llegan del correo y que tu cuenta puede ver; las privadas de juntas a las que no asististe siguen ocultas.</p>
  </section>`;
}

// ---------- Fase A2 · Papelera global ----------
function PapeleraGlobal({ ctx }) {
  const { db, yo, toast } = ctx;
  const lista = db.actividades.filter((a) => a.archivada).sort((a, b) => b.archivada.localeCompare(a.archivada));
  return html`<section class="pt-panel"><h2 class="pt-h">Papelera de todo el equipo <span class="num">${lista.length}</span></h2>
    ${!lista.length ? html`<p class="pt-vacio">Vacía.</p>` : html`<table class="ta-tabla"><thead><tr><th>Tarea</th><th>Cliente</th><th>Responsable</th><th>Archivada</th><th></th></tr></thead><tbody>
      ${lista.slice(0, 200).map((a) => html`<tr key=${a.id}><td>${a.titulo}</td><td class="tenue">${db.clientes.find((c) => c.id === a.cliente)?.nombre || ''}</td><td>${db.personas.find((p) => p.id === a.responsable)?.corto || ''}</td><td class="num tenue">${a.archivada.slice(0, 10)}</td>
        <td class="pd-acc"><button class="btn chico" onClick=${() => { restaurar(a.id, yo); ctx.registrar('papelera: restauró', { objeto: a.titulo }); toast('Restaurada'); }}>Restaurar</button>
          <button class="btn chico peligro" onClick=${() => { if (!confirm(`¿Borrar para siempre «${a.titulo}»? No se puede recuperar.`)) return; const m = prompt('Motivo (obligatorio)'); if (!m || !m.trim()) return; const r = borrarDefinitivo(a.id, yo); if (r.ok) { ctx.registrar('papelera: borró para siempre', { objeto: a.titulo, motivo: m.trim(), antes: { id: a.id, cliente: a.cliente, responsable: a.responsable } }); toast('Borrada'); } }}>Borrar</button></td></tr>`)}
    </tbody></table>`}
  </section>`;
}

// ---------- Fase A2 · Anuncio para todos y modo mantenimiento ----------
function AnuncioMantenimiento({ ctx }) {
  const { yo, toast } = ctx;
  const a = anuncioActual() || {};
  const mt = mantenimiento();
  const [an, setAn] = useState({ texto: a.texto || '', tipo: a.tipo || 'info', hasta: a.hasta || '', activo: !!a.activo });
  const [msj, setMsj] = useState(mt?.mensaje || 'Estamos haciendo mejoras al Portal. Vuelve en unos minutos.');
  const publicar = (activo) => { const r = publicarAnuncio({ ...an, activo }, yo); if (!r.ok) return toast(r.motivo); setAn({ ...an, activo }); ctx.registrar(activo ? 'anuncio: publicó' : 'anuncio: retiró', { despues: { ...an, activo } }); toast(activo ? 'Anuncio publicado' : 'Anuncio retirado'); };
  const mant = (activo) => { if (activo && !confirm('Quien no tenga poderes verá un aviso de mantenimiento en lugar del Portal hasta que lo quites. ¿Activarlo?')) return; const r = ponerMantenimiento(activo, msj, yo); if (!r.ok) return toast(r.motivo); ctx.registrar(activo ? 'mantenimiento: activó' : 'mantenimiento: quitó', { despues: { mensaje: msj } }); toast(activo ? 'Modo mantenimiento activo' : 'Mantenimiento quitado'); };
  return html`<section class="pt-panel"><h2 class="pt-h">Anuncio para todo el equipo ${a.activo ? html`<em class="pd-tag">publicado</em>` : null}</h2>
      <textarea class="control" rows="2" placeholder="Ej. El viernes a las 5 pm cerramos semana: sube tus horas." value=${an.texto} onInput=${(e) => setAn({ ...an, texto: e.target.value })}></textarea>
      <div class="pd-filtros"><select class="control chico" value=${an.tipo} onChange=${(e) => setAn({ ...an, tipo: e.target.value })}><option value="info">Informativo</option><option value="alerta">Importante</option></select>
        <label class="ob-campo chico"><span>Visible hasta (opcional)</span><input type="date" class="control chico" value=${an.hasta} onInput=${(e) => setAn({ ...an, hasta: e.target.value })} /></label>
        <button class="btn chico prim" disabled=${!an.texto.trim()} onClick=${() => publicar(true)}>Publicar</button>${a.activo && html`<button class="btn chico" onClick=${() => publicar(false)}>Retirar</button>`}</div>
    </section>
    <section class="pt-panel"><h2 class="pt-h">Modo mantenimiento ${mt ? html`<em class="pd-tag rojo">activo</em>` : null}</h2>
      <input class="control" value=${msj} onInput=${(e) => setMsj(e.target.value)} />
      <div class="pd-filtros">${mt ? html`<button class="btn chico prim" onClick=${() => mant(false)}>Quitar mantenimiento</button>` : html`<button class="btn chico peligro" onClick=${() => mant(true)}>Activar mantenimiento</button>`}</div>
      <p class="pt-nota">Es un cierre de pantalla para hacer cambios con calma: quien tiene poderes sigue entrando y ve una franja. No borra ni bloquea datos.</p>
    </section>`;
}

// Franja de anuncio (todos) y pantalla de mantenimiento (quien no tiene poderes).
const leerCerrado = () => { try { return localStorage.getItem('portal-anuncio-cerrado') || ''; } catch (_) { return ''; } };
export function FranjaAnuncio({ ctx }) {
  const [cerrado, setCerrado] = useState(leerCerrado);
  const a = anuncioVigente();
  const mt = mantenimiento();
  const conPoder = tienePoder(ctx.yo, 'administrador') || tienePoder(ctx.yo, 'programador');
  return html`${mt && conPoder && html`<div class="pd-anuncio alerta" role="status">${I('alerta')}<span><b>Modo mantenimiento activo.</b> Quien no tiene poderes ve un aviso en lugar del Portal.</span><a href="#/admin">Quitarlo</a></div>`}
    ${a && cerrado !== a.version && html`<div class=${'pd-anuncio ' + (a.tipo === 'alerta' ? 'alerta' : 'info')} role="status">${I(a.tipo === 'alerta' ? 'alerta' : 'campana')}<span>${a.texto}</span>
      <button aria-label="Cerrar anuncio" onClick=${() => { try { localStorage.setItem('portal-anuncio-cerrado', a.version); } catch (_) { /* sin almacenamiento */ } setCerrado(a.version); }}>${I('x')}</button></div>`}`;
}

// Pantalla para quien no tiene poderes mientras el Portal está en mantenimiento.
export function PantallaMantenimiento({ ctx, salir }) {
  const mt = mantenimiento();
  if (!mt || tienePoder(ctx.yo, 'administrador') || tienePoder(ctx.yo, 'programador')) return null;
  return html`<div class="pd-mant"><div><h1>Portal en mantenimiento</h1><p>${mt.mensaje || 'Estamos haciendo mejoras. Vuelve en unos minutos.'}</p>
    <div class="pd-mant-acc"><button class="btn prim" onClick=${() => location.reload()}>Volver a intentar</button><button class="btn" onClick=${salir}>Salir</button></div></div></div>`;
}

// Franja mientras se ve el Portal como otra persona.
export function FranjaVerComo({ ctx }) {
  if (!ctx.viendoComo) return null;
  const p = ctx.db.personas.find((x) => x.id === ctx.yo);
  return html`<div class="pd-franja f-vercomo" role="status">${I('ojo')}<b>Viendo como ${p?.corto || ''}</b><span>Solo lectura · nada se guarda · lo privado de ${p?.corto || 'esta persona'} sigue oculto</span><button onClick=${ctx.terminarVerComo}>Salir</button></div>`;
}

export function PanelProgramador({ ctx }) {
  if (!tienePoder(ctx.yo, 'programador')) return html`<p class="pt-vacio">Esta sección es solo para quien tiene el modo programador.</p>`;
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>Modo programador</h1><span class="sub">Cambia el Portal sin código · borrador, vista previa, publicar y versiones</span></div></header>
    <div class="pd-grid">
      <${Seccion} ico="menu" t="Menú y tema" d="Ordenar, renombrar y ocultar el menú por rol; colores, logo y densidad con vista previa." fase="Fase P1" />
      <${Seccion} ico="cuadricula" t="Bloques y páginas" d="Inicio, Mi página y áreas con bloques que se arrastran; páginas nuevas con texto, enlaces, embebidos y listas." fase="Fase P2" />
      <${Seccion} ico="documento" t="Textos y reglas" d="Diccionario de textos de la interfaz y umbrales: 21 días, meta 95 %, semáforo, 24 h y 60 días." fase="Fase P3" />
    </div>
    <${Bitacora} ctx=${ctx} filtroAccion="programador" />`;
}
