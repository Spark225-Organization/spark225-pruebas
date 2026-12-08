// Proyectos (menú): todos los proyectos, organizados como carpetas.
// Por defecto se ven los de clientes; arriba se cambia a Pre-venta, Internos o Todos.
// Formas de organizar: carpetas por cliente (con el programa como subcarpeta), por estado o en una sola cuadrícula.
// Filtros: buscar, estado del proyecto, persona y «solo donde participo». Lo elegido se recuerda por persona.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar, LogoCliente, fechaRelativa } from './ui.js?v=202612081730';
import { hoyISO, FASES_PROYECTO } from './datos.js?v=202612081730';
import { vigentes, participa, visiblePara, prefsDe, guardarPrefs, etapaCliente, semaforoProyecto, saludProyecto, SEMAFORO, mismaPersona, tipoEfectivo, cuentasDe, ESTADOS_CUENTA, puedeOrganizarCliente, guardarCuentas, cuentasSugeridas, personasUnicas } from './store.js?v=202612081730';
import { Kanban } from './vistas-notion.js?v=202612081730';

const NOTION_PROYECTOS = 'https://app.notion.com/p/5089f8b5edf8442e965575cc50322587';
const ORDEN_S = { riesgo: 0, espera: 1, atencion: 2, control: 3 };
const FASE = Object.fromEntries(FASES_PROYECTO.map((f) => [f.id, f.nombre]));
const esGeneral = (p) => String(p.id).startsWith('g-');
const sinAcentos = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// De qué tipo es el proyecto. Si Notion aún no tiene «Tipo», se deduce de la etapa del cliente.
export function tipoProyecto(p, db) {
  const t = tipoEfectivo(p);
  if (t === 'ejecucion') return 'clientes';
  if (t === 'preventa') return 'preventa';
  if (t === 'interno') return 'internos';
  const e = etapaCliente(db.clientes.find((c) => c.id === p.cliente));
  return p.cliente === 'interno' || e === 'interna' ? 'internos' : e === 'potencial' ? 'preventa' : 'clientes';
}

const TIPOS = [
  { id: 'clientes', nombre: 'De clientes' }, { id: 'preventa', nombre: 'Pre-venta' }, { id: 'internos', nombre: 'Internos' }, { id: 'todos', nombre: 'Todos' },
];
const ORGANIZAR = [
  { id: 'carpetas', nombre: 'Carpetas', ico: 'carpeta', ayuda: 'Una carpeta por iniciativa; dentro, sus proyectos internos.' },
  { id: 'estado', nombre: 'Por semáforo', ico: 'columnas', ayuda: 'Columnas por semáforo: riesgo, espera de cliente, atención y en control.' },
  { id: 'fase', nombre: 'Por fase', ico: 'columnas', ayuda: 'Columnas por fase del proyecto: por iniciar, en curso, en pausa y terminado.' },
  { id: 'tarjetas', nombre: 'Tarjetas', ico: 'lista', ayuda: 'Todos los proyectos juntos, en el orden elegido.' },
];
const ESTADOS = [
  { id: 'vigentes', nombre: 'Vigentes', f: (p) => p.fase !== 'terminado' && !p.archivado }, { id: 'en_curso', nombre: 'En curso', f: (p) => (p.fase || 'en_curso') === 'en_curso' && !p.archivado },
  { id: 'en_pausa', nombre: 'En pausa', f: (p) => p.fase === 'en_pausa' && !p.archivado }, { id: 'terminado', nombre: 'Terminados', f: (p) => p.fase === 'terminado' && !p.cancelado && !p.archivado },
  { id: 'cancelado', nombre: 'Cancelados', f: (p) => !!p.cancelado && !p.archivado }, { id: 'archivado', nombre: 'Archivados', f: (p) => !!p.archivado }, { id: 'todos', nombre: 'Todos', f: () => true },
];
const ORDENES = [
  { id: 'atencion', nombre: 'Lo delicado primero' }, { id: 'az', nombre: 'A–Z' }, { id: 'tareas', nombre: 'Más tareas vivas' }, { id: 'hito', nombre: 'Próximo hito' },
];

const Sema = ({ s }) => html`<span class=${'cp-sema s-' + s} title=${SEMAFORO[s].nombre}>${SEMAFORO[s].simbolo}</span>`;

export function ProyectosPortal({ ctx, soloInternos = true }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const pr = { pyTipo: 'clientes', pyOrg: 'carpetas', pyEstado: 'vigentes', pyOrden: 'atencion', pyPersona: '', ...prefsDe(yo) };
  // Spec 2 dic (punto 4): esta página es «Iniciativas estratégicas»: solo el trabajo interno. Los de clientes van en Clientes y la pre-venta en Pipeline.
  if (soloInternos) pr.pyTipo = 'internos';
  const [, refrescar] = useState(0);
  const poner = (c) => { guardarPrefs(yo, c); refrescar((n) => n + 1); };
  const [buscar, setBuscar] = useState('');
  const [mios, setMios] = useState(false);
  const [abiertas, setAbiertas] = useState(() => new Set(pr.pyAbiertas || []));
  const alternar = (id) => { const n = new Set(abiertas); n.has(id) ? n.delete(id) : n.add(id); setAbiertas(n); guardarPrefs(yo, { pyAbiertas: [...n] }); };

  const cliDe = (id) => db.clientes.find((c) => c.id === id);
  const per = (id) => db.personas.find((x) => x.id === id);
  const vivas = vigentes().filter((a) => a.estatus !== 'hecho' && visiblePara(a, yo));
  const estoyEn = (p) => mismaPersona(p.responsable, yo) || (p.equipo || []).includes(yo) || vivas.some((a) => a.proyecto === p.id && participa(a, yo));
  const estado = ESTADOS.find((e) => e.id === pr.pyEstado) || ESTADOS[0];
  const q = sinAcentos(buscar.trim());

  const todos = db.proyectos.filter((p) => !esGeneral(p)).map((p) => {
    const t = vivas.filter((a) => a.proyecto === p.id || db.proyectos.some((u) => u.programa === p.id && u.id === a.proyecto));
    return { p, c: cliDe(p.cliente), tipo: tipoProyecto(p, db), s: semaforoProyecto(p, hoy), sp: saludProyecto(p, hoy), t,
      vencidas: t.filter((a) => !a.sinFecha && a.fecha < hoy).length, esPrograma: db.proyectos.some((u) => u.programa === p.id) };
  });
  const cuentaTipo = (id) => todos.filter((x) => !x.esPrograma && (id === 'todos' || x.tipo === id) && estado.f(x.p)).length;
  const coincide = (x) => !q || sinAcentos(x.p.nombre).includes(q) || sinAcentos(x.c?.nombre).includes(q) || sinAcentos(x.p.nombreCompleto).includes(q);
  const lista = todos.filter((x) => (pr.pyTipo === 'todos' || x.tipo === pr.pyTipo) && estado.f(x.p) && coincide(x)
    && (!mios || estoyEn(x.p)) && (!pr.pyPersona || mismaPersona(x.p.responsable, pr.pyPersona) || x.t.some((a) => participa(a, pr.pyPersona))));
  const ordenar = (l) => [...l].sort(pr.pyOrden === 'az' ? (a, b) => a.p.nombre.localeCompare(b.p.nombre)
    : pr.pyOrden === 'tareas' ? (a, b) => b.t.length - a.t.length || a.p.nombre.localeCompare(b.p.nombre)
    : pr.pyOrden === 'hito' ? (a, b) => (a.p.fechaProximoHito || '9999').localeCompare(b.p.fechaProximoHito || '9999') || a.p.nombre.localeCompare(b.p.nombre)
    : (a, b) => ORDEN_S[a.s] - ORDEN_S[b.s] || b.vencidas - a.vencidas || a.p.nombre.localeCompare(b.p.nombre));

  const gente = [...new Set(db.proyectos.map((p) => p.responsable).filter(Boolean))].map(per).filter(Boolean).sort((a, b) => (a.corto || '').localeCompare(b.corto || ''));

  const tarjeta = (x, chica) => {
    const r = per(x.p.responsable);
    return html`<a key=${x.p.id} class=${'cp-card pc-card' + (chica ? ' chica' : '')} href=${'#/proyecto/' + x.p.id}>
      <div class="cp-card-cab">${!chica && x.c && html`<${LogoCliente} c=${x.c} tam="s" />`}<b>${x.p.nombre}</b><${Sema} s=${x.s} />${r && html`<${Avatar} p=${r} />`}</div>
      <div class="pc-meta"><span class=${'pc-fase' + (x.p.cancelado || x.p.archivado ? ' ambar' : '')}>${x.p.archivado ? 'Archivado' : x.p.cancelado ? 'Cancelado' : FASE[x.p.fase || 'en_curso']}</span>${!chica && x.c ? html`<span class="tenue">${x.c.nombre}</span>` : null}</div>
      <div class="cp-cifras"><span><b class="num">${x.t.length}</b><small>tareas vivas</small></span><span><b class=${'num' + (x.vencidas ? ' rojo' : '')}>${x.vencidas}</b><small>vencidas</small></span></div>
      ${x.p.proximoHito ? html`<p class="pc-hito">${I('bandera')}<span>${x.p.proximoHito}</span>${x.p.fechaProximoHito ? html`<small class=${x.p.fechaProximoHito < hoy ? 'rojo' : 'tenue'}>${fechaRelativa(x.p.fechaProximoHito)}</small>` : null}</p>`
        : x.s !== 'control' && x.sp.razones[0] ? html`<p class="cp-dato">${x.sp.razones[0]}</p>` : null}
    </a>`;
  };

  // ---- Carpetas: cliente › (programa › unidades) / proyectos sueltos ----
  const carpetas = () => {
    const porCliente = new Map();
    lista.forEach((x) => { const k = x.p.cliente || 'sin'; porCliente.set(k, [...(porCliente.get(k) || []), x]); });
    // Un programa cuenta en su carpeta aunque el filtro lo deje fuera, si alguna unidad suya sí pasa.
    const grupos = [...porCliente.entries()].map(([cid, l]) => ({ cid, c: cliDe(cid), l, peor: Math.min(...l.map((x) => ORDEN_S[x.s])), vivas: l.reduce((n, x) => n + (x.esPrograma ? 0 : x.t.length), 0) }))
      .sort((a, b) => (pr.pyOrden === 'az' ? (a.c?.nombre || '').localeCompare(b.c?.nombre || '') : pr.pyOrden === 'tareas' ? b.vivas - a.vivas : a.peor - b.peor || (a.c?.nombre || '').localeCompare(b.c?.nombre || '')));
    if (!grupos.length) return null;
    const abierta = (id) => abiertas.has(id) || !!q || grupos.length === 1;
    return html`<div class="pc-carpetas">${grupos.map(({ cid, c, l }) => {
      const ids = new Set(l.map((x) => x.p.id));
      const programas = l.filter((x) => x.esPrograma);
      const unidadesDe = (pid) => ordenar(l.filter((x) => x.p.programa === pid));
      // Unidades cuyo programa no pasó el filtro: se agrupan igual bajo el nombre del programa.
      const huerfanas = [...new Set(l.filter((x) => x.p.programa && !ids.has(x.p.programa)).map((x) => x.p.programa))];
      const sueltos = ordenar(l.filter((x) => !x.esPrograma && !x.p.programa));
      const cuenta = l.filter((x) => !x.esPrograma).length;
      const sem = ['riesgo', 'espera', 'atencion', 'control'].map((s) => [s, l.filter((x) => !x.esPrograma && x.s === s).length]).filter(([, n]) => n);
      const sub = (pid, nombre, x) => { const us = unidadesDe(pid); return html`<div key=${pid} class="pc-sub">
        <a class="pc-sub-cab" href=${'#/proyecto/' + pid}>${I('carpeta')}<b>${nombre}</b><span class="num tenue">${us.length} ${us.length === 1 ? 'unidad' : 'unidades'}</span>${x && html`<span class="pc-fase">${FASE[x.p.fase || 'en_curso']}</span>`}</a>
        <div class="cp-grid pc-grid">${us.map((u) => tarjeta(u, true))}</div></div>`; };
      return html`<section key=${cid} class=${'pc-carpeta' + (abierta(cid) ? ' abierta' : '')}>
        <div class="pc-cab-f"><button class="pc-cab" aria-expanded=${abierta(cid)} onClick=${() => alternar(cid)}>
          <span class="pc-pesta">${I(abierta(cid) ? 'carpeta-abierta' : 'carpeta')}</span>
          ${c ? html`<${LogoCliente} c=${c} tam="s" />` : null}<b>${cid === 'interno' ? 'Spark225 · operación interna' : c?.nombre || 'Sin cliente'}</b>
          <span class="num tenue">${cuenta} ${cuenta === 1 ? (soloInternos ? 'proyecto interno' : 'proyecto') : (soloInternos ? 'proyectos internos' : 'proyectos')}</span>
          <span class="pc-sem">${sem.map(([s, n]) => html`<span key=${s} class=${'s-' + s}>${SEMAFORO[s].simbolo} ${n}</span>`)}</span>
        </button>${c && !soloInternos && html`<a class="pc-ir" href=${'#/cliente/' + c.id}>Ver cliente</a>`}</div>
        ${abierta(cid) && html`<div class="pc-dentro">
          ${programas.map((x) => sub(x.p.id, x.p.nombre, x))}
          ${huerfanas.map((pid) => sub(pid, db.proyectos.find((p) => p.id === pid)?.nombre || 'Programa', null))}
          ${sueltos.length ? html`<div class="cp-grid pc-grid">${sueltos.map((x) => tarjeta(x, true))}</div>` : null}
        </div>`}
      </section>`;
    })}</div>`;
  };

  let cuerpo;
  const sinProgramas = ordenar(lista.filter((x) => !x.esPrograma));
  if (!lista.length) cuerpo = html`<div class="ls-vacia"><p>${q ? `Nada coincide con «${buscar}».` : 'No hay proyectos con estos filtros.'}</p>
    <button class="btn" onClick=${() => { setBuscar(''); setMios(false); poner({ pyEstado: 'vigentes', pyPersona: '' }); }}>Quitar filtros</button></div>`;
  else if (pr.pyOrg === 'estado') cuerpo = html`<${Kanban} columnas=${['riesgo', 'espera', 'atencion', 'control'].map((s) => ({ id: s, nombre: SEMAFORO[s].nombre, icono: html`<${Sema} s=${s} />`, lista: sinProgramas.filter((x) => x.s === s) }))} tarjeta=${(x) => tarjeta(x)} vacia="Ninguno" />`;
  else if (pr.pyOrg === 'fase') cuerpo = html`<${Kanban} columnas=${FASES_PROYECTO.map((f) => ({ id: f.id, nombre: f.nombre, lista: sinProgramas.filter((x) => (x.p.fase || 'en_curso') === f.id) }))} tarjeta=${(x) => tarjeta(x)} vacia="Ninguno" />`;
  else if (pr.pyOrg === 'tarjetas') cuerpo = html`<div class="cp-grid">${sinProgramas.map((x) => tarjeta(x))}</div>`;
  else cuerpo = carpetas();

  const org = ORGANIZAR.find((o) => o.id === pr.pyOrg) || ORGANIZAR[0];
  const nProy = lista.filter((x) => !x.esPrograma).length;
  const nIni = new Set(lista.filter((x) => !x.esPrograma).map((x) => x.p.cliente)).size;
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>${soloInternos ? 'Iniciativas estratégicas' : 'Proyectos'}</h1><span class="sub num">${soloInternos ? `${nIni} ${nIni === 1 ? 'iniciativa' : 'iniciativas'} · ${nProy} ${nProy === 1 ? 'proyecto interno' : 'proyectos internos'}` : `${nProy} ${nProy === 1 ? 'proyecto' : 'proyectos'}`}</span></div>
      <a class="btn" href=${NOTION_PROYECTOS} target="_blank" rel="noopener">Master Proyectos ${I('externo')}</a></header>
    ${soloInternos ? html`<p class="pt-nota pc-aviso">Aquí va el trabajo estratégico interno de Spark225. Los proyectos de clientes están en <a href="#/clientes">Clientes</a> (dentro de cada cliente) y la pre-venta en <a href="#/pipeline">Pipeline</a>.</p>`
      : html`<div class="segmentado pc-tipos" role="tablist" aria-label="Tipo de proyecto">${TIPOS.map((t) => html`<button key=${t.id} role="tab" aria-pressed=${pr.pyTipo === t.id} onClick=${() => poner({ pyTipo: t.id })}>${t.nombre}<span class="num pp-n">${cuentaTipo(t.id)}</span></button>`)}</div>`}
    <div class="pc-barra">
      <label class="pc-buscar">${I('buscar')}<input class="control" type="search" placeholder=${soloInternos ? 'Buscar iniciativa o proyecto' : 'Buscar proyecto o cliente'} value=${buscar} onInput=${(e) => setBuscar(e.target.value)} /></label>
      <div class="segmentado chico" role="group" aria-label="Organizar">${ORGANIZAR.map((o) => html`<button key=${o.id} aria-pressed=${pr.pyOrg === o.id} title=${o.ayuda} onClick=${() => poner({ pyOrg: o.id })}>${I(o.ico)}<span>${o.nombre}</span></button>`)}</div>
      <select class="control chico" aria-label="Estado" value=${estado.id} onChange=${(e) => poner({ pyEstado: e.target.value })}>${ESTADOS.map((e) => html`<option key=${e.id} value=${e.id}>${e.nombre}</option>`)}</select>
      <select class="control chico" aria-label="Persona" value=${pr.pyPersona} onChange=${(e) => poner({ pyPersona: e.target.value })}><option value="">Todas las personas</option>${gente.map((g) => html`<option key=${g.id} value=${g.id}>${g.id === yo ? 'Yo' : g.corto || g.nombre}</option>`)}</select>
      <select class="control chico" aria-label="Orden" value=${pr.pyOrden} onChange=${(e) => poner({ pyOrden: e.target.value })}>${ORDENES.map((o) => html`<option key=${o.id} value=${o.id}>${o.nombre}</option>`)}</select>
      <label class="ls-hechas"><input type="checkbox" checked=${mios} onChange=${() => setMios(!mios)} />Solo donde participo</label>
      ${pr.pyOrg === 'carpetas' && lista.length > 0 && html`<button class="btn chico" onClick=${() => { const todas = [...new Set(lista.map((x) => x.p.cliente || 'sin'))]; const n = abiertas.size >= todas.length ? new Set() : new Set(todas); setAbiertas(n); guardarPrefs(yo, { pyAbiertas: [...n] }); }}>${abiertas.size >= new Set(lista.map((x) => x.p.cliente || 'sin')).size ? 'Cerrar todas' : 'Abrir todas'}</button>`}
    </div>
    <p class="vn-ayuda">${org.ayuda}</p>
    ${cuerpo}`;
}

// ---------- Proyectos de un cliente (spec 2 dic, punto 2): tarjetas agrupadas por cuenta, activos y concluidos ----------
// Mientras no exista la base de Cuentas, la cuenta es el programa (p. ej. la propuesta global) o el cliente mismo.
export function ProyectosDeCliente({ cid, ctx }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const [concluidos, setConcluidos] = useState(false);
  const [organizar, setOrganizar] = useState(false);
  const c = db.clientes.find((x) => x.id === cid);
  const per = (id) => db.personas.find((x) => x.id === id);
  const vivas = vigentes().filter((a) => a.estatus !== 'hecho' && visiblePara(a, yo));
  const todos = db.proyectos.filter((p) => p.cliente === cid && !esGeneral(p) && !p.archivado);
  const esPrograma = (p) => db.proyectos.some((u) => u.programa === p.id);
  const visibles = todos.filter((p) => !esPrograma(p) && (concluidos || p.fase !== 'terminado'));
  const nConcl = todos.filter((p) => !esPrograma(p) && p.fase === 'terminado').length;
  const cuentas = cuentasDe(cid);
  const nombreDe = (id) => db.proyectos.find((p) => p.id === id)?.nombre || '';
  const estadoTxt = (p) => (p.cancelado ? 'Cancelado' : FASE[p.fase || 'en_curso']);
  const tarjeta = (p) => {
    const s = semaforoProyecto(p, hoy), t = vivas.filter((a) => a.proyecto === p.id), r = per(p.responsable);
    return html`<a key=${p.id} class=${'cp-card pc-card chica' + (p.fase === 'terminado' ? ' concluido' : '')} href=${'#/proyecto/' + p.id}>
      <div class="cp-card-cab"><b>${p.nombre}</b>${p.fase !== 'terminado' && html`<${Sema} s=${s} />`}</div>
      <div class="pc-meta"><span class=${'pc-fase' + (p.cancelado ? ' ambar' : '')}>${estadoTxt(p)}</span>${p.esperaOC ? html`<span class="pc-fase ambar">Espera de OC</span>` : null}${cuentas.length && p.programa ? html`<span class="pc-fase">${nombreDe(p.programa)}</span>` : null}</div>
      <div class="pc-resp">${r ? html`<${Avatar} p=${r} /><span>${r.corto}</span>` : html`<span class="tenue">Sin responsable</span>`}<span class="num tenue">${t.length} ${t.length === 1 ? 'tarea viva' : 'tareas vivas'}</span></div>
    </a>`;
  };
  const orden = (l) => [...l].sort((a, b) => (a.fase === 'terminado') - (b.fase === 'terminado') || a.nombre.localeCompare(b.nombre));
  // Con cuentas: Cliente › Cuenta › Proyecto. Sin cuentas todavía: como antes, por programa.
  let grupos;
  if (cuentas.length) {
    grupos = cuentas.map((k) => ({ k: k.id, cab: html`<p class="pc-sub-cab pc-cuenta">${I('carpeta')}<b>${k.nombre}</b>
        ${k.estado !== 'activa' && html`<span class="pc-fase">${ESTADOS_CUENTA.find((e) => e.id === k.estado)?.nombre}</span>`}
        ${per(k.responsable) && html`<${Avatar} p=${per(k.responsable)} />`}<span class="num tenue">${visibles.filter((p) => p.cuenta === k.id).length}</span></p>`,
      lista: visibles.filter((p) => p.cuenta === k.id) }));
    const sueltos = visibles.filter((p) => !cuentas.some((k) => k.id === p.cuenta));
    if (sueltos.length) grupos.push({ k: 'sin', cab: html`<p class="pc-sub-cab">${I('carpeta')}<b>Sin cuenta</b><span class="num tenue">${sueltos.length}</span></p>`, lista: sueltos });
  } else {
    const porProg = new Map();
    visibles.forEach((p) => { const k = p.programa || ''; porProg.set(k, [...(porProg.get(k) || []), p]); });
    const claves = [...porProg.keys()].sort((a, b) => (a === '') - (b === '') || nombreDe(a).localeCompare(nombreDe(b)));
    grupos = claves.map((k) => ({ k: k || 'directos', lista: porProg.get(k),
      cab: k ? html`<a class="pc-sub-cab" href=${'#/proyecto/' + k}>${I('carpeta')}<b>${nombreDe(k)}</b><span class="num tenue">${porProg.get(k).length}</span></a>`
        : claves.length > 1 ? html`<p class="pc-sub-cab">${I('carpeta')}<b>Otros proyectos</b></p>` : null }));
  }
  const puede = puedeOrganizarCliente(c, yo);
  return html`<div class="pc-cli">
    <div class="pc-cli-barra"><label class="ls-hechas"><input type="checkbox" checked=${concluidos} onChange=${() => setConcluidos(!concluidos)} />Incluir concluidos${nConcl ? ` (${nConcl})` : ''}</label>
      ${puede && html`<button class="btn chico" onClick=${() => setOrganizar(true)}>${I('carpeta')}${cuentas.length ? 'Organizar cuentas' : 'Agrupar en cuentas'}</button>`}</div>
    ${!visibles.length ? html`<p class="pt-vacio">${nConcl ? 'No hay proyectos activos. Marca «Incluir concluidos» para ver el historial.' : 'Este cliente aún no tiene proyectos.'}</p>`
      : grupos.filter((g) => g.lista.length || cuentas.length).map((g) => html`<div key=${g.k} class="pc-sub">${g.cab}
          ${g.lista.length ? html`<div class="cp-grid pc-grid">${orden(g.lista).map(tarjeta)}</div>` : html`<p class="pt-vacio">Sin proyectos activos en esta cuenta.</p>`}</div>`)}
    ${organizar && html`<${OrganizarCuentas} c=${c} ctx=${ctx} cerrar=${() => setOrganizar(false)} />`}
  </div>`;
}

// Organizar cuentas: crear, renombrar y quitar cuentas, y decir en cuál va cada proyecto.
export function OrganizarCuentas({ c, ctx, cerrar }) {
  const { db, yo } = ctx;
  const ps = db.proyectos.filter((p) => p.cliente === c.id && !esGeneral(p) && !p.archivado).sort((a, b) => (a.fase === 'terminado') - (b.fase === 'terminado') || a.nombre.localeCompare(b.nombre));
  const inicial = (c.cuentas || []).length ? { cuentas: c.cuentas.map((k) => ({ ...k })), asignacion: Object.fromEntries(ps.map((p) => [p.id, p.cuenta || ''])) } : cuentasSugeridas(c.id);
  const [cuentas, setCuentas] = useState(inicial.cuentas.length ? inicial.cuentas : [{ id: 'k' + Math.random().toString(36).slice(2, 8), nombre: '', estado: 'activa', responsable: c.responsable || null }]);
  const [asig, setAsig] = useState(() => Object.fromEntries(ps.map((p) => [p.id, inicial.asignacion[p.id] || ''])));
  const gente = personasUnicas(yo).filter((p) => p.permiso !== 'medico');
  const cambiar = (i, campo, v) => setCuentas(cuentas.map((k, j) => (j === i ? { ...k, [campo]: v } : k)));
  const agregar = () => setCuentas([...cuentas, { id: 'k' + Math.random().toString(36).slice(2, 8), nombre: '', estado: 'activa', responsable: null }]);
  const quitar = (i) => { const id = cuentas[i].id; setCuentas(cuentas.filter((_, j) => j !== i)); setAsig(Object.fromEntries(Object.entries(asig).map(([p, k]) => [p, k === id ? '' : k]))); };
  const guardarTodo = () => {
    const r = guardarCuentas(c.id, cuentas, asig, yo);
    if (!r.ok) return ctx.toast(r.motivo);
    ctx.toast('Cuentas guardadas'); cerrar();
  };
  const nombradas = cuentas.filter((k) => k.nombre.trim());
  return html`<div class="velo alto" onClick=${cerrar}></div>
  <div class="hoja oc-hoja" role="dialog" aria-modal="true" aria-label=${'Cuentas de ' + c.nombre}>
    <div class="fp-cab"><div><div class="hoja-t">Cuentas de ${c.nombre}</div>
      <p class="hoja-p">Una cuenta es una unidad, área o marca del cliente. Cada proyecto va en una cuenta. Una cuenta en «Prospecto» aún no la ganamos: sus proyectos salen en Pipeline.</p></div>
      <button class="icon-btn chico" onClick=${cerrar} aria-label="Cerrar">${I('x')}</button></div>
    ${!(c.cuentas || []).length && inicial.cuentas.length > 0 && html`<p class="oc-nota">${I('ayuda')}Te propongo una cuenta por cada programa que ya existe. Cámbiala como quieras antes de guardar.</p>`}
    <div class="oc-cuentas">${cuentas.map((k, i) => html`<div key=${k.id} class="oc-fila">
      <input class="control" placeholder="Nombre de la cuenta (p. ej. Oncología)" value=${k.nombre} onInput=${(e) => cambiar(i, 'nombre', e.target.value)} aria-label="Nombre de la cuenta" />
      <select class="control chico" value=${k.estado} onChange=${(e) => cambiar(i, 'estado', e.target.value)} aria-label="Estado de la cuenta">${ESTADOS_CUENTA.map((e) => html`<option key=${e.id} value=${e.id}>${e.nombre}</option>`)}</select>
      <select class="control chico" value=${k.responsable || ''} onChange=${(e) => cambiar(i, 'responsable', e.target.value || null)} aria-label="Responsable de la cuenta"><option value="">Responsable…</option>${gente.map((p) => html`<option key=${p.id} value=${p.id}>${p.corto}</option>`)}</select>
      <button class="icon-btn chico" onClick=${() => quitar(i)} aria-label="Quitar cuenta" title="Quitar cuenta (sus proyectos quedan sin cuenta)">${I('x')}</button>
    </div>`)}
    <button class="enlace" onClick=${agregar}>${I('mas')}Agregar cuenta</button></div>
    <div class="hoja-t chico">Proyectos <span class="num tenue">${ps.length}</span></div>
    <ul class="oc-proys">${ps.map((p) => html`<li key=${p.id}><span class=${p.fase === 'terminado' ? 'tenue' : ''}>${p.nombre}${p.fase === 'terminado' ? ' · concluido' : ''}</span>
      <select class="control chico" value=${asig[p.id] || ''} onChange=${(e) => setAsig({ ...asig, [p.id]: e.target.value })} aria-label=${'Cuenta de ' + p.nombre}><option value="">Sin cuenta</option>${nombradas.map((k) => html`<option key=${k.id} value=${k.id}>${k.nombre}</option>`)}</select></li>`)}</ul>
    <div class="fp-pie"><button class="btn fantasma" onClick=${cerrar}>Cancelar</button><button class="btn prim" onClick=${guardarTodo}>Guardar cuentas</button></div>
  </div>`;
}
