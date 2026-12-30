// Mi página › Mi trabajo (spec 28 nov · Fase 3). Solo tareas donde estás en «R- Responsable / Ejecutor».
// Orden fijo Cliente › Proyecto; arriba lo vencido y «Por decidir». Lista o Kanban; todo se guarda en Notion.
import { reglas, teEsperan, porAprobar, mismaPersona, veEquipo } from './store.js?v=202612301600';
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar, fechaRelativa } from './ui.js?v=202612301600';
import { hoyISO, sumarDias, PRIORIDADES } from './datos.js?v=202612301600';
import { vigentes, participa, visiblePara, prefsDe, guardarPrefs, semaforoCliente, SEMAFORO, porDecidir, diasTarde, vecesReprogramada,
  reprogramacionPendiente, reprogramar, resolverReprogramacion, aprobacionesDe, esManager, managerDe, ponerEnEspera, descartar, cambiarEstatus } from './store.js?v=202612301600';

const PRI = { alta: { n: 'Alta', o: 0 }, media: { n: 'Media', o: 1 }, baja: { n: 'Baja', o: 2 } };
const COLS = [
  { id: 'pendiente', n: 'Not started', es: 'Por iniciar' },
  { id: 'en_curso', n: 'In progress', es: 'En curso' },
  { id: 'bloqueado', n: 'On Hold', es: 'En espera' },
  { id: 'hecho', n: 'Done', es: 'Terminada · esta semana' },
];
const NOMBRE_ESTATUS = { pendiente: 'Por iniciar', en_curso: 'En curso', esperando: 'En revisión', bloqueado: 'En espera', hecho: 'Terminada' };
const lunesDe = (iso) => { const d = new Date(iso + 'T12:00:00'); return sumarDias(iso, -((d.getDay() + 6) % 7)); };
const finPeriodo = (hoy, p) => p === 'dia' ? hoy : p === 'mes' ? sumarDias(hoy, 30) : sumarDias(lunesDe(hoy), 6);

// «persona»: Dirección abre el trabajo de alguien más. Los filtros son de esa visita (no pisan los suyos) y lo que cambie queda a su nombre.
export function MiTrabajo({ ctx, persona }) {
  const { db, yo } = ctx;
  const de = persona || yo;
  const ajena = !mismaPersona(de, yo);
  const [local, setLocal] = useState({ mtAgrupar: 'fecha' });
  const hoy = hoyISO();
  const pr = { mtClientes: [], mtVista: 'lista', mtOrden: 'fecha', mtPeriodo: 'semana', mtPri: '', mtResp: '', ...(ajena ? local : prefsDe(yo)) };
  // Celular: solo Lista (spec, sección 8).
  if (typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches) pr.mtVista = 'lista';
  const poner = (c) => (ajena ? setLocal((x) => ({ ...x, ...c })) : guardarPrefs(yo, c));
  const [filtro, setFiltro] = useState(() => { if (ajena) return null; const f = prefsDe(yo).mtFiltroInicial || null; if (f) setTimeout(() => guardarPrefs(yo, { mtFiltroInicial: null }), 0); return f; });
  const [q, setQ] = useState('');
  const [hoja, setHoja] = useState(null); // { tipo: 'decidir'|'reprogramar'|'espera'|'descartar', a }
  const [ocVer, setOcVer] = useState(false);

  // Solo lo tuyo (Responsable/Ejecutor). Lo del equipo vive en Clientes.
  const mias = vigentes().filter((a) => participa(a, de) && visiblePara(a, yo));
  const abiertas = mias.filter((a) => a.estatus !== 'hecho');
  const decidir = abiertas.filter((a) => porDecidir(a, hoy));
  const vencidas = abiertas.filter((a) => !a.sinFecha && a.fecha < hoy);
  const deHoy = abiertas.filter((a) => !a.sinFecha && a.fecha === hoy);
  const aprob = aprobacionesDe(yo);
  const manager = !ajena && esManager(yo);

  const clientesMios = [...new Set(abiertas.map((a) => a.cliente))].map((id) => db.clientes.find((c) => c.id === id) || { id, nombre: id === 'interno' ? 'Spark225' : id }).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  const selCli = (pr.mtClientes || []).filter((id) => clientesMios.some((c) => c.id === id));
  const toggleCli = (id) => poner({ mtClientes: selCli.includes(id) ? selCli.filter((x) => x !== id) : [...selCli, id] });

  const fin = finPeriodo(hoy, pr.mtPeriodo);
  const lunes = lunesDe(hoy);
  const base = mias.filter((a) => (!selCli.length || selCli.includes(a.cliente))
    && (!q.trim() || (a.titulo || '').toLowerCase().includes(q.trim().toLowerCase()))
    && (a.estatus === 'hecho' ? (pr.mtVista === 'kanban' && (a.cerrada || '').slice(0, 10) >= lunes) : true)
    && !a.esperaOC
    && (!pr.mtPri || (pr.mtPri === 'sin' ? !a.prioridad : a.prioridad === pr.mtPri))
    && (!pr.mtResp || (pr.mtResp === 'responsable' ? mismaPersona(a.responsable, de) : !mismaPersona(a.responsable, de)))
    && (pr.mtAgrupar === 'fecha' || a.estatus === 'hecho' || a.sinFecha || a.fecha <= fin)
    && (filtro === 'vencidas' ? a.estatus !== 'hecho' && !a.sinFecha && a.fecha < hoy : filtro === 'hoy' ? a.estatus !== 'hecho' && a.fecha === hoy : filtro === 'decidir' ? porDecidir(a, hoy) : true));
  const enOC = abiertas.filter((a) => a.esperaOC);

  const pastilla = (k, n, t, cls) => html`<button class=${'mt-p ' + cls + (filtro === k ? ' on' : '') + (n ? '' : ' cero')} aria-pressed=${filtro === k} onClick=${() => setFiltro(filtro === k ? null : k)}><b class="num">${n}</b> ${t}</button>`;
  const acciones = { decidir: (a) => setHoja({ tipo: 'decidir', a }), espera: (a) => setHoja({ tipo: 'espera', a }) };

  return html`<div class="mi-trabajo">
    <div class="mt-pastillas">
      ${pastilla('vencidas', vencidas.length, vencidas.length === 1 ? 'vencida' : 'vencidas', 'roja')}
      ${pastilla('hoy', deHoy.length, 'para hoy', '')}
      ${pastilla('decidir', decidir.length, 'por decidir', 'ambar')}
      ${manager && pastilla('aprobaciones', aprob.length, aprob.length === 1 ? 'aprobación de tu equipo' : 'aprobaciones de tu equipo', 'azul')}
    </div>

    ${filtro === 'aprobaciones' ? html`<${Aprobaciones} lista=${aprob} ctx=${ctx} />` : html`
    <div class="mt-filtros">
      <div class="mt-chips" role="group" aria-label="Clientes">
        <button class="chip-op" aria-pressed=${!selCli.length} onClick=${() => poner({ mtClientes: [] })}>Todos</button>
        ${clientesMios.map((c) => html`<button key=${c.id} class="cli-op" style=${`--c:${c.color || 'var(--tinta-3)'}`} aria-pressed=${selCli.includes(c.id)} onClick=${() => toggleCli(c.id)}><i></i>${c.nombre}</button>`)}
      </div>
      <div class="mt-ctrl">
        <label class="mt-buscar">${I('buscar')}<input placeholder="Buscar tarea" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>
        <div class="segmentado chico mt-vista">${[['lista', 'Lista'], ['kanban', 'Kanban']].map(([k, t]) => html`<button key=${k} aria-pressed=${pr.mtVista === k} onClick=${() => poner({ mtVista: k })}>${t}</button>`)}</div>
        <select class="control chico" value=${pr.mtOrden} onChange=${(e) => poner({ mtOrden: e.target.value })} aria-label="Orden dentro de cada proyecto"><option value="fecha">Orden: Vencimiento</option><option value="prioridad">Orden: Prioridad</option><option value="responsable">Orden: Responsable</option></select>
        <select class="control chico" value=${pr.mtPri} onChange=${(e) => poner({ mtPri: e.target.value })} aria-label="Prioridad"><option value="">Prioridad: todas</option><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option><option value="sin">Sin prioridad</option></select>
        <select class="control chico" value=${pr.mtResp} onChange=${(e) => poner({ mtResp: e.target.value })} aria-label="Responsable"><option value="">Responsable: todas</option><option value="responsable">${ajena ? 'Es responsable' : 'Soy responsable'}</option><option value="colaboro">${ajena ? 'Colabora' : 'Colaboro'}</option></select>
        <select class="control chico" value=${pr.mtAgrupar || 'cliente'} onChange=${(e) => poner({ mtAgrupar: e.target.value })} aria-label="Agrupar"><option value="cliente">Agrupar: Cliente</option><option value="fecha">Agrupar: Fecha</option></select>
        ${pr.mtAgrupar !== 'fecha' && html`<select class="control chico" value=${pr.mtPeriodo} onChange=${(e) => poner({ mtPeriodo: e.target.value })} aria-label="Periodo"><option value="dia">Periodo: Día</option><option value="semana">Periodo: Semana</option><option value="mes">Periodo: Mes</option></select>`}
      </div>
    </div>

    ${decidir.length > 0 && html`<section class="mt-decidir" aria-label="Por decidir">
      <h3>${I('alerta')}Por decidir <span class="num">${decidir.length}</span><small>más de ${reglas().diasDecidir} días vencidas · elige Reprogramar, On Hold o Descartar</small></h3>
      <ul>${decidir.map((a) => { const c = db.clientes.find((x) => x.id === a.cliente); const p = db.proyectos.find((x) => x.id === a.proyecto); const v = vecesReprogramada(a);
        return html`<li key=${a.id}>
          <button class="mt-t" onClick=${() => ctx.abrir(a.id)}><b>${a.titulo}</b><small>${c?.nombre || 'Spark225'}${p && p.nombre !== 'General' ? ' · ' + p.nombre : ''} · ${diasTarde(a, hoy)} d tarde${v ? ` · reprogramada ${v} ${v === 1 ? 'vez' : 'veces'}` : ''}</small></button>
          <span class="mt-dec-bot">
            <button class="btn chico" onClick=${() => setHoja({ tipo: 'reprogramar', a })}>Reprogramar</button>
            <button class="btn chico" onClick=${() => setHoja({ tipo: 'espera', a })}>On Hold</button>
            <button class="btn chico peligro" onClick=${() => setHoja({ tipo: 'descartar', a })}>Descartar</button>
          </span></li>`; })}</ul>
    </section>`}

    ${(() => { // «Por aprobar» (4 dic, RACI): tareas que otros terminaron y esperan tu aprobación.
      const l = porAprobar(de).filter((a) => visiblePara(a, yo)); if (!l.length) return null;
      const per = (id) => db.personas.find((p) => p.id === id)?.corto || '';
      return html`<section class="mt-esperan mt-aprobar" aria-label="Por aprobar">
        <h3>${I('check')}Por aprobar <span class="num">${l.length}</span></h3>
        <ul>${l.map((a) => html`<li key=${a.id}><button class="mt-t" onClick=${() => ctx.abrir(a.id)}><b>${a.titulo}</b>
          <small>${per(a.aprobacion?.pidio || a.responsable)} la terminó · ábrela para aprobarla o regresarla</small></button></li>`)}</ul>
      </section>`; })()}

    ${(() => { // «Te están esperando» (3 dic): tareas de otros detenidas por las tuyas e insumos que te piden.
      const t = teEsperan(de); const tareas = t.tareas.filter((x) => visiblePara(x.a, yo)), insumos = t.insumos.filter((x) => visiblePara(x.a, yo)); const n = tareas.length + insumos.length;
      if (!n) return null;
      const per = (id) => db.personas.find((p) => p.id === id)?.corto || '';
      return html`<section class="mt-esperan" aria-label="Te están esperando">
        <h3>${I('cadena')}${ajena ? 'Le están esperando' : 'Te están esperando'} <span class="num">${n}</span></h3>
        <ul>${tareas.map(({ a, por }) => html`<li key=${'t' + a.id}><button class="mt-t" onClick=${() => ctx.abrir(a.id)}><b>${a.titulo}</b>
            <small>${per(a.responsable)} espera a que termines ${por.map((x) => `«${x.titulo}»`).join(', ')}</small></button></li>`)}
          ${insumos.map(({ a, n: x }) => html`<li key=${'i' + a.id + x.id}><button class="mt-t" onClick=${() => ctx.abrir(a.id)}><b>${x.texto}</b>
            <small>${per(x.pidio)} lo necesita para «${a.titulo}»</small></button></li>`)}</ul>
      </section>`; })()}

    ${pr.mtVista === 'kanban' ? html`<${Kanban} lista=${base} ctx=${ctx} hoy=${hoy} acciones=${acciones} orden=${pr.mtOrden} />` : html`<${ListaMT} lista=${base.filter((a) => a.estatus !== 'hecho')} ctx=${ctx} hoy=${hoy} orden=${pr.mtOrden} acciones=${acciones} agrupar=${pr.mtAgrupar} />`}

    ${enOC.length > 0 && html`<div class="mt-oc"><span>${enOC.length} ${enOC.length === 1 ? 'tarea' : 'tareas'} en espera de OC · ${[...new Set(enOC.map((a) => db.proyectos.find((p) => p.id === a.proyecto)?.nombre).filter(Boolean))].join(', ')} · sin fecha</span><button class="enlace" onClick=${() => setOcVer(!ocVer)}>${ocVer ? 'Ocultar' : 'Ver'}</button></div>
      ${ocVer && html`<ul class="mt-oc-l">${enOC.map((a) => html`<li key=${a.id}><button class="enlace" onClick=${() => ctx.abrir(a.id)}>${a.titulo}</button></li>`)}</ul>`}`}`}

    ${hoja && html`<${HojaMT} hoja=${hoja} ctx=${ctx} cerrar=${() => setHoja(null)} cambiar=${(tipo) => setHoja({ ...hoja, tipo })} />`}
  </div>`;
}

function ListaMT({ lista, ctx, hoy, orden, acciones, agrupar }) {
  const { db } = ctx;
  const venc = (a) => !a.sinFecha && a.fecha < hoy;
  const nomR = (a) => ctx.db.personas.find((x) => x.id === a.responsable)?.corto || '';
  const ord = (x, y) => (venc(y) - venc(x)) || (orden === 'prioridad' ? (PRI[x.prioridad]?.o ?? 9) - (PRI[y.prioridad]?.o ?? 9) : orden === 'responsable' ? nomR(x).localeCompare(nomR(y)) : 0) || (x.fecha || '9999').localeCompare(y.fecha || '9999');
  // Agrupar por fecha (WhatsApp de Carlos, 4 dic): como su vista de Notion — vencidas, hoy, próximos 7 y 30 días.
  if (agrupar === 'fecha') {
    const en7 = sumarDias(hoy, 7), en30 = sumarDias(hoy, 30);
    const cubetas = [
      ['vencidas', 'Vencidas', 'var(--rojo, #c0392b)', (a) => venc(a)],
      ['hoy', 'Hoy', 'var(--naranja, #e47739)', (a) => !a.sinFecha && a.fecha === hoy],
      ['7', 'Próximos 7 días', 'var(--ambar, #f5c245)', (a) => !a.sinFecha && a.fecha > hoy && a.fecha <= en7],
      ['30', 'Próximos 30 días', 'var(--tinta-3)', (a) => !a.sinFecha && a.fecha > en7 && a.fecha <= en30],
      ['luego', 'Más adelante', 'var(--tinta-3)', (a) => !a.sinFecha && a.fecha > en30],
      ['sin', 'Sin fecha', 'var(--tinta-3)', (a) => a.sinFecha || !a.fecha],
    ].map(([id, nombre, color, f]) => ({ id, nombre, color, l: lista.filter(f).sort(ord) })).filter((g) => g.l.length);
    if (!cubetas.length) return html`<p class="pt-vacio mt-vacio">Nada con estos filtros.</p>`;
    return html`<div class="mt-lista">${cubetas.map((g) => html`<section key=${g.id} class="mt-cli">
      <h3 style=${`--c:${g.color}`}><i></i>${g.nombre}<small>${g.l.length} ${g.l.length === 1 ? 'tarea' : 'tareas'}</small></h3>
      <table class="mt-tabla"><tbody>${g.l.map((a) => html`<${FilaMT} key=${a.id} a=${a} p=${db.proyectos.find((x) => x.id === a.proyecto)} ctx=${ctx} hoy=${hoy} acciones=${acciones} />`)}</tbody></table>
    </section>`)}</div>`;
  }
  const porCli = new Map();
  lista.forEach((a) => { const k = a.cliente || 'interno'; if (!porCli.has(k)) porCli.set(k, []); porCli.get(k).push(a); });
  const fin7 = sumarDias(hoy, 7);
  const grupos = [...porCli.entries()].map(([cid, l]) => ({ c: db.clientes.find((x) => x.id === cid) || { id: cid, nombre: cid === 'interno' ? 'Spark225' : cid }, l, v: l.filter(venc).length }))
    .sort((a, b) => b.v - a.v || (a.c.nombre || '').localeCompare(b.c.nombre || ''));
  if (!grupos.length) return html`<p class="pt-vacio mt-vacio">Nada con estos filtros.</p>`;
  return html`<div class="mt-lista">${grupos.map((g) => {
    const s = g.c.id === 'personal' ? null : semaforoCliente(g.c.id, hoy).estado;
    const nHoy = g.l.filter((a) => a.fecha === hoy).length, nSem = g.l.filter((a) => !a.sinFecha && a.fecha > hoy && a.fecha <= fin7).length;
    const porProy = new Map(); g.l.forEach((a) => { const k = a.proyecto || '-'; if (!porProy.has(k)) porProy.set(k, []); porProy.get(k).push(a); });
    return html`<section key=${g.c.id} class="mt-cli">
      <h3 style=${`--c:${g.c.color || 'var(--tinta-3)'}`}><i></i>${g.c.id === 'personal' ? html`${I('candado')} ` : null}${g.c.nombre}${s && html`<span class=${'mt-sema s-' + s} title=${SEMAFORO[s].nombre}>${SEMAFORO[s].simbolo}</span>`}
        <small>${g.v} ${g.v === 1 ? 'vencida' : 'vencidas'} · ${nHoy} hoy · ${nSem} esta semana</small></h3>
      ${[...porProy.entries()].map(([pid, l]) => { const p = db.proyectos.find((x) => x.id === pid); return html`<div key=${pid} class="mt-proy">
        <p class="mt-proy-n">${p && p.nombre !== 'General' ? p.nombre : 'Sin proyecto'}</p>
        <table class="mt-tabla"><tbody>${[...l].sort(ord).map((a) => html`<${FilaMT} key=${a.id} a=${a} p=${p} ctx=${ctx} hoy=${hoy} acciones=${acciones} />`)}</tbody></table>
      </div>`; })}
    </section>`;
  })}</div>`;
}

export function FilaMT({ a, p, ctx, hoy, acciones }) {
  const tarde = diasTarde(a, hoy);
  const decide = porDecidir(a, hoy);
  const pend = reprogramacionPendiente(a);
  const origen = a.minuta || a.deMinuta ? ['nota', 'De una minuta'] : a.origen === 'NPS' ? ['alerta', 'De una encuesta NPS'] : a.origen === 'Agente' ? ['brujula', 'Creada por un agente'] : null;
  const cerrar = () => { const r = cambiarEstatus(a.id, 'hecho', ctx.yo); if (!r.ok) ctx.toast(r.motivo); else ctx.toast('Terminada', { texto: 'Deshacer', f: () => cambiarEstatus(a.id, a.estatus, ctx.yo) }); };
  return html`<tr class=${tarde ? 'tarde' : ''}>
    <td class="mt-c-check"><button class="pt-check" aria-label=${`Terminar «${a.titulo}»`} onClick=${cerrar}></button></td>
    <td class="mt-c-t"><button class="mt-t" onClick=${() => ctx.abrir(a.id)}>${a.cliente === 'personal' ? html`${I('candado')} ` : null}${a.titulo}${origen && html`<span class="mt-origen" title=${origen[1]}>${I(origen[0])}</span>`}</button>
      ${a.estatus === 'bloqueado' && a.motivo ? html`<small class="mt-motivo">En espera: ${a.motivo}</small>` : null}
      ${pend ? html`<small class="mt-motivo">Pidió mover al ${fechaRelativa(pend.nueva)} · espera aprobación</small>` : null}</td>
    <td class="mt-c-p">${p && p.nombre !== 'General' ? p.nombre : ''}</td>
    <td class=${'mt-c-f num' + (tarde ? ' rojo' : '')}>${a.sinFecha ? 'sin fecha' : tarde ? `${tarde} d tarde` : fechaRelativa(a.fecha)}</td>
    <td class="mt-c-pri">${PRI[a.prioridad] ? html`<span class=${'mt-pri p-' + a.prioridad}>${PRI[a.prioridad].n}</span>` : ''}</td>
    <td class="mt-c-e">${decide ? html`<button class="mt-tag-decidir" onClick=${() => acciones.decidir(a)}>Decidir</button>` : NOMBRE_ESTATUS[a.estatus]}</td>
  </tr>`;
}

// Kanban: columnas = estados de Master Tasks. Arrastrar cambia el estado en Notion; soltar en On Hold pide el motivo.
export function Kanban({ lista, ctx, hoy, acciones, orden = 'fecha' }) {
  const { db } = ctx;
  const [sobre, setSobre] = useState(null);
  const col = (a) => (a.estatus === 'esperando' ? 'en_curso' : a.estatus);
  const soltar = (e, destino) => {
    e.preventDefault(); setSobre(null);
    const a = lista.find((x) => x.id === e.dataTransfer.getData('text/plain'));
    if (!a || col(a) === destino) return;
    if (destino === 'bloqueado') return acciones.espera(a);
    const r = cambiarEstatus(a.id, destino, ctx.yo); if (!r.ok) ctx.toast(r.motivo);
  };
  return html`<div class="mt-kanban">${COLS.map((c) => {
    const nomR = (a) => db.personas.find((x) => x.id === a.responsable)?.corto || '';
    const l = lista.filter((a) => col(a) === c.id).sort((x, y) => (orden === 'prioridad' ? (PRI[x.prioridad]?.o ?? 9) - (PRI[y.prioridad]?.o ?? 9) : orden === 'responsable' ? nomR(x).localeCompare(nomR(y)) : 0) || (x.fecha || '9999').localeCompare(y.fecha || '9999'));
    return html`<section key=${c.id} class=${'mt-col' + (sobre === c.id ? ' sobre' : '')} onDragOver=${(e) => { e.preventDefault(); setSobre(c.id); }} onDragLeave=${() => setSobre(null)} onDrop=${(e) => soltar(e, c.id)}>
      <h3>${c.es}<span class="num">${l.length}</span></h3>
      ${l.map((a) => { const cl = db.clientes.find((x) => x.id === a.cliente); const p = db.proyectos.find((x) => x.id === a.proyecto); const tarde = diasTarde(a, hoy); const per = db.personas.find((x) => x.id === a.responsable);
        return html`<article key=${a.id} class="mt-card" draggable="true" onDragStart=${(e) => e.dataTransfer.setData('text/plain', a.id)} onClick=${() => ctx.abrir(a.id)}>
          <b>${a.titulo}</b>
          <small>${cl?.nombre || 'Spark225'}${p && p.nombre !== 'General' ? ' · ' + p.nombre : ''}</small>
          ${a.estatus === 'bloqueado' && a.motivo ? html`<small class="mt-motivo">${a.motivo}</small>` : null}
          <div class="mt-card-pie"><span class=${'num' + (tarde ? ' rojo' : '')}>${a.sinFecha ? 'sin fecha' : fechaRelativa(a.fecha)}</span>
            ${PRI[a.prioridad] ? html`<span class=${'mt-pri p-' + a.prioridad}>${PRI[a.prioridad].n}</span>` : null}
            ${porDecidir(a, hoy) ? html`<button class="mt-tag-decidir" onClick=${(e) => { e.stopPropagation(); acciones.decidir(a); }}>Decidir</button>` : null}
            ${per && html`<${Avatar} p=${per} />`}</div>
        </article>`; })}
    </section>`;
  })}</div>`;
}

// Ventanas: Decidir (elige) · Reprogramar · On Hold · Descartar. El motivo es obligatorio en las tres.
export function HojaMT({ hoja, ctx, cerrar, cambiar }) {
  const { a, tipo } = hoja;
  const [fecha, setFecha] = useState(sumarDias(hoyISO(), 7));
  const [motivo, setMotivo] = useState('');
  const veces = vecesReprogramada(a);
  const conAprobacion = veces >= 1 && !!managerDe(a.responsable) && !veEquipo(ctx.yo);
  const listo = (r, txt) => { if (!r.ok) return ctx.toast(r.motivo || 'No se pudo'); ctx.toast(txt); cerrar(); };
  const titulo = { decidir: 'Decidir', reprogramar: 'Reprogramar', espera: 'Poner en espera (On Hold)', descartar: 'Descartar' }[tipo];
  return html`<div class="velo" onClick=${cerrar}></div>
  <div class="hoja mt-hoja" role="dialog" aria-label=${titulo}>
    <h2>${titulo}</h2><p class="mt-hoja-t">${a.titulo}</p>
    ${tipo === 'decidir' ? html`<p class="ob-ayuda">Lleva más de ${reglas().diasDecidir} días vencida. Elige qué pasa con ella; la decisión queda registrada.</p>
      <div class="mt-hoja-ops"><button class="btn" onClick=${() => cambiar('reprogramar')}>Reprogramar</button><button class="btn" onClick=${() => cambiar('espera')}>On Hold</button><button class="btn peligro" onClick=${() => cambiar('descartar')}>Descartar</button></div>`
    : html`
      ${tipo === 'reprogramar' && html`<label class="ob-campo"><span>Nueva fecha</span><input class="control" type="date" value=${fecha} onInput=${(e) => setFecha(e.target.value)} /></label>
        ${veces > 0 && html`<p class="mt-hoja-aviso">${`Ya se reprogramó ${veces} ${veces === 1 ? 'vez' : 'veces'}.`} ${conAprobacion ? 'La fecha no cambia hasta que la apruebe tu manager; mientras, sigue contando como vencida.' : ''}</p>`}`}
      <label class="ob-campo"><span>${tipo === 'espera' ? '¿Por qué queda en espera?' : 'Motivo'} (obligatorio)</span><textarea class="control" rows="3" value=${motivo} onInput=${(e) => setMotivo(e.target.value)} placeholder=${tipo === 'espera' ? 'Ej. esperando CRC, esperando datos del cliente' : ''}></textarea></label>
      <div class="ob-botones"><button class="btn fantasma" onClick=${cerrar}>Cancelar</button>
        ${tipo === 'reprogramar' && html`<button class="btn prim" disabled=${!motivo.trim() || !fecha} onClick=${() => { const r = reprogramar(a.id, fecha, motivo, ctx.yo); listo(r, r.pendiente ? 'Enviado a aprobación' : 'Reprogramada'); }}>${conAprobacion ? 'Enviar a aprobación' : 'Reprogramar'}</button>`}
        ${tipo === 'espera' && html`<button class="btn prim" disabled=${!motivo.trim()} onClick=${() => listo(ponerEnEspera(a.id, motivo, ctx.yo), 'En espera')}>Poner en espera</button>`}
        ${tipo === 'descartar' && html`<button class="btn prim peligro" disabled=${!motivo.trim()} onClick=${() => listo(descartar(a.id, motivo, ctx.yo), 'Descartada')}>Descartar</button>`}
      </div>`}
  </div>`;
}

function Aprobaciones({ lista, ctx }) {
  const { db } = ctx;
  if (!lista.length) return html`<p class="pt-vacio mt-vacio">No hay reprogramaciones esperando tu aprobación.</p>`;
  const resolver = (a, ok) => {
    const comentario = ok ? '' : prompt('Comentario para el responsable (obligatorio al rechazar)') || '';
    if (!ok && !comentario.trim()) return;
    const r = resolverReprogramacion(a.id, ok, comentario.trim(), ctx.yo);
    ctx.toast(r.ok ? (ok ? 'Aprobada' : 'Rechazada') : r.motivo || 'No se pudo');
  };
  return html`<section class="pt-panel"><h2 class="pt-h">Aprobaciones de tu equipo <span class="num">${lista.length}</span></h2>
    <ul class="mt-aprob">${lista.map((a) => { const r = reprogramacionPendiente(a); const per = db.personas.find((p) => p.id === a.responsable);
      return html`<li key=${a.id}>
        <div><button class="mt-t" onClick=${() => ctx.abrir(a.id)}><b>${a.titulo}</b></button>
          <small>${per?.corto || ''} · ${r.antes ? fechaRelativa(r.antes) : 'sin fecha'} → ${fechaRelativa(r.nueva)} · «${r.motivo}» · reprogramada ${vecesReprogramada(a)} ${vecesReprogramada(a) === 1 ? 'vez' : 'veces'} antes</small></div>
        <span class="mt-dec-bot"><button class="btn chico prim" onClick=${() => resolver(a, true)}>Aprobar</button><button class="btn chico" onClick=${() => resolver(a, false)}>Rechazar</button></span>
      </li>`; })}</ul></section>`;
}
