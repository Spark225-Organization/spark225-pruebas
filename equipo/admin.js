// Panel de administrador y Modo programador · Fase A0 (1 dic 2026).
// Poderes aparte del puesto, que la base hace cumplir (tiene_poder + RLS). Todo lo que se haga con ellos
// queda en la bitácora, que solo ven quienes tienen poderes y que nadie edita ni borra desde el Portal.
import { html, useState, useEffect } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar } from './ui.js?v=202612020300';
import { tienePoder } from './store.js?v=202612020300';
import { leerAuditoria } from './nube.js?v=202612020300';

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
  if (!tienePoder(ctx.yo, 'administrador')) return html`<p class="pt-vacio">Esta sección es solo para quien tiene poder de administrador.</p>`;
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>Panel de administrador</h1><span class="sub">Control total del Portal · todo queda en la bitácora</span></div></header>
    <div class="pd-grid">
      <${Seccion} ico="equipo" t="Personas y accesos" d="Directorio, aprobar e invitar, rol y poderes, suspender, reasignar trabajo y «ver como»." fase="Fase A1" />
      <${Seccion} ico="papelera" t="Contenido y operación" d="Papelera global, acciones masivas en tareas, minutas, anuncio para todos y modo mantenimiento." fase="Fase A2" />
      <${Seccion} ico="ajustes" t="Configuración y salud" d="Objetivos 2027, scorecards y áreas, estado de Notion y Google, sincronizar ahora y exportar la bitácora." fase="Fase A3" />
    </div>
    <${Bitacora} ctx=${ctx} />`;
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
