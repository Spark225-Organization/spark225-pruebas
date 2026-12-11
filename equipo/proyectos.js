// Proyectos como en Notion: portafolio del lunes (por cliente, con salud) y página de cada proyecto
// con sus pestañas Actividades, Riesgos y decisiones, Minutas y Unidades.
// Los datos del proyecto, hitos y riesgos vienen de Notion (solo lectura); las tareas se editan aquí.
import { txtSaludProyecto, tareasPorFechar, puedeFecharPlan, fecharPorPlan, ponerTipoProyecto, etapaCliente, esAdmin, cuentaDe, renombrarProyectoLocal } from './store.js?v=202612111700';
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { hoyISO, sumarDias, ESTATUS, FASES_PROYECTO, SALUD_PROYECTO, ESTADO_HITO, SALUD_HITO, ESTADO_RIESGO, PRIORIDADES } from './datos.js?v=202612111700';
import { vigentes, visiblePara, estatusVisible, saludProyecto, prefsDe, guardarPrefs, mismaPersona } from './store.js?v=202612111700';
import { I, Anillo, Avatar, LogoCliente, Info, fechaRelativa, haceCuanto, Migas } from './ui.js?v=202612111700';
import { useVista, BarraVistas, Kanban, TarjetaBase } from './vistas-notion.js?v=202612111700';
import { ActividadesProyecto } from './actividades-proyecto.js?v=202612111700';
import { MenuEstado, etiquetaEstado, ElegirResponsable } from './estado-cuenta.js?v=202612111700';
import { tipoProyecto } from './proyectos-carpetas.js?v=202612111700';
import { MoverProyecto } from './mover-proyecto.js?v=202612111700';
import { colaborador } from './nube.js?v=202612111700';
const T_SALUD = () => `${txtSaludProyecto()} Sin evaluar: por iniciar o terminado. Un programa no tiene salud propia: la tienen sus unidades.`;

const FASE = Object.fromEntries(FASES_PROYECTO.map((f) => [f.id, f.nombre]));
const PRI = Object.fromEntries(PRIORIDADES.map((p) => [p.id, p.nombre]));
const fmt = (iso) => (iso ? new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: iso.slice(0, 4) === hoyISO().slice(0, 4) ? undefined : 'numeric' }).format(new Date(iso + 'T12:00:00')).replace('.', '') : '—');

export function NavClientes({ actual }) {
  return html`<nav class="segmentado" aria-label="Clientes y proyectos">${[['clientes', 'Clients', 'clientes'], ['proyectos', 'Master Proyectos', 'foco']].map(([k, t, ico]) => html`<a key=${k} href=${'#/' + k} role="button" aria-pressed=${actual === k} class="seg-link">${I(ico)}<span>${t}</span></a>`)}</nav>`;
}
export function ChipSalud({ s, razones }) {
  return html`<span class=${'sp sp-' + s} title=${(razones || []).join(' · ')}><i></i>${SALUD_PROYECTO[s]?.nombre || s}</span>`;
}

// ---------- Master Proyectos ----------
// «Portafolio» es la vista del lunes (por cliente y con salud); las otras tres son las vistas guardadas en Notion.
const VISTAS_PROYECTOS = [
  { id: 'portafolio', nombre: 'Portafolio', tipo: 'tabla', ayuda: 'Por cliente y con su salud: el cliente con el proyecto más delicado va primero.' },
  { id: 'tabla', nombre: 'Tabla', tipo: 'tabla', ayuda: 'Proyectos a los que les falta la fecha del próximo hito o el responsable (Project Owner).' },
  { id: 'board', nombre: 'Board', tipo: 'board', ayuda: 'Por fase.' },
  { id: 'todos', nombre: 'Todos los proyectos', tipo: 'tabla', ayuda: 'Todos los proyectos en orden alfabético.' },
];
export function Portafolio({ ctx }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const prefs = prefsDe(yo);
  const [vista, elegirVista] = useVista(yo, 'proyectos', VISTAS_PROYECTOS);
  const [ver, setVer] = useState(prefs.portafolio || 'activos');
  const [mios, setMios] = useState(false);
  const elegir = (v) => { setVer(v); guardarPrefs(yo, { portafolio: v }); };
  const per = (id) => db.personas.find((x) => x.id === id);
  const cliDe = (p) => db.clientes.find((x) => x.id === p.cliente);
  const irA = (p) => { location.hash = '#/proyecto/' + p.id; };
  // El proyecto «General» de cada cliente solo aparece si tiene tareas abiertas (son tareas sin proyecto específico).
  const lista = db.proyectos.filter((p) => !p.id.startsWith('g-') || vigentes().some((a) => a.proyecto === p.id && a.estatus !== 'hecho'))
    .filter((p) => (ver === 'todos' ? true : ver === 'terminados' ? p.fase === 'terminado' : p.fase !== 'terminado'))
    .filter((p) => !mios || p.responsable === yo || (p.equipo || []).includes(yo))
    .map((p) => ({ p, s: saludProyecto(p, hoy) }));
  // Las vistas de Notion muestran solo los proyectos de Notion (sin los «General» que arma el Portal).
  const deNotion = db.proyectos.filter((p) => !p.id.startsWith('g-')).map((p) => ({ p, s: saludProyecto(p, hoy) }));
  const cuenta = { en_riesgo: 0, atencion: 0, en_control: 0 };
  (vista.id === 'portafolio' ? lista : deNotion).forEach(({ s }) => { if (cuenta[s.salud] !== undefined) cuenta[s.salud]++; });
  const quien = (id) => (id ? html`<span class="ls-per"><${Avatar} p=${per(id)} />${per(id)?.corto}</span>` : html`<span class="tenue">—</span>`);
  const titulo = (p, s) => html`<div class="ls-t">${I(s.salud === 'programa' ? 'columnas' : 'foco')}<span><span class="ls-tit">${p.nombre}</span>${p.decision ? html`<small class="ambar">Decisión requerida: ${p.decision}</small>` : p.bloqueo ? html`<small>Bloqueo: ${p.bloqueo}</small>` : null}</span></div>`;

  let cuerpo;
  if (vista.id === 'portafolio') {
    // Agrupado por cliente; el cliente con el peor proyecto va primero. Las unidades van debajo de su programa.
    const porCliente = db.clientes.map((c) => {
      const suyos = lista.filter(({ p }) => p.cliente === c.id);
      const raiz = suyos.filter(({ p }) => !p.programa || !suyos.some((x) => x.p.id === p.programa));
      const filas = raiz.sort((a, b) => SALUD_PROYECTO[a.s.salud].orden - SALUD_PROYECTO[b.s.salud].orden || a.p.nombre.localeCompare(b.p.nombre))
        .flatMap((r) => [r, ...suyos.filter(({ p }) => p.programa === r.p.id).map((u) => ({ ...u, unidad: true }))]);
      return { c, filas, peor: Math.min(9, ...suyos.map(({ s }) => SALUD_PROYECTO[s.salud].orden)) };
    }).filter((g) => g.filas.length).sort((a, b) => a.peor - b.peor || a.c.nombre.localeCompare(b.c.nombre));
    cuerpo = html`<div class="ls-barra">
        <div class="segmentado chico">${[['activos', 'Activos'], ['terminados', 'Terminados'], ['todos', 'Todos']].map(([k, t]) => html`<button key=${k} aria-pressed=${ver === k} onClick=${() => elegir(k)}>${t}</button>`)}</div>
        <label class="ls-hechas"><input type="checkbox" checked=${mios} onChange=${() => setMios(!mios)} />Solo donde participo</label>
      </div>
      ${porCliente.length === 0 ? html`<div class="ls-vacia"><p>No hay proyectos con este filtro.</p></div>` : html`<div class="ls-marco"><table class="ls pf">
      <thead><tr><th class="c-tarea"><button disabled>Project</button></th><th><button disabled>Salud</button></th><th class="c-cli"><button disabled>Fase</button></th><th class="c-resp"><button disabled>Project Owner</button></th><th><button disabled>Tareas</button></th><th class="c-hito"><button disabled>Próximo hito</button></th></tr></thead>
      ${porCliente.map(({ c, filas }) => html`<tbody key=${c.id}>
        <tr class="ls-grupo"><th colspan="6" scope="rowgroup"><a class="pf-cli" href=${'#/cliente/' + c.id}><${LogoCliente} c=${c} tam="s" />${c.nombre}<b>${filas.length}</b></a></th></tr>
        ${filas.map(({ p, s, unidad }) => html`<tr key=${p.id} class=${'ls-fila' + (s.salud === 'en_riesgo' ? ' vencida' : '')} tabindex="0" onClick=${() => irA(p)} onKeyDown=${(e) => e.key === 'Enter' && irA(p)}>
          <td class="c-tarea"><div class=${'ls-t' + (unidad ? ' pf-unidad' : '')}>${I(s.salud === 'programa' ? 'columnas' : 'foco')}<span><span class="ls-tit">${p.nombre}</span>${p.decision ? html`<small class="ambar">Decisión requerida</small>` : p.bloqueo ? html`<small>Bloqueo: ${p.bloqueo}</small>` : null}</span></div></td>
          <td><${ChipSalud} s=${s.salud} razones=${s.razones} /><small class="pf-razon">${s.salud === 'en_control' ? '' : s.razones[0]}</small></td>
          <td class="c-cli">${FASE[p.fase || 'en_curso']}${p.esperaCliente ? html`<small class="pf-razon">Esperando cliente</small>` : null}</td>
          <td class="c-resp">${quien(p.responsable)}</td>
          <td class="num">${s.vivas}${s.vencidas ? html` <span class="ls-atraso">· ${s.vencidas} vencidas</span>` : ''}</td>
          <td class="c-hito">${p.proximoHito ? html`<span class="pf-hito">${p.proximoHito}</span><small class=${p.fechaProximoHito && p.fechaProximoHito < hoy ? 'rojo' : 'tenue'}>${fmt(p.fechaProximoHito)}</small>` : html`<span class="tenue">—</span>`}</td>
        </tr>`)}
      </tbody>`)}
    </table></div>`}`;
  } else if (vista.id === 'board') {
    const columnas = FASES_PROYECTO.map((f) => ({ id: f.id, nombre: f.nombre, lista: deNotion.filter(({ p }) => (p.fase || 'en_curso') === f.id)
      .sort((a, b) => SALUD_PROYECTO[a.s.salud].orden - SALUD_PROYECTO[b.s.salud].orden || a.p.nombre.localeCompare(b.p.nombre)) }));
    cuerpo = html`<${Kanban} columnas=${columnas} tarjeta=${({ p, s }) => html`<${TarjetaBase} key=${p.id} color=${cliDe(p)?.color} arriba=${cliDe(p)?.nombre} titulo=${p.nombre}
      nota=${p.bloqueo ? `Bloqueo: ${p.bloqueo}` : null} href=${'#/proyecto/' + p.id}
      abajo=${html`<${ChipSalud} s=${s.salud} razones=${s.razones} /><span class=${'pcard-f num' + (p.fechaProximoHito && p.fechaProximoHito < hoy ? ' rojo' : '')}>${p.fechaProximoHito ? fmt(p.fechaProximoHito) : ''}</span>`} />`} />`;
  } else {
    const filas = vista.id === 'tabla'
      ? deNotion.filter(({ p }) => !p.fechaProximoHito || !p.responsable).sort((a, b) => (cliDe(a.p)?.nombre || '').localeCompare(cliDe(b.p)?.nombre || '') || a.p.nombre.localeCompare(b.p.nombre))
      : [...deNotion].sort((a, b) => a.p.nombre.localeCompare(b.p.nombre));
    const tabla = vista.id === 'tabla';
    cuerpo = filas.length === 0 ? html`<div class="ls-vacia"><p>${tabla ? 'Todos los proyectos tienen fecha de próximo hito y responsable.' : 'No hay proyectos.'}</p></div>` : html`<div class="ls-marco"><table class="ls pf">
      <thead><tr><th class="c-tarea"><button disabled>Project</button></th><th class="c-cli"><button disabled>Cliente</button></th>
        ${tabla ? html`<th class="c-hito"><button disabled>Próximo hito</button></th><th><button disabled>Fecha próximo hito</button></th><th class="c-resp"><button disabled>Project Owner</button></th><th><button disabled>Salud</button></th><th><button disabled>Fase</button></th>`
          : html`<th><button disabled>Salud</button></th><th><button disabled>Tareas vencidas</button></th><th><button disabled>Última edición</button></th><th><button disabled>Fase</button></th><th class="c-resp"><button disabled>Assign</button></th>`}</tr></thead>
      <tbody>${filas.map(({ p, s }) => html`<tr key=${p.id} class=${'ls-fila' + (s.salud === 'en_riesgo' ? ' vencida' : '')} tabindex="0" onClick=${() => irA(p)} onKeyDown=${(e) => e.key === 'Enter' && irA(p)}>
        <td class="c-tarea">${titulo(p, s)}</td>
        <td class="c-cli">${cliDe(p) ? html`<span class="ls-cli" style=${`--c:${cliDe(p).color}`}><i></i>${cliDe(p).nombre}</span>` : html`<span class="tenue">—</span>`}</td>
        ${tabla ? html`<td class="c-hito">${p.proximoHito || html`<span class="tenue">—</span>`}</td>
            <td class=${p.fechaProximoHito ? '' : 'ambar'}>${p.fechaProximoHito ? fmt(p.fechaProximoHito) : 'Falta'}</td>
            <td class="c-resp">${p.responsable ? quien(p.responsable) : html`<span class="ambar">Falta</span>`}</td>
            <td><${ChipSalud} s=${s.salud} razones=${s.razones} /></td><td>${FASE[p.fase || 'en_curso']}</td>`
          : html`<td><${ChipSalud} s=${s.salud} razones=${s.razones} /></td>
            <td class="num">${s.vencidas ? html`<span class="ls-atraso">${s.vencidas}</span>` : '0'}</td>
            <td class="tenue">${p.notionEditado ? haceCuanto(p.notionEditado) : '—'}</td>
            <td>${FASE[p.fase || 'en_curso']}</td>
            <td class="c-resp">${(p.equipo || []).length ? html`<span class="vn-avs">${p.equipo.slice(0, 4).map((id) => html`<${Avatar} key=${id} p=${per(id)} />`)}</span>` : quien(p.responsable)}</td>`}
      </tr>`)}</tbody></table></div>`;
  }

  return html`
    <header class="cab-inicio">
      <div class="cab-dia"><h1>Master Proyectos <${Info} t=${T_SALUD()} /></h1><span class="sub num">${vista.id === 'portafolio' ? lista.length : deNotion.length} proyectos</span></div>
      <${NavClientes} actual="proyectos" />
    </header>
    <${BarraVistas} vistas=${VISTAS_PROYECTOS} actual=${vista} elegir=${elegirVista} />
    <p class="cli-regla"><${ChipSalud} s="en_riesgo" /> ${cuenta.en_riesgo} <${ChipSalud} s="atencion" /> ${cuenta.atencion} <${ChipSalud} s="en_control" /> ${cuenta.en_control}
      <span class="tenue">${txtSaludProyecto()}</span></p>
    ${cuerpo}`;
}

// ---------- Página del proyecto ----------
export function DetalleProyecto({ id, ctx }) {
  const { db, yo } = ctx;
  const p = db.proyectos.find((x) => x.id === id);
  const [pest, setPest] = useState('actividades');
  const [mover, setMover] = useState(false);
  const [renombrar, setRenombrar] = useState(null);
  const [renOcupado, setRenOcupado] = useState(false);
  if (!p) return html`<div class="vacio">${I('foco')}<p>Ese proyecto ya no está.</p><a class="btn" href="#/proyectos">Volver a Master Proyectos</a></div>`;
  const guardarNombre = async () => {
    const n = renombrar.trim(); if (!n || n === p.nombre) return setRenombrar(null);
    setRenOcupado(true);
    try {
      if (p.notionId) {
        const r = await colaborador('proyecto_renombrar', { id: p.id, nombre: n }).catch((e) => ({ ok: false, error: e.message }));
        if (!r?.ok) return ctx.toast(r?.error || 'No se pudo cambiar en Notion.');
      }
      const r = renombrarProyectoLocal(p.id, n, yo);
      if (!r.ok) return ctx.toast(r.motivo);
      ctx.toast(p.notionId ? 'Nombre cambiado. También en Notion.' : 'Nombre cambiado');
      setRenombrar(null);
    } finally { setRenOcupado(false); }
  };
  const hoy = hoyISO();
  const c = db.clientes.find((x) => x.id === p.cliente);
  const s = saludProyecto(p, hoy);
  const r = db.personas.find((x) => x.id === p.responsable);
  const tareas = vigentes().filter((a) => a.proyecto === p.id && visiblePara(a, yo));
  const hitos = (db.hitos || []).filter((h) => h.proyecto === p.id).sort((a, b) => (a.fechaInterna || '9999').localeCompare(b.fechaInterna || '9999'));
  const riesgos = (db.riesgos || []).filter((x) => x.proyecto === p.id).sort((a, b) => (a.estado === 'resuelto') - (b.estado === 'resuelto') || (a.fechaLimite || '9999').localeCompare(b.fechaLimite || '9999'));
  const minutas = db.minutas.filter((m) => m.proyecto === p.id || (!m.proyecto && m.cliente === p.cliente));
  const unidades = db.proyectos.filter((x) => x.programa === p.id);
  const programa = p.programa && db.proyectos.find((x) => x.id === p.programa);
  const per = (pid) => db.personas.find((x) => x.id === pid);
  const tabs = [['actividades', 'Actividades', tareas.filter((a) => a.estatus !== 'hecho').length], ['riesgos', 'Riesgos y decisiones', riesgos.filter((x) => x.estado !== 'resuelto').length], ['minutas', 'Minutas', minutas.length], ...(unidades.length ? [['unidades', 'Unidades', unidades.length]] : [])];
  const tarjeta = (titulo, cuerpo, extra, clase = '') => cuerpo && html`<section class=${'ca-panel pp-dato ' + clase}><h3>${titulo}${extra ? html`<small>${extra}</small>` : null}</h3><p>${cuerpo}</p></section>`;

  return html`<div class="ficha-cli proyecto" style=${`--c:${c?.color || 'var(--chispa)'}`}>
    <header class="fc-cab">
      <${Migas} partes=${[tipoProyecto(p, db) === 'internos' ? { t: 'Iniciativas estratégicas', href: '#/proyectos' } : { t: 'Clientes', href: '#/clientes' }, ...(c ? [{ t: c.nombre, href: '#/cliente/' + c.id }] : []), ...(cuentaDe(p) ? [{ t: cuentaDe(p).nombre, href: '#/cliente/' + c.id }] : []), ...(programa ? [{ t: programa.nombre, href: '#/proyecto/' + programa.id }] : []), { t: p.nombre }]} />
      <div class="fc-id">
        ${c && html`<a href=${'#/cliente/' + c.id} title=${c.nombre}><${LogoCliente} c=${c} tam="l" /></a>`}
        <div class="fc-tit">
          <span class="pp-cli">${c?.nombre || 'Sin cliente'}${programa ? html` · <a href=${'#/proyecto/' + programa.id}>${programa.nombre}</a>` : ''}</span>
          ${renombrar !== null ? html`<form class="pr-renombrar" onSubmit=${(e) => { e.preventDefault(); guardarNombre(); }}>
              <input class="control" value=${renombrar} onInput=${(e) => setRenombrar(e.target.value)} aria-label="Nombre del proyecto" autoFocus disabled=${renOcupado} />
              <button class="btn prim chico" type="submit" disabled=${renOcupado || !renombrar.trim()}>${renOcupado ? 'Guardando…' : 'Guardar'}</button>
              <button class="btn fantasma chico" type="button" onClick=${() => setRenombrar(null)} disabled=${renOcupado}>Cancelar</button></form>`
            : html`<h1>${p.nombre}${!String(p.id).startsWith('g-') && (esAdmin(yo) || mismaPersona(p.responsable, yo)) && html` <button class="icon-btn chico pr-lapiz" onClick=${() => setRenombrar(p.nombre)} title="Cambiar el nombre" aria-label="Cambiar el nombre">${I('editar')}</button>`}</h1>`}
          <div class="fc-meta"><${ChipSalud} s=${s.salud} razones=${s.razones} /><span class="pp-fase">${FASE[p.fase || 'en_curso']}</span>${p.esperaCliente ? html`<span class="pp-fase ambar">Esperando cliente</span>` : null}${p.archivado || p.cancelado ? html`<span class="pp-fase ambar">${etiquetaEstado('proyecto', p)}${p.cancelado?.motivo ? ': ' + p.cancelado.motivo : ''}</span>` : null}
</div>
        </div>
      </div>
    </header>
    <div class="pr-barra">
      <div class="pr-barra-i">
        ${tipoProyecto(p, db) === 'internos' ? html`<a class="btn" href="#/proyectos">${I('flecha')}Iniciativas</a>`
          : tipoProyecto(p, db) === 'preventa' ? html`<a class="btn" href="#/pipeline">${I('flecha')}Pipeline</a>`
          : c ? html`<a class="btn" href=${'#/cliente/' + c.id}>${I('flecha')}${c.nombre}</a>` : null}
        <${MenuEstado} tipo="proyecto" obj=${p} ctx=${ctx} />
        ${!p.tipo && c && etapaCliente(c) === 'activo' && !String(p.id).startsWith('g-') && (esAdmin(yo) || mismaPersona(p.responsable, yo)) && html`<button class="btn" title=${p.tipoPortal === 'preventa' ? 'Ya es un proyecto en ejecución del cliente' : 'Cuenta nueva que aún no ganamos: sale en Pipeline › Clientes actuales'}
          onClick=${() => { const r = ponerTipoProyecto(p.id, p.tipoPortal === 'preventa' ? null : 'preventa', yo); ctx.toast(r.ok ? (p.tipoPortal === 'preventa' ? 'Ahora sale en Pipeline' : 'Volvió a proyectos del cliente') : r.motivo); }}>
          ${p.tipoPortal === 'preventa' ? 'Ya lo ganamos' : 'Pasar a pre-venta'}</button>`}
        <${ElegirResponsable} tipo="proyecto" obj=${p} ctx=${ctx} />
        ${!String(p.id).startsWith('g-') && (esAdmin(yo) || mismaPersona(p.responsable, yo)) && html`<button class="btn" onClick=${() => setMover(true)} title="Pasarlo a otro cliente, cuenta o proyecto">${I('adelante')}Mover</button>`}
      </div>
      <div class="pr-barra-d">
        ${p.drive && html`<a class="btn" href=${p.drive} target="_blank" rel="noopener">${I('drive')}Drive</a>`}
        ${p.notion && html`<a class="btn" href=${p.notion} target="_blank" rel="noopener">${I('externo')}Editar en Notion</a>`}
        <button class="btn prim" onClick=${() => ctx.crear('tarea', { cliente: p.cliente, proyecto: p.id })}>${I('mas')}Tarea</button>
      </div>
    </div>

    ${mover && html`<${MoverProyecto} p=${p} ctx=${ctx} cerrar=${() => setMover(false)} />`}
    ${(() => { const pf = tareasPorFechar(p); if (!pf.length) return null;
      const puede = puedeFecharPlan(p, yo), fd = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
      return html`<section class="pp-plan" role="status">${I('calendario')}<div><b>${pf.length} ${pf.length === 1 ? 'tarea del plan no tiene' : 'tareas del plan no tienen'} fecha</b>
        <span>El proyecto arrancó el ${fd(p.fechaArranque)}: cada una toma su Día del plan desde esa fecha (${pf.slice(0, 3).map((a) => `D+${a.diaPlan} → ${fd(sumarDias(p.fechaArranque, Number(a.diaPlan)))}`).join(' · ')}${pf.length > 3 ? '…' : ''}).</span></div>
        ${puede ? html`<button class="btn prim chico" onClick=${() => { if (!confirm(`¿Poner fecha a ${pf.length} ${pf.length === 1 ? 'tarea' : 'tareas'}? También se actualiza en Notion.`)) return; const r = fecharPorPlan(p.id, yo); ctx.toast(r.ok ? `Listo: ${r.n} ${r.n === 1 ? 'tarea con fecha' : 'tareas con fecha'}` : r.motivo); }}>Poner fechas del plan</button>`
          : html`<small class="tenue">Las pone el Administrador o el responsable del proyecto.</small>`}</section>`; })()}
    <div class="pr-res">
      <section class=${'pr-pulso sp-' + s.salud}>
        <div class="pr-pulso-s"><span class="pr-et">Salud <${Info} t=${T_SALUD()} /></span><${ChipSalud} s=${s.salud} />${s.razones.length ? html`<small>${s.razones.join(' · ')}</small>` : null}</div>
        <dl class="pr-cifras num"><div><dt>Tareas vivas</dt><dd>${s.vivas}</dd></div><div><dt>Vencidas</dt><dd class=${s.vencidas ? 'rojo' : ''}>${s.vencidas}</dd></div><div><dt>Días sin señal</dt><dd>${s.dias ?? '—'}</dd></div></dl>
        ${p.proximoHito && html`<div class="pr-hito"><span class="pr-et">${I('bandera')}Próximo hito${p.fechaProximoHito ? html` · <b class=${p.fechaProximoHito < hoy ? 'rojo' : ''}>${fmt(p.fechaProximoHito)}</b>` : ' · sin fecha'}</span><${Leer} t=${p.proximoHito} lineas=${2} /></div>`}
      </section>
      ${(p.decision || p.bloqueo) && html`<section class="pr-alertas">
        ${p.decision && html`<article class="pr-alerta"><span class="pr-et">${I('alerta')}Decisión requerida</span><${Leer} t=${p.decision} lineas=${3} /></article>`}
        ${p.bloqueo && html`<article class="pr-alerta bloqueo"><span class="pr-et">${I('candado')}Bloqueo principal</span><${Leer} t=${p.bloqueo} lineas=${3} /></article>`}
      </section>`}
      ${(p.objetivo || p.kpiExito || p.actualizacion) && html`<div class="pr-dos">
        ${(p.objetivo || p.kpiExito) && html`<section class="pr-caja">
          ${p.objetivo && html`<span class="pr-et">Objetivo</span><${Leer} t=${p.objetivo} lineas=${3} />`}
          ${p.kpiExito && html`<span class="pr-et">KPI de éxito</span><${Leer} t=${p.kpiExito} lineas=${3} />`}
          ${p.resultado && html`<span class="pr-et">Resultado actual</span><${Leer} t=${p.resultado} lineas=${3} />`}
        </section>`}
        ${p.actualizacion && html`<section class="pr-caja"><span class="pr-et">Actualización ejecutiva${p.fechaActualizacion ? html` · ${fmt(p.fechaActualizacion)}` : ''}</span><${Leer} t=${p.actualizacion} lineas=${6} /></section>`}
      </div>`}
    </div>

    <div class="segmentado fm-tabs" role="tablist">${tabs.map(([k, t, n]) => html`<button key=${k} role="tab" aria-pressed=${pest === k} onClick=${() => setPest(k)}>${t}<span class="num pp-n">${n}</span></button>`)}</div>

    ${pest === 'actividades' && html`<${ActividadesProyecto} p=${p} tareas=${tareas} ctx=${ctx} yo=${yo} per=${per} />`}

    ${pest === 'riesgos' && (riesgos.length === 0 ? html`<div class="ls-vacia"><p>Sin riesgos ni decisiones registrados.</p></div>` : html`<div class="pp-riesgos">${riesgos.map((x) => html`
      <a key=${x.id} class=${'pp-riesgo' + (x.estado === 'resuelto' ? ' resuelto' : '')} href=${x.notion} target="_blank" rel="noopener">
        <div class="pp-r-top"><span class=${'pp-tipo t-' + (x.tipo || '').toLowerCase().replace(/[^a-z]/g, '')}>${x.tipo || 'Registro'}</span>${x.severidad && html`<span class=${'pp-sev s-' + x.severidad.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}>${x.severidad}</span>`}
          ${x.escalar && html`<span class="pp-escalar">Escalar a Carlos</span>`}<span class="pp-r-estado">${ESTADO_RIESGO[x.estado]}</span></div>
        <b>${x.titulo}</b>
        ${(x.recomendacion || x.contexto) && html`<p>${x.recomendacion ? `Recomendación: ${x.recomendacion}` : x.contexto}</p>`}
        ${x.resolucion && html`<p class="tenue">Resolución: ${x.resolucion}</p>`}
        <span class="pp-r-pie">${x.responsable ? html`<${Avatar} p=${per(x.responsable)} />${per(x.responsable)?.corto}` : ''}${x.fechaLimite ? html`<span class=${x.estado !== 'resuelto' && x.fechaLimite < hoy ? 'rojo' : ''}>Límite ${fmt(x.fechaLimite)}</span>` : ''}</span>
      </a>`)}</div>`)}

    ${pest === 'minutas' && (minutas.length === 0 ? html`<div class="ls-vacia"><p>Cuando llegue la minuta de una junta de este proyecto, aparece aquí.</p></div>` : html`<ul class="ca-lista pp-minutas">${minutas.map((m) => html`<li key=${m.id}><button onClick=${() => ctx.abrirMinuta(m.id)}>
      ${I('nota')}<span class="cl-t">${m.titulo}</span>${!m.proyecto && html`<small class="tenue">del cliente</small>`}<span class="num cl-f">${haceCuanto(m.fecha)}</span></button></li>`)}</ul>`)}

    ${pest === 'unidades' && html`<ul class="ca-proyectos">${unidades.map((u) => {
      const su = saludProyecto(u, hoy);
      return html`<li key=${u.id}><a class="cp-t" href=${'#/proyecto/' + u.id}><b>${u.nombre}</b><small>${FASE[u.fase || 'en_curso']} · ${su.vivas} tareas vivas</small></a><${ChipSalud} s=${su.salud} razones=${su.razones} /><${Avatar} p=${per(u.responsable)} /></li>`;
    })}</ul>`}

    ${p.deNotion && html`<p class="ca-nota">Los datos del proyecto y los riesgos vienen de Notion y se actualizan cada 15 minutos. Las tareas se editan aquí.</p>`}
  </div>`;
}

// Texto largo de Notion: se ven unas líneas y «Ver más» abre el resto (2 dic).
function Leer({ t, lineas = 3 }) {
  const [abierto, setAbierto] = useState(false);
  const largo = (t || '').length > lineas * 90;
  return html`<div class="pr-leer"><p class=${abierto || !largo ? '' : 'corto'} style=${`--l:${lineas}`}>${t}</p>
    ${largo && html`<button class="enlace pr-mas" onClick=${() => setAbierto(!abierto)}>${abierto ? 'Ver menos' : 'Ver más'}</button>`}</div>`;
}
