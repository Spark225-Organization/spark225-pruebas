// Panel de administrador y Modo programador · Fase A0 (1 dic 2026).
// Poderes aparte del puesto, que la base hace cumplir (tiene_poder + RLS). Todo lo que se haga con ellos
// queda en la bitácora, que solo ven quienes tienen poderes y que nadie edita ni borra desde el Portal.
import { html, useState, useEffect } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar } from './ui.js?v=202612022215';
import { tienePoder, refrescarPersonas, reasignarTareas, vigentes, restaurar, borrarDefinitivo, masivoReasignar, masivoFecha, masivoArchivar,
  cambiarRevisor, archivarSinTareas, reabrirMinuta, porRevisar, revisorDe, avanceRevision, anuncioActual, anuncioVigente, publicarAnuncio, mantenimiento, ponerMantenimiento, mismaPersona, configEquipo, guardarConfigEquipo,
  uiActiva, uiBorrador, uiPublicado, normalizarUI, guardarBorradorUI, publicarUI, versionesUI, restaurarVersionUI, descartarBorradorUI, borradorPendiente, TEMA_BASE, composicionDe, REGLAS_BASE, REGLAS_INFO, DICCIONARIO } from './store.js?v=202612022215';
import { hoyISO, sumarDias } from './datos.js?v=202612022215';
import { TIPOS_BLOQUE, ESTADOS_TAREA, EMBEBIBLES } from './bloques.js?v=202612022215';
import { EditorObjetivos } from './inicio-portal.js?v=202612022215';
import { AREAS_PORTAL } from './portal-nav.js?v=202612022215';
import { leerAuditoria, saludPortal, reintentarCola, sincronizarNotion, sincronizarProyectos, cargarTodo, cambiarPerfilAdmin, rechazarPersona, aprobarPersona, invitarPersona, papeleraCuentas, colaborador } from './nube.js?v=202612022215';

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

function Bitacora({ ctx, filtroAccion, exportar }) {
  const { db } = ctx;
  const [filas, setFilas] = useState(null);
  const [quien, setQuien] = useState('');
  const [desde, setDesde] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const cargar = () => { setFilas(null); setError(''); leerAuditoria({ limite: 1000, quien: quien || null, accion: filtroAccion || null, desde: desde ? desde + 'T00:00:00' : null }).then(setFilas).catch((e) => setError(e.message || 'No se pudo leer la bitácora')); };
  useEffect(cargar, [quien, desde]);
  const per = (id) => db.personas.find((p) => p.id === id);
  const fmt = (iso) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  const t = q.trim().toLowerCase();
  const vis = (filas || []).filter((f) => !t || [f.accion, f.objeto, f.motivo].some((x) => (x || '').toLowerCase().includes(t)));
  const csv = () => {
    const esc = (v) => { const x = v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v); return /[",\n;]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    const txt = ['cuando,quien,accion,objeto,motivo,antes,despues', ...vis.map((f) => [f.cuando, per(f.quien)?.nombre || f.quien, f.accion, f.objeto, f.motivo, f.antes, f.despues].map(esc).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' }));
    a.download = `bitacora-portal-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    ctx.registrar('bitácora: exportó CSV', { objeto: `${vis.length} filas` });
  };
  return html`<section class="pt-panel"><h2 class="pt-h">Bitácora${filas ? html`<span class="num">${vis.length}</span>` : null}</h2>
    <div class="pd-filtros">
      <select class="control chico" value=${quien} onChange=${(e) => setQuien(e.target.value)} aria-label="Quién"><option value="">Todos</option>${db.personas.filter((p) => p.poderes?.length).map((p) => html`<option key=${p.id} value=${p.id}>${p.corto}</option>`)}</select>
      <label class="ob-campo chico"><span>Desde</span><input type="date" class="control chico" value=${desde} onInput=${(e) => setDesde(e.target.value)} /></label>
      <label class="mt-buscar">${I('buscar')}<input placeholder="Buscar acción, objeto o motivo" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>
      ${exportar && html`<button class="btn chico" disabled=${!vis.length} onClick=${csv}>Exportar CSV</button>`}
    </div>
    ${error ? html`<p class="pt-vacio">${error}</p>` : !filas ? html`<p class="pt-vacio">Cargando…</p>` : !vis.length ? html`<p class="pt-vacio">No hay acciones con esos filtros.</p>`
      : html`<table class="ta-tabla"><thead><tr><th>Cuándo</th><th>Quién</th><th>Qué</th><th>Sobre</th><th>Motivo</th></tr></thead><tbody>
        ${vis.slice(0, 300).map((f) => html`<tr key=${f.id}><td class="num">${fmt(f.cuando)}</td><td>${per(f.quien) ? html`<${Avatar} p=${per(f.quien)} /> ${per(f.quien).corto}` : f.quien}</td><td>${f.accion}</td><td class="tenue">${f.objeto || ''}</td><td class="tenue">${f.motivo || ''}</td></tr>`)}
      </tbody></table>${vis.length > 300 ? html`<p class="pt-nota">Se muestran 300 de ${vis.length}; el CSV lleva todas.</p>` : null}`}
  </section>`;
}

const Seccion = ({ t, d, fase, ico }) => html`<div class="pd-sec"><span class="pd-sec-ico">${I(ico)}</span><div><b>${t}</b><p>${d}</p></div><em>${fase}</em></div>`;

export function PanelAdmin({ ctx }) {
  const [pest, setPest] = useState('personas');
  if (!tienePoder(ctx.yo, 'administrador')) return html`<p class="pt-vacio">Esta sección es solo para quien tiene poder de administrador.</p>`;
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>Panel de administrador</h1><span class="sub">Control total del Portal · todo queda en la bitácora</span></div></header>
    <${RevisionAccesos} ctx=${ctx} irA=${() => setPest('personas')} />
    <div class="pd-tabs" role="tablist">${[['personas', 'Personas y accesos'], ['tareas', 'Tareas'], ['minutas', 'Minutas'], ['papelera', 'Papelera'], ['avisos', 'Anuncio y mantenimiento'], ['config', 'Configuración'], ['salud', 'Salud'], ['bitacora', 'Bitácora']].map(([k, t]) => html`<button key=${k} role="tab" aria-selected=${pest === k} onClick=${() => setPest(k)}>${t}</button>`)}</div>
    ${pest === 'personas' && html`<${PersonasAccesos} ctx=${ctx} />`}
    ${pest === 'tareas' && html`<${TareasMasivas} ctx=${ctx} />`}
    ${pest === 'minutas' && html`<${MinutasAdmin} ctx=${ctx} />`}
    ${pest === 'papelera' && html`<${PapeleraGlobal} ctx=${ctx} />`}
    ${pest === 'avisos' && html`<${AnuncioMantenimiento} ctx=${ctx} />`}
    ${pest === 'config' && html`<${Configuracion} ctx=${ctx} />`}
    ${pest === 'salud' && html`<${Salud} ctx=${ctx} />`}
    ${pest === 'bitacora' && html`<${Bitacora} ctx=${ctx} exportar />`}`;
}

// ---------- Fase A4 · Revisión mensual de accesos ----------
// Cada 30 días el panel pide revisar quién tiene acceso y poderes; la revisión queda en la bitácora.
function RevisionAccesos({ ctx, irA }) {
  const { db } = ctx;
  const [ultima, setUltima] = useState(undefined);
  useEffect(() => { leerAuditoria({ limite: 1, accion: 'accesos: revisión' }).then((f) => setUltima(f[0] || null)).catch(() => setUltima(null)); }, []);
  if (ultima === undefined) return null;
  const dias = ultima ? Math.floor((Date.now() - new Date(ultima.cuando)) / 86400000) : null;
  const fecha = (d) => d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
  const conPoder = db.personas.filter((p) => !p.espejoDe && p.poderes?.length);
  const pend = db.personas.filter((p) => p.permiso === 'pendiente').length;
  const susp = db.personas.filter((p) => p.suspendido).length;
  if (ultima && dias < 30) return html`<p class="pd-rev-ok">${I('check')}Accesos revisados el ${fecha(new Date(ultima.cuando))} por ${db.personas.find((p) => p.id === ultima.quien)?.corto || ''}. Próxima revisión: ${fecha(new Date(new Date(ultima.cuando).getTime() + 30 * 86400000))}.</p>`;
  const marcar = () => {
    const nota = prompt('Notas de la revisión (opcional)') ?? null; if (nota === null) return;
    ctx.registrar('accesos: revisión mensual', { objeto: `${db.personas.length} cuentas · ${conPoder.length} con poderes · ${pend} por aprobar · ${susp} suspendidas`, motivo: nota.trim() || null });
    setUltima({ cuando: new Date().toISOString(), quien: ctx.yo }); ctx.toast('Revisión registrada');
  };
  return html`<section class="pd-rev" role="status"><div><b>${ultima ? `Toca revisar los accesos: la última revisión fue hace ${dias} días.` : 'Aún no hay una revisión de accesos registrada.'}</b>
      <ul><li>¿Quién tiene poderes? ${conPoder.map((p) => p.corto).join(', ') || 'nadie'}.</li><li>${pend} ${pend === 1 ? 'cuenta espera' : 'cuentas esperan'} aprobación y ${susp} ${susp === 1 ? 'está suspendida' : 'están suspendidas'}.</li><li>¿Alguien ya no trabaja aquí o cambió de rol?</li></ul></div>
    <div class="pd-acc"><button class="btn chico" onClick=${irA}>Ver personas</button><button class="btn chico prim" onClick=${marcar}>Marcar como revisado</button></div></section>`;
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

// ---------- Fase A3 · Configuración ----------
function Configuracion({ ctx }) {
  const { db, yo, toast } = ctx;
  const base = configEquipo();
  const [cfg, setCfg] = useState(() => JSON.parse(JSON.stringify(base || { scorecards: {}, posiciones: {}, recursos: {} })));
  const [obj, setObj] = useState(false);
  const [nuevo, setNuevo] = useState({});
  const cambiado = JSON.stringify(cfg) !== JSON.stringify(base || { scorecards: {}, posiciones: {}, recursos: {} });
  // Posiciones que existen en Team (Notion) más las que ya están configuradas.
  const posiciones = [...new Set([...(db.equipo || []).flatMap((d) => d.posicion || []), ...Object.keys(cfg.posiciones || {})])].sort();
  const setPos = (pos, k, v) => setCfg({ ...cfg, posiciones: { ...cfg.posiciones, [pos]: { ...(cfg.posiciones[pos] || {}), [k]: v || null } } });
  const setKpi = (sc, i, k, v) => { const s2 = JSON.parse(JSON.stringify(cfg.scorecards)); s2[sc].kpis[i][k] = v; setCfg({ ...cfg, scorecards: s2 }); };
  const setRec = (area, lista) => setCfg({ ...cfg, recursos: { ...cfg.recursos, [area]: lista } });
  const guardarTodo = () => {
    const malos = Object.entries(cfg.scorecards || {}).filter(([, s2]) => (s2.kpis || []).reduce((t, k) => t + (Number(k.peso) || 0), 0) !== 100).map(([, s2]) => s2.nombre);
    if (malos.length && !confirm(`Los pesos no suman 100 en: ${malos.join(', ')}. ¿Guardar así?`)) return;
    const m = prompt('Motivo del cambio (obligatorio)'); if (!m || !m.trim()) return;
    const r = guardarConfigEquipo(cfg, yo); if (!r.ok) return toast(r.motivo);
    ctx.registrar('configuración: guardó scorecards, áreas y recursos', { antes: base, despues: cfg, motivo: m.trim() }); toast('Configuración guardada');
  };
  return html`<section class="pt-panel"><h2 class="pt-h">Objetivos 2027</h2>
      <p class="pt-nota">El banner de Inicio: meta WIG, MRR, venta, budget por mes, campamentos e iniciativas.</p>
      <div class="pd-filtros"><button class="btn chico prim" onClick=${() => setObj(true)}>Editar objetivos 2027</button></div>
      ${obj && html`<${EditorObjetivos} ctx=${{ ...ctx, toast: (t) => { toast(t); if (t === 'Objetivos publicados') ctx.registrar('objetivos 2027: publicó'); } }} cerrar=${() => setObj(false)} />`}
    </section>
    <section class="pt-panel"><h2 class="pt-h">Posiciones y áreas</h2>
      <p class="pt-nota">Cada Posición de Team (Notion) define en qué tablero de área aparece la persona y qué scorecard le toca.</p>
      <table class="ta-tabla"><thead><tr><th>Posición en Team</th><th>Área del menú</th><th>Scorecard</th></tr></thead><tbody>
        ${posiciones.map((pos) => html`<tr key=${pos}><td>${pos}</td>
          <td><select class="control chico" value=${cfg.posiciones?.[pos]?.area || ''} onChange=${(e) => setPos(pos, 'area', e.target.value)}><option value="">Sin área</option>${AREAS_PORTAL.map((a) => html`<option key=${a.id} value=${a.id}>${a.nombre}</option>`)}</select></td>
          <td><select class="control chico" value=${cfg.posiciones?.[pos]?.scorecard || ''} onChange=${(e) => setPos(pos, 'scorecard', e.target.value)}><option value="">Sin scorecard</option>${Object.entries(cfg.scorecards || {}).map(([k, s2]) => html`<option key=${k} value=${k}>${s2.nombre}</option>`)}</select></td></tr>`)}
      </tbody></table>
    </section>
    ${Object.entries(cfg.scorecards || {}).map(([k, sc]) => { const suma = (sc.kpis || []).reduce((t, x) => t + (Number(x.peso) || 0), 0);
      return html`<section key=${k} class="pt-panel"><h2 class="pt-h">${sc.nombre} <em class=${'pd-tag' + (suma !== 100 ? ' rojo' : '')}>pesos ${suma} %</em></h2>
        <label class="ob-campo"><span>Nombre del scorecard</span><input class="control" value=${sc.nombre} onInput=${(e) => setCfg({ ...cfg, scorecards: { ...cfg.scorecards, [k]: { ...sc, nombre: e.target.value } } })} /></label>
        <table class="ta-tabla"><thead><tr><th>KPI</th><th>Peso %</th><th>Se evalúa</th></tr></thead><tbody>
          ${(sc.kpis || []).map((x, i) => html`<tr key=${x.id}><td><input class="control chico pd-ancho" value=${x.nombre} onInput=${(e) => setKpi(k, i, 'nombre', e.target.value)} /></td>
            <td><input class="control chico pd-num" type="number" min="0" max="100" value=${x.peso} onInput=${(e) => setKpi(k, i, 'peso', Number(e.target.value))} /></td>
            <td><input type="checkbox" checked=${!x.noEvaluable} onChange=${(e) => setKpi(k, i, 'noEvaluable', !e.target.checked)} /></td></tr>`)}
        </tbody></table></section>`; })}
    <section class="pt-panel"><h2 class="pt-h">Recursos de cada área</h2>
      <p class="pt-nota">Las páginas de Notion que aparecen en el tablero de cada área.</p>
      ${AREAS_PORTAL.map((a) => { const lista = cfg.recursos?.[a.id] || []; const n = nuevo[a.id] || { t: '', url: '' };
        return html`<div key=${a.id} class="pd-rec"><b>${a.nombre}</b>
          ${lista.map((x, i) => html`<div key=${i} class="pd-rec-it"><a href=${x.url} target="_blank" rel="noopener">${x.t}</a>
            <button class="icon-btn" aria-label="Subir" disabled=${i === 0} onClick=${() => { const l = [...lista]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; setRec(a.id, l); }}>↑</button>
            <button class="icon-btn peligro" aria-label=${'Quitar ' + x.t} onClick=${() => setRec(a.id, lista.filter((_, j) => j !== i))}>${I('x')}</button></div>`)}
          <div class="pd-filtros"><input class="control chico" placeholder="Nombre" value=${n.t} onInput=${(e) => setNuevo({ ...nuevo, [a.id]: { ...n, t: e.target.value } })} />
            <input class="control chico pd-ancho" placeholder="Enlace de Notion" value=${n.url} onInput=${(e) => setNuevo({ ...nuevo, [a.id]: { ...n, url: e.target.value } })} />
            <button class="btn chico" disabled=${!n.t.trim() || !/^https:\/\//.test(n.url.trim())} onClick=${() => { setRec(a.id, [...lista, { t: n.t.trim(), url: n.url.trim() }]); setNuevo({ ...nuevo, [a.id]: { t: '', url: '' } }); }}>Agregar</button></div></div>`; })}
    </section>
    <div class="pd-guardar"><span>${cambiado ? 'Tienes cambios sin guardar en scorecards, áreas o recursos.' : 'Sin cambios.'}</span>
      <button class="btn chico" disabled=${!cambiado} onClick=${() => setCfg(JSON.parse(JSON.stringify(base || {})))}>Descartar</button>
      <button class="btn chico prim" disabled=${!cambiado} onClick=${guardarTodo}>Guardar configuración</button></div>`;
}

// ---------- Fase A3 · Salud ----------
function Salud({ ctx }) {
  const { toast } = ctx;
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState('');
  const cargar = () => { setError(''); saludPortal().then(setS).catch((e) => setError(e.message || 'No se pudo leer la salud del Portal')); };
  useEffect(cargar, []);
  const hace = (iso) => { if (!iso) return 'nunca'; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'hace menos de un minuto' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
  const NOMBRE = { notion: 'Tareas (Notion ↔ Portal)', 'notion-proyectos': 'Clientes, proyectos, minutas y Team' };
  const sync = async (clave) => {
    setOcupado(clave);
    const r = await (clave === 'notion' ? sincronizarNotion() : sincronizarProyectos());
    setOcupado(''); ctx.registrar('salud: sincronizó ahora', { objeto: NOMBRE[clave] || clave });
    toast(r?.ok === false || r?.error ? 'La sincronización respondió con error: ' + String(r.error || '').slice(0, 80) : 'Sincronización lanzada'); cargar();
  };
  const reintentar = async () => { try { const n = await reintentarCola(); ctx.registrar('salud: reintentó la cola hacia Notion', { objeto: `${n} pendientes` }); toast(`${n} vuelven a la cola`); cargar(); } catch (e) { toast(e.message); } };
  if (error) return html`<section class="pt-panel"><p class="pt-vacio">${error}</p></section>`;
  if (!s) return html`<section class="pt-panel"><p class="pt-vacio">Revisando…</p></section>`;
  const estadoDe = (x) => x.corriendo_desde ? ((Date.now() - new Date(x.corriendo_desde)) > 20 * 60000 ? ['mal', 'Trabada desde ' + hace(x.corriendo_desde)] : ['corriendo', 'Corriendo desde ' + hace(x.corriendo_desde)]) : x.error ? ['mal', 'Con error'] : (Date.now() - new Date(x.ultimo || 0)) > 30 * 60000 ? ['lento', 'Atrasada'] : ['bien', 'Al día'];
  return html`<section class="pt-panel"><h2 class="pt-h">Sincronización con Notion <button class="btn chico pd-filtro" onClick=${cargar}>Actualizar</button></h2>
      <div class="pd-tabla">${s.sync.map((x) => { const [c, t] = estadoDe(x);
        return html`<div key=${x.clave} class="pd-fila"><span class="pd-n"><span><b>${NOMBRE[x.clave] || x.clave}</b><small>Última corrida ${hace(x.ultimo)}${x.error ? ' · ' + x.error.slice(0, 140) : ''}</small></span></span>
          <span class="pd-acc"><em class=${'pd-salud ' + c}>${t}</em><button class="btn chico" disabled=${!!ocupado} onClick=${() => sync(x.clave)}>${ocupado === x.clave ? 'Sincronizando…' : 'Sincronizar ahora'}</button></span></div>`; })}</div>
      <p class="pt-nota">Corren solas cada pocos minutos; «Sincronizar ahora» solo adelanta la siguiente corrida.</p>
    </section>
    <section class="pt-panel"><h2 class="pt-h">Cola hacia Notion <span class="num">${s.cola.total}</span></h2>
      <p>${s.cola.total ? `${s.cola.total} cambios esperan escribirse en Notion${s.cola.con_error ? `, ${s.cola.con_error} con error` : ''}. El más viejo entró ${hace(s.cola.mas_vieja)}.` : 'Vacía: todo lo que se cambió en el Portal ya está en Notion.'}</p>
      ${s.cola.errores.length > 0 && html`<table class="ta-tabla"><thead><tr><th>Tarea</th><th>Intentos</th><th>Error</th></tr></thead><tbody>${s.cola.errores.map((e) => html`<tr key=${e.id}><td>${e.titulo || '(privada o borrada)'}</td><td class="num">${e.intentos}</td><td class="tenue">${(e.error || '').slice(0, 160)}</td></tr>`)}</tbody></table>
        <div class="pd-filtros"><button class="btn chico" onClick=${reintentar}>Reintentar los que fallaron</button></div>`}
    </section>
    <section class="pt-panel"><h2 class="pt-h">Uso</h2>
      <div class="pd-uso">
        <p><b class="num">${s.base_mb} MB</b><small>tamaño de la base</small></p>
        <p><b class="num">${s.personas.activas}</b><small>personas activas${s.personas.pendientes ? ` · ${s.personas.pendientes} por aprobar` : ''}${s.personas.suspendidas ? ` · ${s.personas.suspendidas} suspendidas` : ''}</small></p>
        <p><b class="num">${s.google}</b><small>cuentas con Google conectado</small></p>
        <p><b class="num">${s.push}</b><small>dispositivos con avisos</small></p>
        <p><b class="num">${s.bitacora}</b><small>acciones en la bitácora</small></p>
      </div>
      <table class="ta-tabla"><thead><tr><th>Colección</th><th>Vigentes</th><th>Borrados</th></tr></thead><tbody>${s.colecciones.map((c) => html`<tr key=${c.coleccion}><td>${c.coleccion}</td><td class="num">${c.vivos}</td><td class="num tenue">${c.borrados}</td></tr>`)}</tbody></table>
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
function PapeleraCuentas({ ctx }) {
  const [lista, setLista] = useState(null);
  const cargar = () => papeleraCuentas().then(setLista).catch(() => setLista([]));
  useEffect(() => { cargar(); }, []);
  if (!lista || !lista.length) return null;
  const sacar = async (d) => {
    const r = await colaborador('papelera', { coleccion: d.coleccion, id: d.id, restaurar: true }).catch((e) => ({ ok: false, error: e.message }));
    if (!r?.ok) return ctx.toast(r?.error || 'No se pudo restaurar.');
    ctx.toast(`${d.datos.nombre} volvió (también en Notion). Aparece en unos minutos.`); cargar();
  };
  return html`<section class="pt-panel"><h2 class="pt-h">Proyectos y clientes en la papelera <span class="num">${lista.length}</span></h2>
    <p class="tenue">En Notion están en su papelera: se pueden recuperar hasta 30 días después.</p>
    <table class="ta-tabla"><thead><tr><th>Nombre</th><th>Tipo</th><th>Desde</th><th></th></tr></thead><tbody>
      ${lista.map((d) => html`<tr key=${d.coleccion + d.id}><td>${d.datos.nombre}</td><td class="tenue">${d.coleccion === 'proyectos' ? 'Proyecto' : 'Cliente'}</td><td class="num tenue">${(d.datos.papelera?.cuando || '').slice(0, 10)}</td>
        <td class="pd-acc"><button class="btn chico" onClick=${() => sacar(d)}>Restaurar</button></td></tr>`)}
    </tbody></table></section>`;
}

function PapeleraGlobal({ ctx }) {
  const { db, yo, toast } = ctx;
  const lista = db.actividades.filter((a) => a.archivada).sort((a, b) => b.archivada.localeCompare(a.archivada));
  return html`<${PapeleraCuentas} ctx=${ctx} /><section class="pt-panel"><h2 class="pt-h">Papelera de todo el equipo <span class="num">${lista.length}</span></h2>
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
    </div>
    <${MenuYTema} ctx=${ctx} />
    <${BloquesYPaginas} ctx=${ctx} />
    <${ReglasYTextos} ctx=${ctx} />
    <${Bitacora} ctx=${ctx} filtroAccion="programador" />`;
}

// ---------- Fase P1 · Menú y tema (borrador con vista previa, publicar y versiones) ----------
const PALETA_ACENTO = ['#E8743B', '#F5C245', '#E4572E', '#2F80ED', '#27AE60', '#8E5CD9'];
const PALETA_MENU = ['#0F1A2A', '#1E2430', '#4E5964', '#13293D', '#2B1E3A', '#14302A'];
function MenuYTema({ ctx }) {
  const { yo, toast, db } = ctx;
  const ui = uiActiva('programador');
  const [enlace, setEnlace] = useState({ etq: '', href: '' });
  const [nota, setNota] = useState('');
  const pendiente = borradorPendiente();
  const pub = uiPublicado();
  const versiones = versionesUI();
  const poner = (cambio) => { const r = guardarBorradorUI({ ...ui, ...cambio }, yo); if (!r.ok) toast(r.motivo); };
  const setItem = (id, k, v) => poner({ menu: ui.menu.map((m) => (m.id === id ? { ...m, [k]: v } : m)) });
  const mover = (i, d) => { const l = [...ui.menu]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; poner({ menu: l }); };
  const setTema = (k, v) => poner({ tema: { ...ui.tema, [k]: v } });
  const publicar = () => {
    const r = publicarUI(nota.trim(), yo); if (!r.ok) return toast(r.motivo);
    ctx.registrar('programador: publicó menú y tema', { objeto: 'versión ' + r.version, antes: pub ? { menu: pub.menu, tema: pub.tema } : null, despues: { menu: ui.menu, tema: ui.tema }, motivo: nota.trim() || null });
    setNota(''); toast('Publicado: versión ' + r.version);
  };
  const arrastre = { desde: null };
  return html`<section class="pt-panel pg-cust"><h2 class="pt-h">Menú y tema
      <span class=${'pd-tag' + (pendiente ? ' rojo' : '')}>${pendiente ? 'borrador sin publicar' : 'igual a lo publicado'}</span></h2>
    <p class="pt-nota">Lo que cambias aquí ya lo ves en tu Portal (menú de la izquierda, colores); el resto del equipo lo ve hasta que das «Publicar».</p>
    <div class="pd-filtros"><span>Vista previa como</span>
      <div class="segmentado chico">${[[null, 'Mi rol'], ['admin', 'Administrador'], ['colaborador', 'Colaborador']].map(([k, t]) => html`<button key=${t} aria-pressed=${(ctx.rolPrevia || null) === k} onClick=${() => ctx.setRolPrevia(k)}>${t}</button>`)}</div></div>

    <h3 class="pg-h3">Menú</h3>
    <div class="pg-menu" role="list">${ui.menu.map((m, i) => html`<div key=${m.id} role="listitem" class=${'pg-it' + (m.oculto ? ' oculto' : '') + (m.grupo ? ' grupo' : '')} draggable="true"
        onDragStart=${() => { arrastre.desde = i; }} onDragOver=${(e) => e.preventDefault()} onDrop=${() => { if (arrastre.desde == null || arrastre.desde === i) return; const l = [...ui.menu]; const [x] = l.splice(arrastre.desde, 1); l.splice(i, 0, x); poner({ menu: l }); }}>
      <span class="pg-asa" aria-hidden="true">⋮⋮</span>
      <input class="control chico" aria-label=${'Nombre de ' + m.etq} value=${m.etq} onChange=${(e) => setItem(m.id, 'etq', e.target.value.trim() || MENU_ETQ(m))} />
      <small class="tenue">${m.grupo ? 'sección' : m.id.startsWith('l-') ? m.href : m.href}</small>
      <select class="control chico" aria-label="Quién lo ve" value=${m.roles || 'todos'} onChange=${(e) => setItem(m.id, 'roles', e.target.value)}><option value="todos">Todos</option><option value="admin">Solo administradores</option></select>
      <label class="pg-chk"><input type="checkbox" checked=${!m.oculto} disabled=${m.id === 'inicio'} onChange=${(e) => setItem(m.id, 'oculto', !e.target.checked)} />Visible</label>
      <button class="icon-btn" aria-label="Subir" disabled=${i === 0} onClick=${() => mover(i, -1)}>↑</button>
      <button class="icon-btn" aria-label="Bajar" disabled=${i === ui.menu.length - 1} onClick=${() => mover(i, 1)}>↓</button>
      ${m.id.startsWith('l-') && html`<button class="icon-btn peligro" aria-label=${'Quitar ' + m.etq} onClick=${() => poner({ menu: ui.menu.filter((x) => x.id !== m.id) })}>${I('x')}</button>`}
    </div>`)}</div>
    <div class="pd-filtros"><input class="control chico" placeholder="Nombre del enlace" value=${enlace.etq} onInput=${(e) => setEnlace({ ...enlace, etq: e.target.value })} />
      <input class="control chico pd-ancho" placeholder="https://…" value=${enlace.href} onInput=${(e) => setEnlace({ ...enlace, href: e.target.value })} />
      <button class="btn chico" disabled=${!enlace.etq.trim() || !/^https:\/\//.test(enlace.href.trim())} onClick=${() => { poner({ menu: [...ui.menu, { id: 'l-' + Date.now().toString(36), etq: enlace.etq.trim(), href: enlace.href.trim(), roles: 'todos', oculto: false }] }); setEnlace({ etq: '', href: '' }); }}>Agregar enlace al menú</button></div>
    <p class="pt-nota">Arrastra para ordenar. «Inicio» no se puede ocultar. Las secciones Áreas y Consulta se mueven completas.</p>

    <h3 class="pg-h3">Tema</h3>
    <div class="pg-tema">
      <div><span class="pg-lbl">Color de acento</span><div class="pg-sw">${PALETA_ACENTO.map((c) => html`<button key=${c} style=${'background:' + c} aria-label=${'Acento ' + c} aria-pressed=${ui.tema.acento.toLowerCase() === c.toLowerCase()} onClick=${() => setTema('acento', c)}></button>`)}
        <input type="color" aria-label="Otro color de acento" value=${ui.tema.acento} onChange=${(e) => setTema('acento', e.target.value)} /></div></div>
      <div><span class="pg-lbl">Fondo del menú</span><div class="pg-sw">${PALETA_MENU.map((c) => html`<button key=${c} style=${'background:' + c} aria-label=${'Menú ' + c} aria-pressed=${ui.tema.menuFondo.toLowerCase() === c.toLowerCase()} onClick=${() => setTema('menuFondo', c)}></button>`)}
        <input type="color" aria-label="Otro color de menú" value=${ui.tema.menuFondo} onChange=${(e) => setTema('menuFondo', e.target.value)} /></div></div>
      <label class="ob-campo"><span>Nombre</span><input class="control" value=${ui.tema.nombre} onChange=${(e) => setTema('nombre', e.target.value.trim() || TEMA_BASE.nombre)} /></label>
      <label class="ob-campo"><span>Subtítulo</span><input class="control" value=${ui.tema.subtitulo} onChange=${(e) => setTema('subtitulo', e.target.value.trim())} /></label>
      <label class="ob-campo"><span>Logo (enlace https a una imagen cuadrada; vacío = el de Spark)</span><input class="control" value=${ui.tema.logo} onChange=${(e) => { const v = e.target.value.trim(); if (v && !/^https:\/\//.test(v)) return toast('El logo debe ser un enlace https'); setTema('logo', v); }} /></label>
      <label class="ob-campo"><span>Ancho del menú · ${ui.tema.menuAncho} px</span><input type="range" min="200" max="320" step="4" value=${ui.tema.menuAncho} onInput=${(e) => setTema('menuAncho', Number(e.target.value))} /></label>
      <div><span class="pg-lbl">Densidad por defecto (cada quien puede cambiar la suya)</span><div class="segmentado chico">${[['comoda', 'Cómoda'], ['compacta', 'Compacta']].map(([k, t]) => html`<button key=${k} aria-pressed=${ui.tema.densidad === k} onClick=${() => setTema('densidad', k)}>${t}</button>`)}</div></div>
    </div>

    <div class="pd-guardar"><input class="control chico pd-ancho" placeholder="Qué cambió (opcional, queda en la versión)" value=${nota} onInput=${(e) => setNota(e.target.value)} />
      <button class="btn chico" disabled=${!pendiente} onClick=${() => { if (!confirm('¿Descartar el borrador y volver a lo publicado?')) return; descartarBorradorUI(yo); ctx.registrar('programador: descartó el borrador'); toast('Borrador descartado'); }}>Descartar</button>
      <button class="btn chico prim" disabled=${!pendiente} onClick=${publicar}>Publicar</button></div>
  </section>
  <section class="pt-panel"><h2 class="pt-h">Versiones <span class="num">${versiones.length}</span></h2>
    ${!versiones.length ? html`<p class="pt-vacio">Aún no hay versiones publicadas. Hasta entonces todos ven el menú y el tema de siempre.</p>`
      : html`<div class="pd-tabla">${versiones.slice(0, 20).map((v) => html`<div key=${v.id} class="pd-fila"><span class="pd-n"><span><b>Versión ${v.version}${pub?.version === v.version ? ' · publicada' : ''}</b>
          <small>${new Date(v.publicado).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${db.personas.find((p) => p.id === v.por)?.corto || ''}${v.nota ? ' · ' + v.nota : ''}</small></span></span>
        <span class="pd-acc"><button class="btn chico" onClick=${() => { restaurarVersionUI(v.id, yo); ctx.registrar('programador: llevó una versión al borrador', { objeto: 'versión ' + v.version }); toast('Versión ' + v.version + ' en el borrador: revísala y publica'); }}>Llevar al borrador</button></span></div>`)}</div>`}
  </section>`;
}
const MENU_ETQ = (m) => ({ inicio: 'Inicio', mi: 'Mi página', enfoque: 'Focus Map', clientes: 'Clientes', proyectos: 'Proyectos', pipeline: 'Pipeline', reportes: 'Reportes', areas: 'Áreas', consulta: 'Consulta' }[m.id] || m.etq);


// ---------- Fase P2 · Bloques y páginas ----------
const SECCIONES = {
  inicio: { banner: 'Objetivos 2027 (banner)', indicadores: 'Indicadores', cuentas: 'Tarjetas de cuentas', loquepasa: 'Lo que está pasando', columnas: 'Hoy y columna derecha' },
  mi: { contenido: 'Mi trabajo y Mi desempeño (fijo: respeta su capa privada)' },
  area: { kpis: 'KPIs del área', persona: 'Por persona', cuenta: 'Desempeño por cuenta', organico: 'Orgánico (solo Creative & Content)', tareas: 'Tareas del área', acciones: 'Acciones que requieren cierre', recursos: 'Recursos del área' },
};
const BLOQUE_NUEVO = {
  texto: { titulo: 'Nuevo texto', texto: '' },
  enlaces: { titulo: 'Enlaces', enlaces: [] },
  embebido: { titulo: 'Reporte', url: '', alto: 480 },
  tareas: { titulo: 'Tareas', filtro: { estado: 'abiertas', persona: 'yo', cliente: '', max: 10 } },
  contador: { titulo: 'Vencidas', filtro: { estado: 'vencidas', persona: 'yo', cliente: '' }, meta: '' },
};
const slugDe = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'pagina';

function BloquesYPaginas({ ctx }) {
  const { yo, toast, db } = ctx;
  const ui = uiActiva('programador');
  const [pag, setPag] = useState('inicio');
  const [abierto, setAbierto] = useState(null);
  const [tipo, setTipo] = useState('texto');
  const [nueva, setNueva] = useState({ titulo: '', menu: true });
  const poner = (cambio) => { const r = guardarBorradorUI({ ...ui, ...cambio }, yo); if (!r.ok) toast(r.motivo); };
  const propia = pag.startsWith('p:') ? ui.paginas.find((p) => 'p:' + p.id === pag) : null;
  const secs = SECCIONES[pag] || {};
  const lista = composicionDe(ui, pag, Object.keys(secs));
  const ponerLista = (l) => poner({ composicion: { ...ui.composicion, [pag]: l } });
  const setX = (id, k, v) => ponerLista(lista.map((x) => (x.id === id ? { ...x, [k]: v } : x)));
  const setB = (id, cambio) => poner({ bloques: { ...ui.bloques, [id]: { ...ui.bloques[id], ...cambio } } });
  const agregar = () => {
    const id = 'b-' + Date.now().toString(36);
    poner({ bloques: { ...ui.bloques, [id]: { tipo, ...JSON.parse(JSON.stringify(BLOQUE_NUEVO[tipo])) } }, composicion: { ...ui.composicion, [pag]: [{ id, roles: 'todos', oculto: false }, ...lista] } });
    setAbierto(id); ctx.registrar('programador: agregó un bloque', { objeto: TIPOS_BLOQUE[tipo] + ' en ' + pag });
  };
  const quitarBloque = (id) => {
    if (!confirm('¿Quitar este bloque del borrador?')) return;
    const b = { ...ui.bloques }; delete b[id];
    poner({ bloques: b, composicion: { ...ui.composicion, [pag]: lista.filter((x) => x.id !== id) } });
  };
  const crearPagina = () => {
    const titulo = nueva.titulo.trim(); if (!titulo) return;
    let slug = slugDe(titulo); while (ui.paginas.some((p) => p.slug === slug)) slug += '-2';
    const id = Date.now().toString(36);
    const menu = nueva.menu ? [...ui.menu, { id: 'l-' + id, etq: titulo, href: '#/p/' + slug, roles: 'todos', oculto: false }] : ui.menu;
    poner({ paginas: [...ui.paginas, { id, titulo, subtitulo: '', slug, roles: 'todos' }], menu });
    setPag('p:' + id); setNueva({ titulo: '', menu: true });
    ctx.registrar('programador: creó una página', { objeto: titulo });
  };
  const setPagina = (cambio) => poner({ paginas: ui.paginas.map((p) => (p.id === propia.id ? { ...p, ...cambio } : p)) });
  const borrarPagina = () => {
    if (!confirm(`¿Quitar la página «${propia.titulo}» y sus bloques del borrador? Se va al publicar; las versiones anteriores la conservan.`)) return;
    const b = { ...ui.bloques }; (ui.composicion['p:' + propia.id] || []).forEach((x) => delete b[x.id]);
    const c = { ...ui.composicion }; delete c['p:' + propia.id];
    poner({ paginas: ui.paginas.filter((p) => p.id !== propia.id), bloques: b, composicion: c, menu: ui.menu.filter((m) => m.href !== '#/p/' + propia.slug) });
    ctx.registrar('programador: quitó una página', { objeto: propia.titulo }); setPag('inicio');
  };
  const desde = { i: null };
  const verEn = pag === 'inicio' ? '#/' : pag === 'mi' ? '#/mi' : pag === 'area' ? '#/area/cpg' : propia ? '#/p/' + propia.slug : '#/';
  return html`<section class="pt-panel pg-cust"><h2 class="pt-h">Bloques y páginas <a class="btn chico pd-filtro" href=${verEn}>Ver en el Portal</a></h2>
    <p class="pt-nota">Ordena, oculta o deja solo para administradores las secciones de cada página y agrégales bloques. Igual que el menú: lo ves tú en vivo y el equipo hasta que publiques.</p>
    <div class="pd-tabs" role="tablist">${[['inicio', 'Inicio'], ['mi', 'Mi página'], ['area', 'Tableros de área'], ...ui.paginas.map((p) => ['p:' + p.id, p.titulo])].map(([k, t]) => html`<button key=${k} role="tab" aria-selected=${pag === k} onClick=${() => { setPag(k); setAbierto(null); }}>${t}</button>`)}</div>

    ${propia && html`<div class="pg-tema">
      <label class="ob-campo"><span>Título</span><input class="control" value=${propia.titulo} onChange=${(e) => setPagina({ titulo: e.target.value.trim() || propia.titulo })} /></label>
      <label class="ob-campo"><span>Subtítulo</span><input class="control" value=${propia.subtitulo || ''} onChange=${(e) => setPagina({ subtitulo: e.target.value.trim() })} /></label>
      <label class="ob-campo"><span>Quién la ve</span><select class="control" value=${propia.roles || 'todos'} onChange=${(e) => setPagina({ roles: e.target.value })}><option value="todos">Todos</option><option value="admin">Solo administradores</option></select></label>
      <div><span class="pg-lbl">Dirección</span><code>#/p/${propia.slug}</code> <button class="btn chico peligro" onClick=${borrarPagina}>Quitar página</button></div>
    </div>`}

    <div class="pg-menu" role="list">${lista.map((x, i) => { const b = x.id.startsWith('b-') ? ui.bloques[x.id] : null;
      return html`<div key=${x.id} role="listitem">
      <div class=${'pg-it pg-bq' + (x.oculto ? ' oculto' : '') + (b ? '' : ' grupo')} draggable="true" onDragStart=${() => { desde.i = i; }} onDragOver=${(e) => e.preventDefault()}
        onDrop=${() => { if (desde.i == null || desde.i === i) return; const l = [...lista]; const [m] = l.splice(desde.i, 1); l.splice(i, 0, m); ponerLista(l); }}>
        <span class="pg-asa" aria-hidden="true">⋮⋮</span>
        <span><b>${b ? b.titulo || TIPOS_BLOQUE[b.tipo] : secs[x.id]}</b> <small class="tenue">${b ? TIPOS_BLOQUE[b.tipo] : 'sección del Portal'}</small></span>
        <select class="control chico" aria-label="Quién lo ve" value=${x.roles || 'todos'} onChange=${(e) => setX(x.id, 'roles', e.target.value)} disabled=${x.id === 'contenido'}><option value="todos">Todos</option><option value="admin">Solo administradores</option></select>
        <label class="pg-chk"><input type="checkbox" checked=${!x.oculto} disabled=${x.id === 'contenido'} onChange=${(e) => setX(x.id, 'oculto', !e.target.checked)} />Visible</label>
        <button class="icon-btn" aria-label="Subir" disabled=${i === 0} onClick=${() => { const l = [...lista]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; ponerLista(l); }}>↑</button>
        <button class="icon-btn" aria-label="Bajar" disabled=${i === lista.length - 1} onClick=${() => { const l = [...lista]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; ponerLista(l); }}>↓</button>
        ${b ? html`<button class="btn chico" aria-expanded=${abierto === x.id} onClick=${() => setAbierto(abierto === x.id ? null : x.id)}>Editar</button>
          <button class="icon-btn peligro" aria-label="Quitar bloque" onClick=${() => quitarBloque(x.id)}>${I('x')}</button>` : html`<span></span><span></span>`}
      </div>
      ${b && abierto === x.id && html`<${FormBloque} b=${b} db=${db} cambiar=${(c) => setB(x.id, c)} toast=${toast} />`}</div>`; })}
      ${!lista.length && html`<p class="pt-vacio">Sin bloques todavía.</p>`}
    </div>
    <div class="pd-filtros"><select class="control chico" value=${tipo} onChange=${(e) => setTipo(e.target.value)}>${Object.entries(TIPOS_BLOQUE).map(([k, t]) => html`<option key=${k} value=${k}>${t}</option>`)}</select>
      <button class="btn chico prim" onClick=${agregar}>Agregar bloque arriba</button></div>
    <h3 class="pg-h3">Página nueva</h3>
    <div class="pd-filtros"><input class="control chico pd-ancho" placeholder="Título de la página" value=${nueva.titulo} onInput=${(e) => setNueva({ ...nueva, titulo: e.target.value })} />
      <label class="pg-chk"><input type="checkbox" checked=${nueva.menu} onChange=${(e) => setNueva({ ...nueva, menu: e.target.checked })} />Agregarla al menú</label>
      <button class="btn chico" disabled=${!nueva.titulo.trim()} onClick=${crearPagina}>Crear página</button></div>
  </section>`;
}

function FormBloque({ b, db, cambiar, toast }) {
  const f = b.filtro || {};
  const ponF = (k, v) => cambiar({ filtro: { ...f, [k]: v } });
  const titulo = html`<label class="ob-campo"><span>Título</span><input class="control" value=${b.titulo || ''} onChange=${(e) => cambiar({ titulo: e.target.value.trim() })} /></label>`;
  const filtros = html`<div class="pd-filtros">
    <label class="ob-campo chico"><span>Estado</span><select class="control chico" value=${f.estado || 'abiertas'} onChange=${(e) => ponF('estado', e.target.value)}>${Object.entries(ESTADOS_TAREA).map(([k, t]) => html`<option key=${k} value=${k}>${t}</option>`)}</select></label>
    <label class="ob-campo chico"><span>De quién</span><select class="control chico" value=${f.persona || ''} onChange=${(e) => ponF('persona', e.target.value)}><option value="yo">De quien la ve</option><option value="">De todo el equipo</option>${db.personas.filter((p) => !p.espejoDe).map((p) => html`<option key=${p.id} value=${p.id}>${p.corto}</option>`)}</select></label>
    <label class="ob-campo chico"><span>Cliente</span><select class="control chico" value=${f.cliente || ''} onChange=${(e) => ponF('cliente', e.target.value)}><option value="">Todos</option>${db.clientes.filter((c) => !c.privado).map((c) => html`<option key=${c.id} value=${c.id}>${c.nombre}</option>`)}</select></label>
  </div>`;
  return html`<div class="pg-form">${titulo}
    ${b.tipo === 'texto' && html`<label class="ob-campo"><span>Texto (deja una línea en blanco entre párrafos; los enlaces https se vuelven clic)</span><textarea class="control" rows="5" value=${b.texto || ''} onChange=${(e) => cambiar({ texto: e.target.value })}></textarea></label>`}
    ${b.tipo === 'enlaces' && html`<div>${(b.enlaces || []).map((x, i) => html`<div key=${i} class="pd-filtros"><input class="control chico" value=${x.t} onChange=${(e) => cambiar({ enlaces: b.enlaces.map((y, j) => (j === i ? { ...y, t: e.target.value } : y)) })} />
        <input class="control chico pd-ancho" value=${x.url} onChange=${(e) => { const v = e.target.value.trim(); if (!/^(https:\/\/|#\/)/.test(v)) return toast('Usa un enlace https o una ruta del Portal (#/…)'); cambiar({ enlaces: b.enlaces.map((y, j) => (j === i ? { ...y, url: v } : y)) }); }} />
        <button class="icon-btn peligro" aria-label="Quitar enlace" onClick=${() => cambiar({ enlaces: b.enlaces.filter((_, j) => j !== i) })}>${I('x')}</button></div>`)}
      <button class="btn chico" onClick=${() => cambiar({ enlaces: [...(b.enlaces || []), { t: 'Nuevo enlace', url: 'https://' }] })}>Agregar enlace</button></div>`}
    ${b.tipo === 'embebido' && html`<label class="ob-campo"><span>Enlace para insertar (Drive, Docs, Sheets, Slides, Looker Studio o Figma)</span><input class="control" value=${b.url || ''} onChange=${(e) => { const v = e.target.value.trim(); if (v && !EMBEBIBLES.test(v)) return toast('Solo enlaces de Google o Figma'); cambiar({ url: v }); }} /></label>
      <label class="ob-campo"><span>Alto · ${b.alto || 480} px</span><input type="range" min="200" max="1200" step="20" value=${b.alto || 480} onInput=${(e) => cambiar({ alto: Number(e.target.value) })} /></label>`}
    ${b.tipo === 'tareas' && html`${filtros}<label class="ob-campo chico"><span>Máximo a mostrar</span><input class="control chico pd-num" type="number" min="1" max="50" value=${f.max || 10} onChange=${(e) => ponF('max', Number(e.target.value))} /></label>`}
    ${b.tipo === 'contador' && html`${filtros}<label class="ob-campo chico"><span>Meta (opcional)</span><input class="control chico pd-num" type="number" value=${b.meta || ''} onChange=${(e) => cambiar({ meta: e.target.value })} /></label>`}
    <p class="pt-nota">Las listas y contadores solo cuentan lo que cada persona puede ver; nunca muestran tareas personales de otros.</p>
  </div>`;
}

// ---------- Fase P3 · Reglas y textos ----------
function ReglasYTextos({ ctx }) {
  const { yo, toast } = ctx;
  const ui = uiActiva('programador');
  const [q, setQ] = useState('');
  const poner = (cambio) => { const r = guardarBorradorUI({ ...ui, ...cambio }, yo); if (!r.ok) toast(r.motivo); };
  const setRegla = (k, v) => {
    const inf = REGLAS_INFO[k]; const n = Number(v);
    if (v === '' || n === REGLAS_BASE[k]) { const r = { ...ui.reglas }; delete r[k]; return poner({ reglas: r }); }
    if (!Number.isFinite(n) || n < inf.min || n > inf.max) return toast(`Usa un valor entre ${inf.min} y ${inf.max}`);
    const r = { ...ui.reglas, [k]: n };
    const val = { ...REGLAS_BASE, ...r };
    if (val.umbralAtencion >= val.metaATiempo) return toast('El amarillo debe empezar abajo de la meta');
    if (val.amarilloVencidas >= val.rojoVencidas) return toast('El amarillo por vencidas debe ser menor que el rojo');
    if (val.diasAmarillo >= val.diasRojo) return toast('Los días para amarillo deben ser menos que para rojo');
    poner({ reglas: r });
  };
  const setTexto = (k, v) => { const t = { ...ui.textos }; if (!v.trim() || v.trim() === DICCIONARIO[k].base) delete t[k]; else t[k] = v.trim(); poner({ textos: t }); };
  const qq = q.trim().toLowerCase();
  const claves = Object.keys(DICCIONARIO).filter((k) => !qq || [DICCIONARIO[k].base, DICCIONARIO[k].donde, ui.textos[k] || ''].some((x) => x.toLowerCase().includes(qq)));
  return html`<section class="pt-panel pg-cust"><h2 class="pt-h">Reglas</h2>
      <p class="pt-nota">Cambian cómo calcula el Portal; igual que lo demás, las ves tú primero y el equipo hasta que publiques.</p>
      <table class="ta-tabla"><thead><tr><th>Regla</th><th>Valor</th><th>De siempre</th></tr></thead><tbody>
        ${Object.entries(REGLAS_INFO).map(([k, inf]) => html`<tr key=${k}><td><b>${inf.t}</b><br /><small class="tenue">${inf.d}</small></td>
          <td><input class="control chico pd-num" type="number" min=${inf.min} max=${inf.max} value=${ui.reglas[k] ?? REGLAS_BASE[k]} onChange=${(e) => setRegla(k, e.target.value)} /></td>
          <td class="num tenue">${REGLAS_BASE[k]}${ui.reglas[k] != null && ui.reglas[k] !== REGLAS_BASE[k] ? html` <button class="btn chico" onClick=${() => setRegla(k, '')}>Restaurar</button>` : null}</td></tr>`)}
      </tbody></table>
    </section>
    <section class="pt-panel pg-cust"><h2 class="pt-h">Textos de la interfaz <span class="num">${Object.keys(ui.textos).length} cambiados</span></h2>
      <label class="mt-buscar">${I('buscar')}<input placeholder="Buscar texto" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>
      <table class="ta-tabla"><thead><tr><th>Dónde</th><th>Texto</th></tr></thead><tbody>
        ${claves.map((k) => html`<tr key=${k}><td class="tenue">${DICCIONARIO[k].donde}</td>
          <td><input class="control chico pd-ancho" placeholder=${DICCIONARIO[k].base} value=${ui.textos[k] || ''} onChange=${(e) => setTexto(k, e.target.value)} /></td></tr>`)}
      </tbody></table>
      <p class="pt-nota">Vacío = el texto de siempre (el gris). Se publica con el botón de «Menú y tema».</p>
    </section>`;
}