// Fase 7 del rediseño (spec «Mi página» y «Tableros de área», 28–29 nov 2026).
// Mi desempeño: capa pública (la ve todo el equipo) y capa privada (solo la persona y Dirección).
// Panel «Mis reportes directos» para quien tiene gente a cargo en la base Team.
// Tablero de área: equipo, KPIs del área y por persona, desempeño por cuenta, orgánico, tareas, acciones por cerrar y recursos.
// Un bloque sin datos dice «no aplica» o «sin datos»; nunca un 0 % engañoso.
import { reglas } from './store.js?v=202612301600';
import { Composicion } from './bloques.js?v=202612301600';
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar, fechaRelativa } from './ui.js?v=202612301600';
import { hoyISO, sumarDias } from './datos.js?v=202612301600';
import { vigentes, visiblePara, participa, esAdmin, mismaPersona, evaluarEntrega, guardarPrefs, equipoDe, scorecardDe, areasDePersona, configEquipo,
  reportesDirectos, miembrosArea, minutaPendientePara, semaforoCliente, SEMAFORO, cumplimiento, diasTarde, privadoDe, capturasActuales } from './store.js?v=202612301600';
import { prioridadesDe, ESTADO_FM } from './reportes-datos.js?v=202612301600';
import { agrupar, ListaAgrupada, AREAS_PORTAL } from './portal-nav.js?v=202612301600';

const fmtFecha = (iso) => (iso ? new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00')) : null);
const lunesDe = (iso) => { const d = new Date(iso + 'T12:00:00'); return sumarDias(iso, -((d.getDay() + 6) % 7)); };
const nombreArea = (id) => AREAS_PORTAL.find((a) => a.id === id)?.nombre || id;
const COLOR_FM = { S: 'fm-s', G: 'fm-v', Y: 'fm-a', R: 'fm-r', N: 'fm-n' };

// Entregas a tiempo por semana (últimas n), con la misma regla del Portal (fecha comprometida vs entrega real).
export function entregasPorSemana(filtro, hoy = hoyISO(), n = 8) {
  const lunes = lunesDe(hoy);
  const semanas = Array.from({ length: n }, (_, i) => sumarDias(lunes, -7 * (n - 1 - i)));
  const ev = vigentes().filter(filtro).map((a) => ({ a, e: evaluarEntrega(a, hoy) })).filter((x) => x.e);
  return semanas.map((ini) => {
    const fin = sumarDias(ini, 6);
    const l = ev.filter((x) => x.e.limite >= ini && x.e.limite <= fin);
    const peso = l.reduce((s, x) => s + x.e.peso, 0);
    const ok = l.filter((x) => x.e.aTiempo).reduce((s, x) => s + x.e.peso, 0);
    return { ini, n: l.length, pct: peso ? Math.round((ok / peso) * 100) : null };
  });
}
const colorPct = (p) => { const r = reglas(); return p === null ? 'nada' : p >= 100 ? 'super' : p >= r.metaATiempo ? 'verde' : p >= r.umbralAtencion ? 'ambar' : 'rojo'; };

function Barras({ datos }) {
  return html`<div class="md-barras" role="img" aria-label="Entregas a tiempo por semana">
    <i class="md-meta" style=${`bottom:${reglas().metaATiempo}%`}><span>meta ${reglas().metaATiempo} %</span></i>
    ${datos.map((d) => html`<div key=${d.ini} class="md-barra"><b class=${'c-' + colorPct(d.pct)} style=${`height:${d.pct ?? 0}%`}></b>
      <span class="num">${d.pct === null ? '—' : d.pct + '%'}</span><small>${new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' }).format(new Date(d.ini + 'T12:00:00')).replace('.', '')}</small></div>`)}
  </div>`;
}

function Prioridades({ p }) {
  const fm = prioridadesDe(p?.nombre || p?.corto);
  if (!fm.kpis.length) return html`<p class="pt-vacio">No aplica: no tiene prioridades en el Focus Map de este trimestre.</p>`;
  return html`<table class="md-fm"><thead><tr><th>Prioridad</th>${fm.semanas.map((w) => html`<th key=${w}>S${w}</th>`)}</tr></thead>
    <tbody>${fm.kpis.map((k) => html`<tr key=${k.id}><td>${k.nombre}</td>${k.semanas.map((s) => html`<td key=${s.w}><span class=${'md-fm-p ' + COLOR_FM[s.estado]} title=${ESTADO_FM[s.estado]}>${s.valor}</span></td>`)}</tr>`)}</tbody></table>
    <p class="pt-nota">Se capturan en el <a href="#/tablero/enfoque">Focus Map</a>; aquí solo se leen.</p>`;
}

const NIVEL = { '1 Por debajo': 'rojo', '2 Cumple': 'verde', '3 Supera': 'super', 'No evaluable': 'nada' };
function Scorecard({ uId }) {
  const sc = scorecardDe(uId);
  const cap = capturasActuales(uId);
  if (!sc) return html`<p class="pt-vacio">No hay scorecard para este puesto; su bloque son sus prioridades del Focus Map.</p>`;
  return html`<div class="md-critico"><small>${sc.id === 'cc' ? 'Número crítico' : 'Prioridad #1 del puesto'}</small><b>${sc.critico}</b><span>${sc.nombre}</span></div>
    <ul class="md-kpis">${sc.kpis.map((k) => html`<li key=${k.id}><span>${k.nombre}${k.noEvaluable ? html`<small> · no evaluable si el proyecto no habilita pruebas</small>` : null}</span>
      ${!sc.sinScoreGlobal && html`<em class="num">${k.peso} %</em>`}${(() => { const c = cap.get(k.nombre); return c ? html`<span class=${'md-est n-' + (NIVEL[c.nivel] || 'nada')} title=${c.validado ? 'Validado por el manager' : 'Falta validar'}>${c.nivel || ''}${c.valor !== null && c.valor !== undefined ? ` · ${c.valor} %` : ''}${c.validado ? '' : ' · sin validar'}</span>` : html`<span class="md-est">sin captura</span>`; })()}</li>`)}</ul>
    <p class="pt-nota">${sc.sinScoreGlobal ? 'Sin score global. ' : 'Nivel: 1 Por debajo · 2 Cumple · 3 Supera. '}Se captura cada mes después del cierre del día 5 en «Capturas de KPIs» (Notion) y lo valida el manager.</p>`;
}

export function MiDesempeno({ ctx, persona }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const p = db.personas.find((x) => x.id === persona);
  const t = equipoDe(persona);
  const propio = mismaPersona(persona, yo);
  const privada = propio || esAdmin(yo);
  const jefe = t?.manager && db.personas.find((x) => x.id === t.manager);
  const areas = areasDePersona(persona);
  const cuentas = db.clientes.filter((c) => !c.privado && mismaPersona(c.responsable, persona)).map((c) => ({ c, s: semaforoCliente(c.id, hoy).estado }))
    .sort((a, b) => ['riesgo', 'espera', 'atencion', 'control'].indexOf(a.s) - ['riesgo', 'espera', 'atencion', 'control'].indexOf(b.s));
  const mias = vigentes().filter((a) => participa(a, persona) && visiblePara(a, yo));
  const abiertas = mias.filter((a) => a.estatus !== 'hecho');
  const venc = abiertas.filter((a) => !a.sinFecha && a.fecha < hoy).length, deHoy = abiertas.filter((a) => a.fecha === hoy).length;
  const cerradas = mias.filter((a) => a.estatus === 'hecho' && (a.entregaReal || (a.cerrada || '').slice(0, 10)) >= lunesDe(hoy)).length;
  const minutas = db.minutas.filter((m) => minutaPendientePara(m, persona)).length;
  const ir = (filtro) => { if (filtro) guardarPrefs(yo, { mtFiltroInicial: filtro }); location.hash = '#/mi'; };
  const diasDentro = t?.ingreso ? Math.round((new Date(hoy + 'T12:00:00') - new Date(t.ingreso + 'T12:00:00')) / 864e5) : null;
  const directos = reportesDirectos(persona);

  return html`<div class="md">
    <section class="md-capa publica">
      <p class="md-franja">${I('equipo')}Visible para todo el equipo</p>
      <div class="md-perfil"><${Avatar} p=${p} grande />
        <div><h2>${p?.nombre}</h2>
          <p>${(t?.posicion || []).join(' · ') || p?.puesto || ''}${areas.length ? ' · área ' + areas.map(nombreArea).join(', ') : ''}</p>
          <p class="tenue">${jefe ? `Reporta a ${jefe.corto}` : 'Sin manager en Team'}${t?.ingreso ? ` · desde el ${fmtFecha(t.ingreso)}` : ''}${t?.ciudad ? ` · ${t.ciudad}` : ''}</p></div></div>
      ${cuentas.length > 0 && html`<div class="md-cuentas"><small>Cuentas a cargo</small>${cuentas.map(({ c, s }) => html`<a key=${c.id} href=${'#/cliente/' + c.id}><span class=${'s-' + s}>${SEMAFORO[s].simbolo}</span>${c.nombre}</a>`)}</div>`}
      <div class="md-sobre"><small>Sobre mí</small>${t?.sobreMi && !/^\(?\s*cu[eé]ntanos/i.test(t.sobreMi) ? html`<p>${t.sobreMi}</p>` : html`<p class="md-completar">por completar${t?.notion ? html` · <a href=${t.notion} target="_blank" rel="noopener">«Who Am I?» en Notion</a>` : ''}</p>`}</div>
    </section>

    ${privada ? html`<section class="md-capa privada">
      <p class="md-franja">${I('candado')}Privado · solo ${propio ? 'tú' : p?.corto} y Dirección</p>
      <div class="ind-fila">
        <button class=${'ind md-ir' + (venc ? ' i-riesgo' : '')} onClick=${() => propio && ir('vencidas')}><span class="ind-t">Vencidas</span><b class="ind-v num">${venc}</b></button>
        <button class="ind md-ir" onClick=${() => propio && ir('hoy')}><span class="ind-t">Para hoy</span><b class="ind-v num">${deHoy}</b></button>
        <button class="ind md-ir" onClick=${() => propio && ir(null)}><span class="ind-t">Cerradas esta semana</span><b class="ind-v num">${cerradas}</b></button>
        <a class="ind md-ir" href="#/"><span class="ind-t">Minutas por revisar</span><b class="ind-v num">${minutas}</b></a>
      </div>
      <div class="md-dos">
        <section class="pt-panel"><h2 class="pt-h">Mis objetivos 2027</h2>${(() => { const obs = privadoDe(persona, 'objetivo');
          const aprob = obs.filter((o) => o.aprobado).map((o) => o.fechaAprobacion).filter(Boolean).sort().pop();
          return obs.length ? html`${aprob && html`<p class="md-aprob">aprobados ${fmtFecha(aprob)}</p>`}<ul class="md-obj">${obs.map((o) => html`<li key=${o.id}>
            <div><b>${o.titulo}</b>${o.iniciativa && html`<small>↳ ${o.iniciativa}</small>`}</div>
            <i style=${`--p:${Math.round((o.avance || 0) * 100)}%`}></i>
            <span class=${'md-estado e-' + (o.estado || '').toLowerCase().replace(/\s/g, '')}>${o.estado || 'sin estado'}</span></li>`)}</ul>`
            : html`<p class="pt-vacio">Aún no hay objetivos con su nombre en la base de objetivos de Notion.</p>`; })()}</section>
        <section class="pt-panel"><h2 class="pt-h">KPIs de mi scorecard</h2><${Scorecard} uId=${persona} /></section>
      </div>
      <section class="pt-panel"><h2 class="pt-h">Mis prioridades del trimestre</h2><${Prioridades} p=${p} /></section>
      <section class="pt-panel"><h2 class="pt-h">Mis entregas a tiempo · últimas 8 semanas</h2><${Barras} datos=${entregasPorSemana((a) => mismaPersona(a.responsable, persona), hoy)} /></section>
      <div class="md-dos">
        <section class="pt-panel"><h2 class="pt-h">Mi desempeño (el cómo)</h2>
          ${(configEquipo()?.competencias || []).length > 0 && html`<p class="md-comp">${configEquipo().competencias.join(' · ')}</p>`}
          ${(() => { const evs = privadoDe(persona, 'evaluacion'); const prox = evs.filter((e) => e.estado !== 'Hecha').sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999')); const hechas = evs.filter((e) => e.estado === 'Hecha');
            return evs.length ? html`<ul class="cp-lista">${prox.map((e) => html`<li key=${e.id}><span><b>${e.titulo}</b> · ${e.clase || ''}</span><span class="tenue">${e.fecha ? fmtFecha(e.fecha) : 'sin fecha'} · ${e.estado}</span>${e.original && html`<a href=${e.original} target="_blank" rel="noopener">${I('externo')}</a>`}</li>`)}</ul>
              <p class="pt-nota">Historial: ${hechas.length} ${hechas.length === 1 ? 'evaluación hecha' : 'evaluaciones hechas'} · en Master Evaluaciones (Notion).</p>`
              : html`<p class="pt-vacio">Sin evaluaciones registradas en Master Evaluaciones.</p>`; })()}</section>
        <section class="pt-panel"><h2 class="pt-h">Mi desarrollo</h2>
          ${diasDentro !== null && diasDentro <= 90 && html`<div class="md-onb"><span>Primeros 90 días · día ${diasDentro}</span><i style=${`--p:${Math.round((diasDentro / 90) * 100)}%`}></i></div>`}
          ${(() => { const ds = privadoDe(persona, 'desarrollo').filter((d) => d.clase !== 'Onboarding' || (diasDentro !== null && diasDentro <= 90));
            return ds.length ? html`<ul class="md-obj">${ds.map((d) => html`<li key=${d.id}><div><b>${d.titulo}</b><small>${d.clase || ''}</small></div><i style=${`--p:${Math.round((d.avance || 0) * 100)}%`}></i><span class="tenue num">${d.avance !== null && d.avance !== undefined ? Math.round(d.avance * 100) + ' %' : '—'}</span>${d.enlace && html`<a href=${d.enlace} target="_blank" rel="noopener">${I('externo')}</a>`}</li>`)}</ul>`
              : html`<p class="pt-vacio">No aplica: sin onboardings, cursos ni mentorías activos.</p>`; })()}</section>
      </div>
      <p class="pt-nota"><a href="#/area/hr">Mis reportes de gastos → HR & Team ${I('adelante')}</a></p>
    </section>` : null}

    ${privada && directos.length > 0 && html`<${ReportesDirectos} ctx=${ctx} ids=${directos} hoy=${hoy} />`}
  </div>`;
}

// Panel «Mis reportes directos»: aparece solo para quien figura como Manager en la base Team.
function ReportesDirectos({ ctx, ids, hoy }) {
  const { db, yo } = ctx;
  const tareas = vigentes().filter((a) => a.estatus !== 'hecho' && !a.personal && a.cliente !== 'personal' && visiblePara(a, yo)
    && ids.some((id) => mismaPersona(a.responsable, id)) && !a.sinFecha && a.fecha <= hoy);
  return html`<section class="md-capa privada">
    <p class="md-franja">${I('equipo')}Mis reportes directos</p>
    <div class="md-directos">${ids.map((id) => {
      const p = db.personas.find((x) => x.id === id); const t = equipoDe(id); const sc = scorecardDe(id);
      const fm = prioridadesDe(p?.nombre || p?.corto);
      const rojas = fm.kpis.filter((k) => { const u = k.semanas.slice(-2); return u.length === 2 && u.every((s) => s.estado === 'R'); });
      const dias = t?.ingreso ? Math.round((new Date(hoy + 'T12:00:00') - new Date(t.ingreso + 'T12:00:00')) / 864e5) : null;
      const venc = tareas.filter((a) => mismaPersona(a.responsable, id) && a.fecha < hoy).length;
      return html`<a key=${id} class="md-dir" href=${'#/persona/' + id}>
        <div class="md-dir-cab"><${Avatar} p=${p} /><b>${p?.corto}</b>${venc ? html`<em class="rojo num">${venc} vencidas</em>` : null}</div>
        <p><small>Prioridad #1</small>${sc?.critico || fm.kpis[0]?.nombre || 'Sin prioridades en el Focus Map'}</p>
        <p><small>Scorecard</small>${(() => { if (!sc) return 'no aplica'; const cap = capturasActuales(id); const n = (f) => sc.kpis.filter((k) => f(cap.get(k.nombre)?.nivel)).length;
          const sin = sc.kpis.filter((k) => !cap.get(k.nombre)).length; return `${n((x) => x === '2 Cumple' || x === '3 Supera')} cumple · ${n((x) => x === '1 Por debajo')} debajo · ${n((x) => x === 'No evaluable')} no evaluable${sin ? ` · ${sin} sin captura` : ''}`; })()}</p>
        <p><small>Objetivos 2027</small>${(() => { const obs = privadoDe(id, 'objetivo'); return obs.length ? `${obs.length} · ${obs.filter((o) => o.estado === 'En riesgo' || o.estado === 'Atrasado').length} en riesgo o atrasados` : 'sin registrar'; })()}</p>
        <p><small>Próxima evaluación</small>${(() => { const e = privadoDe(id, 'evaluacion').filter((x) => x.estado !== 'Hecha').sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'))[0]; return e ? `${e.titulo}${e.fecha ? ' · ' + fmtFecha(e.fecha) : ''}` : 'ninguna pendiente'; })()}</p>
        ${(() => { const sinValidar = [...capturasActuales(id).values()].filter((c) => !c.validado).length; return sinValidar ? html`<p class="md-alerta ambar">Validar ${sinValidar} ${sinValidar === 1 ? 'KPI' : 'KPIs'}</p>` : null; })()}
        ${dias !== null && dias <= 90 && html`<p><small>Onboarding</small>día ${dias} de 90</p>`}
        ${rojas.length > 0 && html`<p class="md-alerta">${I('alerta')}${rojas.length} ${rojas.length === 1 ? 'KPI' : 'KPIs'} en rojo 2 semanas seguidas: pide plan de corrección (causa, dueño, acción, fecha).</p>`}
      </a>`;
    })}</div>
    <section class="pt-panel"><h2 class="pt-h">Tareas de mi equipo · vencidas y para hoy <span class="num">${tareas.length}</span></h2>
      ${tareas.length ? html`<${ListaAgrupada} grupos=${agrupar(tareas, ctx, hoy)} ctx=${ctx} hoy=${hoy} conResponsable />` : html`<p class="pt-vacio">Nadie de tu equipo tiene vencidas ni pendientes de hoy.</p>`}
      <p class="pt-nota">${ids.map((id) => { const p = db.personas.find((x) => x.id === id); return `${p?.corto}: ${tareas.filter((a) => mismaPersona(a.responsable, id) && a.fecha < hoy).length} vencidas`; }).join(' · ')} · <a href="#/clientes">Ver en Clientes</a></p>
    </section>
  </section>`;
}

// ---------- Tablero de área (completo) ----------
export function TableroAreaCompleto({ id, ctx }) {
  const { db, yo } = ctx;
  const hoy = hoyISO();
  const a = AREAS_PORTAL.find((x) => x.id === id) || AREAS_PORTAL[0];
  const [periodo, setPeriodo] = useState('4s');
  const [cuentas, setCuentas] = useState([]);
  const [abierto, setAbierto] = useState(null);
  const cfg = configEquipo();
  const { hoy: equipo, historico } = miembrosArea(a.id);
  const sc = equipo.map(scorecardDe).find(Boolean) || null;
  const delArea = (t) => equipo.some((pid) => mismaPersona(t.responsable, pid));
  const vivas = vigentes().filter((t) => t.estatus !== 'hecho' && !t.personal && t.cliente !== 'personal' && visiblePara(t, yo));
  // Visibilidad: personas del área, responsables de tareas vivas de proyectos del área y Dirección.
  const proyArea = new Set(vivas.filter(delArea).map((t) => t.proyecto));
  const puede = esAdmin(yo) || equipo.some((pid) => mismaPersona(pid, yo)) || vivas.some((t) => proyArea.has(t.proyecto) && participa(t, yo));
  if (!puede) return html`<header class="cab-inicio"><div class="cab-dia"><h1>${a.nombre}</h1></div></header><p class="pt-vacio">Este tablero lo ven las personas del área, quienes tienen tareas en sus proyectos y Dirección.</p>`;
  const dias = periodo === 'semana' ? 7 : periodo === 'trimestre' ? 90 : 28;
  const enCuenta = (t) => !cuentas.length || cuentas.includes(t.cliente);
  const tareas = vivas.filter((t) => proyArea.has(t.proyecto) && enCuenta(t));
  const clientesArea = [...new Set(vivas.filter(delArea).map((t) => t.cliente))].map((cid) => db.clientes.find((c) => c.id === cid) || { id: cid, nombre: cid === 'interno' ? 'Spark225' : cid });
  const todasArea = vigentes().filter((t) => !t.personal && t.cliente !== 'personal' && (delArea(t) || proyArea.has(t.proyecto)) && enCuenta(t));
  const acciones = [
    { id: 'sinreal', t: 'Terminadas sin fecha real de entrega', l: todasArea.filter((t) => t.estatus === 'hecho' && !t.entregaReal && t.cerradaAprox) },
    { id: 'sinfecha', t: 'Tareas sin fecha compromiso', l: tareas.filter((t) => t.sinFecha && !t.esperaOC) },
    { id: 'holdsin', t: 'En espera sin motivo', l: tareas.filter((t) => t.estatus === 'bloqueado' && !t.motivo) },
    { id: 'sinproy', t: 'Tareas sin proyecto', l: tareas.filter((t) => !t.proyecto || String(t.proyecto).startsWith('g-')) },
  ];
  const recursos = cfg?.recursos?.[a.id] || [];
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>${a.nombre}</h1><span class="sub">Todo lo que tienen a cargo las personas del área</span></div>
      ${recursos.length > 0 && html`<a class="btn" href="#recursos-area" onClick=${(e) => { e.preventDefault(); document.getElementById('recursos-area')?.scrollIntoView({ behavior: 'smooth' }); }}>Recursos del área</a>`}
      ${a.id === 'cpg' && html`<div class="segmentado cg-area" role="tablist"><a class="seg-link" role="tab" href="#/area/cpg" aria-selected="true" aria-pressed="true">Tablero</a><a class="seg-link" role="tab" href="#/area/cpg/campanas" aria-selected="false" aria-pressed="false">Campañas</a></div>`}</header>
    <div class="ta-cab">
      <div class="ta-equipo"><small>Equipo hoy</small>${equipo.length ? equipo.map((pid) => { const p = db.personas.find((x) => x.id === pid); return p && html`<a key=${pid} href=${'#/persona/' + pid} class="pt-per"><${Avatar} p=${p} /><span>${p.corto}</span></a>`; }) : html`<span class="tenue">Nadie tiene esta Posición en Team.</span>`}
        ${historico.length > 0 && html`<small>Histórico</small>${historico.map((h) => html`<span key=${h.id} class="pt-per tenue">${h.nombre}${h.ingreso ? ` · desde ${fmtFecha(h.ingreso)}` : ''}</span>`)}`}</div>
      <div class="ta-filtros">
        <div class="segmentado chico">${[['semana', 'Semana'], ['4s', 'Últimas 4 semanas'], ['trimestre', 'Trimestre']].map(([k, t]) => html`<button key=${k} aria-pressed=${periodo === k} onClick=${() => setPeriodo(k)}>${t}</button>`)}</div>
        <div class="mt-chips"><button class="chip-op" aria-pressed=${!cuentas.length} onClick=${() => setCuentas([])}>Todas</button>${clientesArea.map((c) => html`<button key=${c.id} class="cli-op" style=${`--c:${c.color || 'var(--tinta-3)'}`} aria-pressed=${cuentas.includes(c.id)} onClick=${() => setCuentas(cuentas.includes(c.id) ? cuentas.filter((x) => x !== c.id) : [...cuentas, c.id])}><i></i>${c.nombre}</button>`)}</div>
      </div>
    </div>
    <${Composicion} pagina="area" ctx=${ctx} secciones=${{
      kpis: html`<section class="pt-panel"><h2 class="pt-h">KPIs del área</h2>
      ${sc ? html`<div class="md-critico"><small>${sc.id === 'cc' ? 'Número crítico' : 'Prioridad #1'}</small><b>${sc.critico}</b><span>${sc.nombre}</span></div>
        <ul class="md-kpis">${sc.kpis.map((k) => { const caps = equipo.map((pid) => capturasActuales(pid).get(k.nombre)).filter(Boolean);
          return html`<li key=${k.id}><span>${k.nombre}</span>${!sc.sinScoreGlobal && html`<em class="num">${k.peso} %</em>`}${caps.length ? caps.map((c) => html`<span key=${c.id} class=${'md-est n-' + (NIVEL[c.nivel] || 'nada')}>${db.personas.find((p) => mismaPersona(p.id, c.persona))?.corto || ''}: ${c.nivel || (c.valor ?? '') + ' %'}</span>`) : html`<span class="md-est">sin captura</span>`}</li>`; })}</ul>
        <p class="pt-nota">Sale de «Capturas de KPIs» en Notion (última captura de cada persona del área).</p>` : html`<p class="pt-vacio">No aplica: esta área aún no tiene scorecard.</p>`}</section>`,
      persona: html`<section class="pt-panel"><h2 class="pt-h">Por persona</h2>
      ${equipo.length ? html`<table class="ta-tabla"><thead><tr><th>Persona</th><th>A tiempo · ${dias} d</th><th>Compromisos vivos</th><th>Vencidas</th></tr></thead><tbody>
        ${equipo.map((pid) => { const p = db.personas.find((x) => x.id === pid); const cu = cumplimiento((t) => mismaPersona(t.responsable, pid) && enCuenta(t), hoy, dias); const suyas = vivas.filter((t) => mismaPersona(t.responsable, pid) && enCuenta(t));
          return html`<tr key=${pid}><td><${Avatar} p=${p} /> ${p?.corto}</td><td class="num">${cu.pct === null ? 'sin datos' : cu.pct + ' %'}</td><td class="num">${suyas.length}</td><td class="num rojo">${suyas.filter((t) => !t.sinFecha && t.fecha < hoy).length}</td></tr>`; })}
      </tbody></table>` : html`<p class="pt-vacio">No aplica.</p>`}</section>`,
      cuenta: html`<section class="pt-panel"><h2 class="pt-h">Desempeño por cuenta</h2>
      ${clientesArea.length ? html`<table class="ta-tabla"><thead><tr><th>Cuenta</th><th>A tiempo · ${dias} d</th><th>Abiertas</th><th>Vencidas</th><th>${a.id === 'cc' ? 'Materiales (SSAM)' : a.id === 'cpg' ? 'Campañas' : ''}</th></tr></thead><tbody>
        ${clientesArea.filter((c) => !cuentas.length || cuentas.includes(c.id)).map((c) => { const l = tareas.filter((t) => t.cliente === c.id); const cu = cumplimiento((t) => t.cliente === c.id && delArea(t), hoy, dias);
          return html`<tr key=${c.id}><td><a href=${'#/cliente/' + c.id}>${c.nombre}</a></td><td class="num">${cu.pct === null ? 'sin datos' : cu.pct + ' %'}</td><td class="num">${l.length}</td><td class="num rojo">${l.filter((t) => !t.sinFecha && t.fecha < hoy).length}</td><td class="tenue">sin datos</td></tr>`; })}
      </tbody></table>
      <p class="pt-nota">${a.id === 'cc' ? 'Aprobación a la primera y pendientes del cliente salen del SSAM; falta conectarlo.' : a.id === 'cpg' ? 'CPLQ/ROAS, leads y citas vs meta: falta conectar las fuentes de campaña.' : ''}</p>` : html`<p class="pt-vacio">No aplica.</p>`}</section>`,
      ...(a.id === 'cc' ? { organico: html`<section class="pt-panel"><h2 class="pt-h">Orgánico de las cuentas del área (D7)</h2>
      <p class="pt-vacio">Sin datos: las publicaciones y sus métricas de Metricool viven en Master Entregables y todavía no se leen en el Portal. Una cuenta sin datos muestra «sin datos», nunca 0.</p></section>` } : {}),
      tareas: html`<section class="pt-panel"><h2 class="pt-h">Tareas del área <span class="num">${tareas.length}</span></h2>
      ${tareas.length ? html`<${ListaAgrupada} grupos=${agrupar(tareas, ctx, hoy)} ctx=${ctx} hoy=${hoy} conResponsable />` : html`<p class="pt-vacio">Sin tareas abiertas.</p>`}</section>`,
      acciones: html`<section class="pt-panel"><h2 class="pt-h">Acciones que requieren cierre</h2>
      <div class="ta-acciones">${acciones.map((x) => html`<button key=${x.id} class=${'ind' + (x.l.length ? ' i-atencion' : '')} aria-expanded=${abierto === x.id} onClick=${() => setAbierto(abierto === x.id ? null : x.id)}><span class="ind-t">${x.t}</span><b class="ind-v num">${x.l.length}</b></button>`)}</div>
      ${abierto && html`<ul class="cp-lista ta-lista">${acciones.find((x) => x.id === abierto).l.slice(0, 30).map((t) => html`<li key=${t.id}><button class="mt-t" onClick=${() => ctx.abrir(t.id)}><b>${t.titulo}</b></button><span class="tenue">${db.clientes.find((c) => c.id === t.cliente)?.nombre || ''}</span></li>`)}</ul>`}
      <p class="pt-nota">Una corrección pedida por el cliente no cuenta como falla interna.</p></section>`,
      recursos: html`<section class="pt-panel" id="recursos-area"><h2 class="pt-h">Recursos del área</h2>
      ${recursos.length ? html`<ul class="cp-lista">${recursos.map((r) => html`<li key=${r.url}><a href=${r.url} target="_blank" rel="noopener">${r.t} ${I('externo')}</a></li>`)}</ul>` : html`<p class="pt-vacio">Aún no hay páginas de Notion registradas para esta área.</p>`}
      ${a.id === 'hr' && html`<p class="pt-nota"><a href="#/rh">Organigrama, personas y documentos de RH ${I('adelante')}</a></p>`}</section>`,
    }} />`;
}
