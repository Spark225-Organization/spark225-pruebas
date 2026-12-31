// Spark Studio · Revisar (22 dic 2026, rediseño). Bandeja de aprobación: cada pieza con sus opciones A y B grandes,
// elegir una, aprobar o pedir cambios con comentario, y aprobar varias a la vez.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';
import { guardarStudio, avisoStudio, mismaPersona, prefsDe, guardarPrefs } from './store.js?v=202612301600';
import { Cabecera, Logo } from './studio.js?v=202612301600';
import { porAprobarDe, puedeAprobar, versionVigente, parejaDe, laminasDe, miMetricool } from './studio-menu.js?v=202612301600';
import { FORMATOS, vaAMetricool, subirAMetricool, puenteActivo, pedirCambiosA, encargoVivo } from './studio-redes.js?v=202612301600';
import { ImgGrande, Visor, Carrusel, CarruselAB } from './studio-galeria.js?v=202612301600';
import { fechaCorta } from './studio-crear2.js?v=202612301600';

const fmtT = (id) => (FORMATOS.find((f) => f.id === id) || {}).t || id;
const nombreDe = (db, id) => db.personas.find((x) => x.id === id)?.corto || 'Alguien';

export function Revisar({ ctx, marcaId }) {
  const { db, yo, toast } = ctx;
  const todas = porAprobarDe(db, yo).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9'));
  const marcas = [...new Set(todas.map((p) => p.marca))].map((id) => (db.studio_marcas || []).find((m) => m.id === id)).filter(Boolean);
  const [filtro, setFiltro] = useState(marcaId && todas.some((p) => p.marca === marcaId) ? marcaId : 'todas');
  const [sel, setSel] = useState([]);
  const [notas, setNotas] = useState({});
  const [visor, setVisor] = useState(null);
  const [abierto, setAbierto] = useState({});
  const lista = todas.filter((p) => filtro === 'todas' || p.marca === filtro);
  const recsDe = (v) => laminasDe(db, v);
  const parDe = (p) => parejaDe(p, versionVigente(p));
  // Lo que se mandó a cambiar sigue a la vista hasta que regresa a revisión.
  const enCambios = (db.studio_piezas || []).filter((p) => p.estado === 'cambios' && puedeAprobar((db.studio_marcas || []).find((m) => m.id === p.marca), yo) && (filtro === 'todas' || p.marca === filtro))
    .map((p) => ({ p, e: (db.studio_encargos || []).filter((x) => x.pieza === p.id && x.cambios).sort((x, y) => (y.creado || '').localeCompare(x.creado || ''))[0] }))
    .filter(({ e }) => e && e.estado !== 'listo');

  const autoMc = prefsDe(yo).studioMcAlAprobar === true; // 30 dic · apagado de inicio: mandar a Metricool es un paso manual de cada persona
  const mc = miMetricool(db, yo);
  const sube = (p) => autoMc && mc.ok && vaAMetricool(p) && !p.metricool;
  const aprobar = (p, silencioso) => {
    const m = (db.studio_marcas || []).find((x) => x.id === p.marca);
    if (m?.medico && !p.medicoOk) { if (!silencioso) toast('Falta el visto bueno del médico'); return false; }
    const par = parDe(p);
    const elegida = versionVigente(p)?.id || null;
    const n = (notas[p.id] || '').trim();
    const texto = (n ? 'Aprobó: ' + n : 'Aprobó') + (par ? ` (opción ${(p.versiones || []).find((v) => v.id === elegida)?.etiqueta || 'A'})` : '');
    guardarStudio('studio_piezas', { ...p, elegida, estado: 'aprobada', aprobo: yo, aprobada: new Date().toISOString(),
      comentarios: [...(p.comentarios || []), { quien: yo, cuando: new Date().toISOString(), texto, ...(n ? {} : { sistema: true }) }] }, yo);
    if (p.por && !mismaPersona(p.por, yo)) avisoStudio(p.por, `${nombreDe(db, yo)} aprobó «${p.tema || 'pieza'}».`, '#/studio/pieza/' + p.id);
    // 22 dic · aprobar = subir: queda como BORRADOR en Metricool con su fecha (ahí se revisa; nada se publica solo).
    if (sube(p)) subirAMetricool({ ...p, elegida, estado: 'aprobada' }, db, yo).then((mal) => mal && toast('Quedó aprobada, pero no salió a Metricool: ' + mal));
    return true;
  };
  const cambios = (p) => {
    const n = (notas[p.id] || '').trim();
    if (!n) return toast('Escribe qué cambiar');
    if (encargoVivo(db, p)) return toast('Claude todavía está trabajando en esta pieza');
    const m = (db.studio_marcas || []).find((x) => x.id === p.marca);
    const aviso = pedirCambiosA(p, m, n, db, yo);
    setNotas((x) => ({ ...x, [p.id]: '' })); setSel((s) => s.filter((x) => x !== p.id)); toast(aviso);
  };
  const aprobarSel = () => {
    const ok = lista.filter((p) => sel.includes(p.id)).filter((p) => aprobar(p, true)).length;
    const no = sel.length - ok;
    setSel([]); toast(`${ok} aprobada${ok === 1 ? '' : 's'}` + (no ? ` · ${no} sin visto bueno del médico` : ''));
  };
  // El visor pasa solo entre las imágenes de esa pieza: las láminas de un carrusel, o sus opciones A y B.
  const verGrande = (p, r, v) => {
    const vs = v ? [v] : parDe(p) || [versionVigente(p)];
    const items = vs.flatMap((x) => recsDe(x).map((y, j, a) => ({ r: y, titulo: `${p.tema || 'Pieza'}${x.etiqueta ? ' · opción ' + x.etiqueta : ''}${a.length > 1 ? ` · lámina ${j + 1} de ${a.length}` : ''}`, etiqueta: a.length > 1 ? String(j + 1) : x.etiqueta || '' })));
    setVisor({ items, i: Math.max(0, items.findIndex((x) => x.r.id === r.id)) });
  };

  return html`<${Cabecera} titulo="Revisar" sub=${todas.length ? `${todas.length} pieza${todas.length === 1 ? '' : 's'} esperando tu visto bueno` : 'Nada pendiente'} />
    ${todas.length > 0 && html`<div class="rv-barra">
      <div class="pl-marcas">${[['todas', 'Todos'], ...marcas.map((m) => [m.id, m.nombre, m])].map(([id, t, m]) => html`<button key=${id} type="button" class=${'cz-chip' + (filtro === id ? ' on' : '')} onClick=${() => setFiltro(id)}>${m && html`<${Logo} m=${m} />`}${t}</button>`)}</div>
      <label class="st-check"><input type="checkbox" checked=${lista.length > 0 && sel.length === lista.length} onChange=${(e) => setSel(e.target.checked ? lista.map((p) => p.id) : [])} /><span>Seleccionar todas</span></label>
      <label class="st-check" title="Al aprobar, la pieza queda como borrador en Metricool con su fecha y hora"><input type="checkbox" checked=${autoMc && mc.ok} disabled=${!mc.ok} onChange=${(e) => guardarPrefs(yo, { studioMcAlAprobar: e.target.checked })} /><span>Al aprobar, mandar a mi Metricool (borrador)</span></label>${!mc.ok && html`<a class="st-meta" href="#/studio/conexiones">${mc.t}</a>`}
      <button class="btn prim" disabled=${!sel.length} onClick=${aprobarSel}>${I('check')}Aprobar ${sel.length || ''} seleccionada${sel.length === 1 ? '' : 's'}</button>
    </div>`}
    ${enCambios.length > 0 && html`<section class="pt-panel rv-cambios" aria-live="polite"><h2 class="pt-h">En cambios <span class="num">${enCambios.length}</span></h2>${enCambios.map(({ p, e }) => html`<a key=${p.id} class="sr-fila" href=${'#/studio/pieza/' + p.id}><b>${p.tema || 'Sin tema'}</b><span class=${'sr-encargo' + (e.estado === 'error' ? ' error' : '')}>${e.estado === 'error' ? 'No se pudo: ' + e.error : e.estado === 'trabajando' ? e.paso || 'Claude está trabajando…' : puenteActivo(db) ? 'En fila para Claude…' : 'En fila: se hace cuando la Mac del puente esté prendida'}</span></a>`)}</section>`}
    ${lista.length ? html`<div class="rv-lista">${lista.map((p) => {
      const m = (db.studio_marcas || []).find((x) => x.id === p.marca);
      const par = parDe(p);
      const v = versionVigente(p);
      const hayNueva = v && (p.versiones || []).indexOf(par ? par[1] : v) < (p.versiones || []).length - 1;
      const rs = recsDe(v);
      const elegida = v?.id;
      return html`<article key=${p.id} class=${'pt-panel rv-tarj' + (sel.includes(p.id) ? ' sel' : '')}>
        <div class="rv-imgs">
          ${rs.length > 1 ? html`<div class="rv-carrusel">${par ? html`<${CarruselAB} key=${par[0].id} db=${db} p=${p} pareja=${par} elegir=${(x) => guardarStudio('studio_piezas', { ...p, elegida: x.id }, yo)} abrir=${(r, x) => verGrande(p, r, x)} />`
            : html`<${Carrusel} laminas=${rs} titulo=${p.tema || 'Carrusel'} abrir=${(r) => verGrande(p, r, v)} />`}</div>`
          : par ? par.map((x) => { const r = recsDe(x)[0]; const on = elegida === x.id; return html`<figure key=${x.id} class=${'rv-op' + (on ? ' on' : '')}>
              <button type="button" class="rv-img" onClick=${() => r && verGrande(p, r)} aria-label=${'Ver opción ' + x.etiqueta}>${r && html`<${ImgGrande} r=${r} />`}</button>
              <button type="button" class=${'rv-elegir' + (on ? ' on' : '')} onClick=${() => guardarStudio('studio_piezas', { ...p, elegida: x.id }, yo)}>${on ? html`${I('check')}Opción ${x.etiqueta}` : 'Elegir ' + x.etiqueta}${x.motor ? ' · ' + x.motor : ''}</button></figure>`; })
          : rs.length ? html`<figure class="rv-op on uno"><button type="button" class="rv-img" onClick=${() => verGrande(p, rs[0])}><${ImgGrande} r=${rs[0]} /></button></figure>`
          : html`<div class="rv-sin">${I('nota')}<span>Solo texto</span></div>`}
        </div>
        <div class="rv-txt">
          <p class="rv-cab"><input type="checkbox" aria-label="Seleccionar" checked=${sel.includes(p.id)} onChange=${(e) => setSel(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} />${m && html`<${Logo} m=${m} />`}<b>${m?.nombre}</b><span>${p.red} · ${fmtT(p.formato)} · ${fechaCorta(p.fecha)}${p.hora ? ' ' + p.hora : ''}</span></p>
          <h3>${p.tema || 'Sin tema'}</h3>
          ${v?.cambios && html`<p class="cz-sub">Ya con los cambios: ${v.cambios}</p>`}
          ${hayNueva && html`<p class="cz-aviso">Está elegida una versión anterior. <a href=${'#/studio/pieza/' + p.id}>Ver la más nueva</a></p>`}
          ${p.copy && html`<p class=${'rv-copy' + (abierto[p.id] ? ' todo' : '')}>${p.copy}</p>${p.copy.length > 280 && html`<button type="button" class="rv-mas" onClick=${() => setAbierto({ ...abierto, [p.id]: !abierto[p.id] })}>${abierto[p.id] ? 'Ver menos' : 'Ver todo el copy'}</button>`}`}
          ${/\[DATO|\[FECHA|\[FUENTE/.test(p.copy || '') && html`<p class="cz-aviso">El copy tiene marcas como [DATO] por completar.</p>`}
          ${m?.medico && html`<label class="st-check"><input type="checkbox" checked=${!!p.medicoOk} onChange=${(e) => guardarStudio('studio_piezas', { ...p, medicoOk: e.target.checked }, yo)} /><span>Visto bueno del médico</span></label>`}
          <textarea class="control" rows="2" placeholder="Comentario, o qué cambiar" value=${notas[p.id] || ''} onInput=${(e) => setNotas((x) => ({ ...x, [p.id]: e.target.value }))}></textarea>
          <div class="sr-acc"><button class="btn prim" onClick=${() => aprobar(p) && toast(sube(p) ? 'Aprobada · mandando a tu Metricool como borrador' : 'Aprobada')}>${I('check')}${sube(p) ? 'Aprobar y mandar' : 'Aprobar'}${par ? ' opción ' + ((p.versiones || []).find((x) => x.id === elegida)?.etiqueta || 'A') : ''}</button>
            <button class="btn" onClick=${() => cambios(p)}>Pedir cambios</button><a class="btn sr-sec" href=${'#/studio/pieza/' + p.id}>Abrir</a></div>
        </div>
      </article>`;
    })}</div>` : html`<section class="pt-panel rv-vacio">${I('check')}<p>${todas.length ? 'Nada de este cliente.' : 'No tienes piezas por revisar.'}</p><a class="btn" href="#/studio">Ir al inicio</a></section>`}
    ${visor !== null && html`<${Visor} items=${visor.items} inicio=${visor.i} cerrar=${() => setVisor(null)} />`}`;
}
