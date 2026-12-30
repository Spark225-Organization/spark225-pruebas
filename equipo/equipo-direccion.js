// Dirección · el equipo (30 dic 2026): cada persona con sus tareas y su avance. Solo para el perfil dueño (veEquipo).
// Las tareas personales de cada quien no aparecen: visiblePara() las deja fuera y la base tampoco las entrega.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar, fechaRelativa } from './ui.js?v=202612301600';
import { hoyISO, sumarDias } from './datos.js?v=202612301600';
import { vigentes, participa, visiblePara, mismaPersona, personasUnicas, porDecidir, historialGlobal } from './store.js?v=202612301600';

const lunesDe = (iso) => { const d = new Date(iso + 'T12:00:00'); return sumarDias(iso, -((d.getDay() + 6) % 7)); };
const gente = (yo) => personasUnicas(yo).filter((p) => p.permiso !== 'medico' && !mismaPersona(p.id, yo)).sort((a, b) => a.corto.localeCompare(b.corto, 'es'));

export function resumenDe(uId, yo, hoy = hoyISO()) {
  const suyas = vigentes().filter((a) => participa(a, uId) && visiblePara(a, yo));
  const abiertas = suyas.filter((a) => a.estatus !== 'hecho');
  return {
    abiertas: abiertas.length,
    vencidas: abiertas.filter((a) => !a.sinFecha && a.fecha < hoy).length,
    hoy: abiertas.filter((a) => !a.sinFecha && a.fecha === hoy).length,
    decidir: abiertas.filter((a) => porDecidir(a, hoy)).length,
    cerradas: suyas.filter((a) => a.estatus === 'hecho' && !a.descartada && (a.entregaReal || (a.cerrada || '').slice(0, 10)) >= lunesDe(hoy)).length,
  };
}

export function EquipoDireccion({ ctx }) {
  const { yo } = ctx;
  const l = gente(yo).map((p) => ({ p, r: resumenDe(p.id, yo) }));
  const celda = (n, mal) => html`<td class=${'num' + (mal && n ? ' rojo' : '')}>${n}</td>`;
  return html`<section class="pt-panel"><h2 class="pt-h">Tareas del equipo <span class="num">${l.length}</span></h2>
    ${l.length ? html`<div class="cg-tabla"><table class="ta-tabla ed-tabla"><thead><tr><th>Persona</th><th>Abiertas</th><th>Vencidas</th><th>Para hoy</th><th>Por decidir</th><th>Cerradas esta semana</th></tr></thead><tbody>
      ${l.map(({ p, r }) => html`<tr key=${p.id}><td><a class="ed-per" href=${'#/persona/' + p.id}><${Avatar} p=${p} /><span><b>${p.corto}</b><small>${p.puesto || ''}</small></span></a></td>
        ${celda(r.abiertas)}${celda(r.vencidas, true)}${celda(r.hoy)}${celda(r.decidir)}${celda(r.cerradas)}</tr>`)}
    </tbody></table></div>` : html`<p class="pt-vacio">Todavía no hay más personas en el equipo.</p>`}
    <p class="pt-nota">${I('candado')}Las tareas personales de cada quien no se cuentan ni se ven. Una tarea compartida cuenta para cada persona a cargo.</p></section>`;
}

// Pasar de una persona a otra sin regresar a la lista.
export function CambiarPersona({ ctx, persona }) {
  return html`<nav class="mt-chips ed-cambiar" aria-label="Equipo">${gente(ctx.yo).map((p) => html`<a key=${p.id} class="per-op" href=${'#/persona/' + p.id} aria-current=${mismaPersona(p.id, persona) ? 'page' : null} aria-pressed=${mismaPersona(p.id, persona)}><${Avatar} p=${p} />${p.corto}</a>`)}</nav>`;
}

// Todo lo que pasó en sus tareas: quién, qué y cuándo.
export function HistorialDe({ ctx, persona }) {
  const { db, yo } = ctx;
  const [solo, setSolo] = useState('todo');
  const [cuantos, setCuantos] = useState(60);
  const per = (id) => db.personas.find((p) => p.id === id);
  const p = per(persona);
  const tareas = new Map(db.actividades.filter((a) => visiblePara(a, yo)).map((a) => [a.id, a]));
  const todo = historialGlobal().filter((h) => h.actividad && tareas.has(h.actividad)
    && (solo === 'suyo' ? mismaPersona(h.quien, persona) : solo === 'mio' ? mismaPersona(h.quien, yo) && participa(tareas.get(h.actividad), persona) : participa(tareas.get(h.actividad), persona) || mismaPersona(h.quien, persona)));
  const dias = [];
  todo.slice(0, cuantos).forEach((h) => { const d = hoyISO(new Date(h.cuando)); const g = dias[dias.length - 1]; if (g?.d === d) g.l.push(h); else dias.push({ d, l: [h] }); });
  return html`<div class="historial-vista">
    <div class="hist-filtros">${[['todo', 'Todo'], ['suyo', `Lo que hizo ${p?.corto || ''}`], ['mio', 'Lo que cambié yo']].map(([k, t]) => html`<button key=${k} class="chip-op" aria-pressed=${solo === k} onClick=${() => { setSolo(k); setCuantos(60); }}>${t}</button>`)}</div>
    ${!todo.length && html`<p class="pt-vacio">Sin movimientos con este filtro.</p>`}
    ${dias.map(({ d, l }) => html`<section key=${d} class="hist-dia"><h3>${fechaRelativa(d)}</h3><ul>${l.map((h, i) => { const q = per(h.quien); const c = db.clientes.find((x) => x.id === h.cliente); return html`<li key=${i}>
      <${Avatar} p=${q} /><div><span><b>${q?.corto || 'Portal'}</b> ${h.que}</span><button class="hist-act enlace" style=${`--c:${c?.color}`} onClick=${() => ctx.abrir(h.actividad)}><i class="bolita"></i>${h.titulo}</button>${h.motivo && html`<span class="hist-motivo">${h.motivo}</span>`}</div>
      <time class="num">${new Date(h.cuando).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</time></li>`; })}</ul></section>`)}
    ${todo.length > cuantos && html`<button class="btn" onClick=${() => setCuantos(cuantos + 60)}>Ver más</button>`}
  </div>`;
}
