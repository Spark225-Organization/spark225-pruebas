// Rediseño del Portal (spec 28 nov · Fase 2): menú lateral estilo SSAM, Base de conocimiento y tableros de área.
// Escritorio: barra izquierda fija azul marino. Celular: el menú se vuelve barra inferior (el «dock» de siempre).
import { html, useState, useEffect } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar, fechaRelativa } from './ui.js?v=202612301600';
import { vigentes, visiblePara, esAdmin, mismaPersona, prefsDe, guardarPrefs, uiActiva, tx, MENU_BASE, veEquipo } from './store.js?v=202612301600';
const MENU_BASE_ETQ = Object.fromEntries(MENU_BASE.map((m) => [m.id, m.etq]));
import { hoyISO } from './datos.js?v=202612301600';
import { Interruptores, MODOS } from './admin.js?v=202612301600';
import { EquipoDireccion, HistorialDe, CambiarPersona } from './equipo-direccion.js?v=202612301600';
import { Composicion } from './bloques.js?v=202612301600';
import { Espacios, ItemsStudio, enStudio } from './studio-menu.js?v=202612301600';

// Las 5 áreas de la estructura de Dirección. Mientras la base Team no llegue al Portal, el equipo se lee del puesto de cada quien.
export const AREAS_PORTAL = [
  { id: 'hr', nombre: 'HR & Team', busca: /\bhr\b|recursos humanos|talento|people/i },
  { id: 'cpg', nombre: 'CPG', busca: /growth|performance|cpg|paid|medios/i },
  { id: 'cc', nombre: 'Creative & Content', busca: /creativ|content|contenido|dise/i },
  { id: 'so', nombre: 'Strategic Operations', busca: /operac|operations|strategic/i },
  { id: 'comercial', nombre: 'Commercial', busca: /comercial|commercial|ventas|business|direcci|ceo|founder/i },
];

// Enlaces de Base de conocimiento que viven en Notion (se abren allá).
const NOTION = {
  entregables: 'https://app.notion.com/p/2d253676330f80d28d17f8af0b9024a7',
  wiki: 'https://app.notion.com/p/c2984bcb63c7494d9eb22f1c05589d6e', // Spark225 Home mientras no exista una página «Wiki»
};

const ACTIVO = {
  inicio: (v) => v === 'dia', mi: (v) => v === 'mi', enfoque: (v) => v === 'tablero', clientes: (v) => v === 'clientes' || v === 'cliente',
  proyectos: (v) => v === 'proyectos' || v === 'proyecto', pipeline: (v) => v === 'pipeline', reportes: (v) => v === 'reportes' || v === 'reporte', operacion: (v) => v === 'operacion',
};

// Opciones del menú que le tocan a quien lo ve (orden, nombres, ocultos y roles del modo programador).
// Las usan el menú lateral, la barra de abajo del celular y la pantalla «Más».
export function itemsMenu(ctx) {
  const comoAdmin = ctx.rolPrevia ? ctx.rolPrevia === 'admin' : esAdmin(ctx.yo);
  return uiActiva(ctx.modo).menu.filter((m) => !m.oculto && (m.roles !== 'admin' || comoAdmin));
}
const externo = (m) => m.id.startsWith('l-') && !m.href.startsWith('#/');
const icoDe = (m) => (m.id.startsWith('l-') ? (externo(m) ? 'externo' : 'documento') : m.ico);
export const activoDe = (m, vista, ruta) => (m.id.startsWith('l-') ? '#' + ruta === m.href : !!ACTIVO[m.id]?.(vista));
// Celular: las primeras 4 opciones van en la barra de abajo (2 a cada lado del «+»); el resto, en «Más».
export const EN_BARRA = 4;
export function barraCelular(ctx) { return itemsMenu(ctx).filter((m) => !m.grupo).slice(0, EN_BARRA); }
export function ItemBarra({ m, vista, ruta, alTocar }) {
  return html`<a href=${m.href} class="dock-it" data-tour=${['pipeline', 'clientes'].includes(m.id) ? m.id : null} target=${externo(m) ? '_blank' : null} rel=${externo(m) ? 'noopener' : null} aria-current=${activoDe(m, vista, ruta) ? 'page' : null} onClick=${alTocar}>${I(icoDe(m))}<span>${m.corta && m.etq === MENU_BASE_ETQ[m.id] ? m.corta : m.etq}</span></a>`;
}

export function MenuLateral({ vista, ruta, ctx, yoP, nuevaTarea, abrirPerfil }) {
  const [base, setBase] = useState(['tareas', 'minutas', 'riesgos', 'base'].includes(vista));
  const it = (href, ico, txt, activo) => html`<a href=${href} class="ml-it" aria-current=${activo ? 'page' : null}>${I(ico)}<span>${txt}</span></a>`;
  const area = ruta.startsWith('/area/') ? ruta.split('/')[2] : null;
  // Menú del Modo programador: orden, nombres, ocultos y por rol (en modo programador se ve el borrador).
  const ui = uiActiva(ctx.modo);
  const bloques = [];
  itemsMenu(ctx).forEach((m) => {
    if (m.grupo) bloques.push(m);
    else if (bloques.length && !bloques[bloques.length - 1].grupo) bloques[bloques.length - 1].items.push(m);
    else bloques.push({ items: [m] });
  });
  const pie = html`${ctx.modo && html`<a class="ml-it ml-panel" href=${MODOS[ctx.modo].ruta} aria-current=${vista === (ctx.modo === 'administrador' ? 'admin' : 'programador') ? 'page' : null}>${I(MODOS[ctx.modo].ico)}<span>${ctx.modo === 'administrador' ? 'Panel de administrador' : 'Panel de programador'}</span></a>`}
    <${Interruptores} ctx=${ctx} />
    <button class="ml-yo" onClick=${abrirPerfil}><${Avatar} p=${yoP} /><span><b>${yoP?.nombre || ''}</b><small>${esAdmin(ctx.yo) ? 'Administrador' : 'Colaborador'}${yoP?.puesto ? ' · ' + yoP.puesto : ''}</small></span></button>`;
  // Portal Studio (14 dic): el mismo menú cambia de contenido según el espacio; no es un menú nuevo.
  if (enStudio(ruta)) return html`<nav class="menu-lateral" aria-label="Studio">
    <a class="ml-logo" href="#/studio" aria-label="Inicio de Studio"><img src=${ui.tema.logo || './icons/iso.png'} alt="" /><span>${ui.tema.nombre}<small>Spark Studio</small></span></a>
    <${Espacios} studio />
    <a class="ml-nueva st-nueva" href="#/studio/biblioteca">${I('subir')}<span>Subir recurso</span></a>
    <${ItemsStudio} ruta=${ruta} ctx=${ctx} />
    ${pie}
  </nav>`;
  return html`<nav class="menu-lateral" aria-label="Principal">
    <a class="ml-logo" href="#/" aria-label="Inicio"><img src=${ui.tema.logo || './icons/iso.png'} alt="" /><span>${ui.tema.nombre}<small>${ui.tema.subtitulo}</small></span></a>
    <${Espacios} />
    <button class="ml-nueva" onClick=${nuevaTarea}>${I('mas')}<span>${tx('menu.nueva')}</span></button>
    ${bloques.map((b) => b.grupo ? (b.id === 'areas' ? html`<p class="ml-etq">${b.etq}</p>
    <div class="ml-grupo">${AREAS_PORTAL.map((a) => html`<a key=${a.id} href=${'#/area/' + a.id} class="ml-it ml-area" aria-current=${area === a.id ? 'page' : null}><span>${a.nombre}</span></a>`)}</div>`
      : html`<p class="ml-etq">${b.etq}</p>
    <div class="ml-grupo">
      <button class="ml-it" aria-expanded=${base} onClick=${() => setBase(!base)}>${I('carpeta')}<span>Base de conocimiento</span>${I('flecha', base ? 'rot-90n' : 'rot-180')}</button>
      ${base && html`<div class="ml-sub">
        <a href="#/tareas" class="ml-it" aria-current=${vista === 'tareas' ? 'page' : null}>Master Tasks</a>
        <a href="#/minutas" class="ml-it" aria-current=${vista === 'minutas' ? 'page' : null}>Master Minutas</a>
        <a href="#/riesgos" class="ml-it" aria-current=${vista === 'riesgos' ? 'page' : null}>Master Riesgos y Decisiones</a>
        <a href="#/proyectos" class="ml-it">Master Proyectos</a>
        <a href=${NOTION.entregables} target="_blank" rel="noopener" class="ml-it">Master Entregables${I('externo')}</a>
        <a href=${NOTION.wiki} target="_blank" rel="noopener" class="ml-it">Wiki${I('externo')}</a>
      </div>`}
    </div>`)
      : html`<div class="ml-grupo">${b.items.map((m) => m.id.startsWith('l-')
        ? (m.href.startsWith('#/') ? html`<a key=${m.id} href=${m.href} class="ml-it" aria-current=${'#' + ruta === m.href ? 'page' : null}>${I('documento')}<span>${m.etq}</span></a>`
          : html`<a key=${m.id} href=${m.href} target="_blank" rel="noopener" class="ml-it">${I('externo')}<span>${m.etq}</span></a>`)
        : it(m.href, m.ico, m.etq, ACTIVO[m.id]?.(vista)))}</div>`)}
    ${pie}
  </nav>`;
}

// Tablero de área: por ahora el equipo y las tareas de sus personas (Cliente › Proyecto › Responsable).
// KPIs del área, por persona, por cuenta, orgánico y recursos llegan en la Fase 7.
export function TableroArea({ id, ctx }) {
  const { db, yo } = ctx;
  const a = AREAS_PORTAL.find((x) => x.id === id) || AREAS_PORTAL[0];
  const hoy = hoyISO();
  const equipo = db.personas.filter((p) => !p.espejoDe && a.busca.test(p.puesto || ''));
  const tareas = vigentes().filter((t) => t.estatus !== 'hecho' && t.cliente !== 'personal' && visiblePara(t, yo) && equipo.some((p) => mismaPersona(t.responsable, p.id)));
  const porCliente = agrupar(tareas, ctx);
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>${a.nombre}</h1><span class="sub">Tablero del área</span></div></header>
    <section class="pt-panel">
      <h2 class="pt-h">Equipo hoy</h2>
      ${equipo.length ? html`<div class="pt-equipo">${equipo.map((p) => html`<a key=${p.id} href=${'#/persona/' + p.id} class="pt-per"><${Avatar} p=${p} /><span>${p.corto}<small>${p.puesto || ''}</small></span></a>`)}</div>`
        : html`<p class="pt-vacio">Nadie tiene todavía esta posición. Se lee del puesto de cada persona hasta que el Portal lea la base Team.</p>`}
    </section>
    <section class="pt-panel">
      <h2 class="pt-h">Tareas del área <span class="num">${tareas.length}</span></h2>
      ${tareas.length ? html`<${ListaAgrupada} grupos=${porCliente} ctx=${ctx} hoy=${hoy} conResponsable />` : html`<p class="pt-vacio">Sin tareas abiertas.</p>`}
    </section>
    ${a.id === 'hr' && html`<p class="pt-nota"><a href="#/rh">Organigrama, personas y documentos de RH ${I('adelante')}</a></p>`}
    <p class="pt-nota">KPIs del área y por persona, desempeño por cuenta, orgánico (Metricool D7), acciones por cerrar y recursos: Fase 7 del plan.</p>`;
}

// Base de conocimiento como página (la misma lista del menú, para el celular).
const SUB = { inicio: 'Tu día', mi: 'Mi trabajo y desempeño', enfoque: 'Prioridades del trimestre', clientes: 'Clientes y sus proyectos', proyectos: 'Trabajo estratégico interno de Spark225', pipeline: 'Clientes potenciales', reportes: 'Reportes por área' };
export function BaseConocimiento({ ctx }) {
  const fila = (href, t, s, ext) => html`<a class="pt-fila" href=${href} target=${ext ? '_blank' : null} rel=${ext ? 'noopener' : null}><b>${t}</b><small>${s}</small>${I(ext ? 'externo' : 'adelante')}</a>`;
  return html`<div class="solo-celular st-espacios-cel"><${Espacios} /></div>
    <header class="cab-inicio"><div class="cab-dia"><h1>Más</h1></div></header>
    ${ctx && html`<div class="solo-celular pd-mas"><${Interruptores} ctx=${ctx} /></div>`}
    ${(() => {
      // Celular: lo que no cabe en la barra de abajo, en el orden del modo programador.
      const enBarra = new Set(barraCelular(ctx).map((m) => m.id));
      const resto = itemsMenu(ctx).filter((m) => !enBarra.has(m.id));
      const out = []; let lista = [];
      const cerrar = () => { if (lista.length) out.push(html`<section class="pt-panel pt-lista solo-celular">${lista}</section>`); lista = []; };
      resto.forEach((m) => {
        if (m.id === 'areas') { cerrar(); out.push(html`<h2 class="pt-h pt-h-suelto solo-celular">${m.etq}</h2>`); lista = AREAS_PORTAL.map((a) => fila('#/area/' + a.id, a.nombre, 'Tablero del área')); cerrar(); }
        else if (!m.grupo) lista.push(fila(m.href, m.etq, m.id.startsWith('l-') ? (externo(m) ? 'Se abre aparte' : 'Página del Portal') : SUB[m.id] || '', externo(m)));
      });
      cerrar();
      if (ctx.modo) out.push(html`<section class="pt-panel pt-lista solo-celular">${fila(MODOS[ctx.modo].ruta, ctx.modo === 'administrador' ? 'Panel de administrador' : 'Panel de programador', 'Solo con poderes')}</section>`);
      return out;
    })()}
    ${itemsMenu(ctx).some((m) => m.id === 'consulta') && html`<h2 class="pt-h pt-h-suelto">Base de conocimiento</h2>
    <section class="pt-panel pt-lista">
      ${fila('#/tareas', 'Master Tasks', 'Todas las tareas del equipo')}
      ${fila('#/minutas', 'Master Minutas', 'Juntas y acuerdos')}
      ${fila('#/riesgos', 'Master Riesgos y Decisiones', 'Lo que está abierto y lo que se decidió')}
      ${fila('#/proyectos', 'Master Proyectos', 'Todos los proyectos')}
      ${fila(NOTION.entregables, 'Master Entregables', 'Se abre en Notion', true)}
      ${fila(NOTION.wiki, 'Wiki', 'Se abre en Notion', true)}
    </section>`}`;
}

// Agrupa tareas por Cliente › Proyecto (la jerarquía que manda en todo el Portal). Clientes con más vencidas primero.
export function agrupar(tareas, ctx, hoy = hoyISO()) {
  const { db } = ctx;
  const venc = (t) => !t.sinFecha && t.fecha < hoy;
  const map = new Map();
  for (const t of tareas) {
    const cid = t.cliente || 'interno';
    if (!map.has(cid)) map.set(cid, { cliente: db.clientes.find((c) => c.id === cid) || { id: cid, nombre: cid === 'interno' ? 'Spark225' : cid }, proyectos: new Map(), vencidas: 0 });
    const g = map.get(cid);
    if (venc(t)) g.vencidas++;
    const pid = t.proyecto || '-';
    if (!g.proyectos.has(pid)) g.proyectos.set(pid, { proyecto: db.proyectos.find((p) => p.id === pid), tareas: [] });
    g.proyectos.get(pid).tareas.push(t);
  }
  const porFecha = (x, y) => (venc(y) - venc(x)) || (x.fecha || '9999').localeCompare(y.fecha || '9999');
  return [...map.values()].sort((a, b) => b.vencidas - a.vencidas || (a.cliente.nombre || '').localeCompare(b.cliente.nombre || ''))
    .map((g) => ({ ...g, proyectos: [...g.proyectos.values()].map((p) => ({ ...p, tareas: p.tareas.sort(porFecha) })) }));
}

export function ListaAgrupada({ grupos: todos, ctx, hoy, conResponsable, max }) {
  // Con «max», se recorta por tareas y no se dejan encabezados vacíos.
  let resta = max || Infinity;
  const grupos = todos.map((g) => ({ ...g, proyectos: g.proyectos.map((p) => { const t = p.tareas.slice(0, Math.max(0, resta)); resta -= t.length; return { ...p, tareas: t }; }).filter((p) => p.tareas.length) })).filter((g) => g.proyectos.length);
  return html`<div class="pt-grupos">${grupos.map((g) => html`<div key=${g.cliente.id} class="pt-cli">
    <h3 style=${`--c:${g.cliente.color || 'var(--tinta-3)'}`}><i></i>${g.cliente.nombre}${g.vencidas ? html`<em class="num">${g.vencidas} ${g.vencidas === 1 ? 'vencida' : 'vencidas'}</em>` : null}</h3>
    ${g.proyectos.map((p) => html`<div key=${p.proyecto?.id || '-'} class="pt-proy">
      <p class="pt-proy-n">${p.proyecto?.nombre && p.proyecto.nombre !== 'General' ? p.proyecto.nombre : 'Sin proyecto'}</p>
      <ul>${p.tareas.map((t) => { const tarde = !t.sinFecha && t.fecha < hoy; const per = ctx.db.personas.find((x) => x.id === t.responsable);
        return html`<li key=${t.id} class=${tarde ? 'tarde' : ''}>
          <button class="pt-check" aria-label=${`Terminar «${t.titulo}»`} onClick=${() => ctx.ponerEstatus(t, 'hecho')}></button>
          <button class="pt-t" onClick=${() => ctx.abrir(t.id)}>${t.titulo}${t.esperaOC ? html`<small> · en espera de OC</small>` : null}</button>
          ${conResponsable && per && html`<${Avatar} p=${per} />`}
          <span class=${'pt-f num' + (tarde ? ' rojo' : '')}>${t.sinFecha ? 'sin fecha' : fechaRelativa(t.fecha)}</span>
        </li>`; })}</ul>
    </div>`)}
  </div>`)}</div>`;
}

// Mi página (spec «Mi página»): pestañas Mi trabajo (por default) y Mi desempeño.
// Fase 2: Mi trabajo usa la lista de tus tareas agrupada por cliente. La spec completa (Por decidir con acciones,
// Kanban, reprogramar con aprobación) es la Fase 3; Mi desempeño es la Fase 7.
export function MiPagina({ ctx, MiTrabajo, MiDesempeno, persona }) {
  const quien = persona || ctx.yo;
  const propia = mismaPersona(quien, ctx.yo);
  const [pest, setPest] = useState(propia || veEquipo(ctx.yo) ? 'trabajo' : 'desempeno');
  const direccion = veEquipo(ctx.yo); // Dirección abre el trabajo de cualquiera y lo maneja (Adán, 30 dic)
  // El filtro de un solo cliente era del Inicio anterior y aquí escondía tareas sin que se viera: se limpia.
  useEffect(() => { if (prefsDe(ctx.yo).inicioCliente) guardarPrefs(ctx.yo, { inicioCliente: null }); }, []);
  const p = ctx.db.personas.find((x) => x.id === quien);
  // Otro colaborador (o administrador) nunca ve la pestaña Mi trabajo de alguien más.
  const pests = propia ? [['trabajo', tx('mi.trabajo')], ['desempeno', tx('mi.desempeno')], ...(direccion ? [['equipo', 'Equipo']] : [])]
    : direccion ? [['trabajo', 'Tareas'], ['desempeno', 'Desempeño'], ['historial', 'Historial']] : [['desempeno', 'Desempeño']];
  return html`<header class="cab-inicio"><div class="cab-dia"><h1>${p?.nombre || 'Mi página'}</h1><span class="sub">${p?.puesto || ''}</span></div>
      <div class="segmentado" role="tablist">${pests.map(([k, t]) => html`<button key=${k} role="tab" aria-selected=${pest === k} aria-pressed=${pest === k} onClick=${() => setPest(k)}>${t}</button>`)}</div></header>
    ${direccion && !propia && html`<${CambiarPersona} ctx=${ctx} persona=${quien} />`}
    <${Composicion} pagina="mi" ctx=${ctx} secciones=${{ contenido: pest === 'equipo' && direccion && propia ? html`<${EquipoDireccion} ctx=${ctx} />`
      : pest === 'historial' && direccion && !propia ? html`<${HistorialDe} ctx=${ctx} persona=${quien} />`
      : pest === 'trabajo' && (propia || direccion) ? html`<${MiTrabajo} key=${quien} ctx=${ctx} persona=${quien} />` : html`<${MiDesempeno} ctx=${ctx} persona=${quien} />` }} />`;
}
