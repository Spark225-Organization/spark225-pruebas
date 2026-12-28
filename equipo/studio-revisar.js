// Spark Studio · Revisar (22 dic 2026, rediseño). Bandeja de aprobación: cada pieza con sus opciones A y B grandes,
// elegir una, aprobar o pedir cambios con comentario, y aprobar varias a la vez.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612281140';
import { guardarStudio, avisoStudio, mismaPersona, prefsDe, guardarPrefs } from './store.js?v=202612281140';
import { Cabecera, Logo } from './studio.js?v=202612281140';
import { porAprobarDe } from './studio-menu.js?v=202612281140';
import { FORMATOS, vaAMetricool, subirAMetricool, puenteActivo } from './studio-redes.js?v=202612281140';
import { ImgGrande, Visor } from './studio-galeria.js?v=202612281140';
import { fechaCorta } from './studio-crear2.js?v=202612281140';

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
  const recsDe = (v) => (v?.recursos || []).map((id) => (db.studio_recursos || []).find((r) => r.id === id)).filter((r) => r && (r.archivo?.mime || '').startsWith('image/'));
  const parDe = (p) => { const vs = p.versiones || []; const n = vs.length; return n >= 2 && vs[n - 1].etiqueta === 'B' && vs[n - 2].etiqueta === 'A' ? [vs[n - 2], vs[n - 1]] : null; };

  const autoMc = prefsDe(yo).studioAutoMc !== false;
  const aprobar = (p, silencioso) => {
    const m = (db.studio_marcas || []).find((x) => x.id === p.marca);
    if (m?.medico && !p.medicoOk) { if (!silencioso) toast('Falta el visto bueno del médico'); return false; }
    const par = parDe(p);
    const elegida = p.elegida || par?.[0]?.id;
    const n = (notas[p.id] || '').trim();
    const texto = (n ? 'Aprobó: ' + n : 'Aprobó') + (par ? ` (opción ${(p.versiones || []).find((v) => v.id === elegida)?.etiqueta || 'A'})` : '');
    guardarStudio('studio_piezas', { ...p, elegida, estado: 'aprobada', aprobo: yo, aprobada: new Date().toISOString(),
      comentarios: [...(p.comentarios || []), { quien: yo, cuando: new Date().toISOString(), texto, ...(n ? {} : { sistema: true }) }] }, yo);
    if (p.por && !mismaPersona(p.por, yo)) avisoStudio(p.por, `${nombreDe(db, yo)} aprobó «${p.tema || 'pieza'}».`, '#/studio/pieza/' + p.id);
    // 22 dic · aprobar = subir: queda como BORRADOR en Metricool con su fecha (ahí se revisa; nada se publica solo).
    if (autoMc && vaAMetricool(p) && !p.metricool) subirAMetricool({ ...p, elegida, estado: 'aprobada' }, db, yo);
    return true;
  };
  const cambios = (p) => {
    const n = (notas[p.id] || '').trim();
    if (!n) return toast('Escribe qué cambiar');
    guardarStudio('studio_piezas', { ...p, estado: 'cambios', comentarios: [...(p.comentarios || []), { quien: yo, cuando: new Date().toISOString(), texto: n, cambios: true }] }, yo);
    if (p.por && !mismaPersona(p.por, yo)) avisoStudio(p.por, `${nombreDe(db, yo)} pidió cambios en «${p.tema || 'pieza'}»: ${n.slice(0, 80)}`, '#/studio/pieza/' + p.id);
    setNotas((x) => ({ ...x, [p.id]: '' })); toast('Cambios pedidos');
  };
  const aprobarSel = () => {
    const ok = lista.filter((p) => sel.includes(p.id)).filter((p) => aprobar(p, true)).length;
    const no = sel.length - ok;
    setSel([]); toast(`${ok} aprobada${ok === 1 ? '' : 's'}` + (no ? ` · ${no} sin visto bueno del médico` : ''));
  };
  const items = lista.flatMap((p) => { const par = parDe(p); return (par || [(p.versiones || []).slice(-1)[0]]).filter(Boolean).flatMap((v) => recsDe(v).map((r, j, a) => ({ r, titulo: `${p.tema || 'Pieza'}${v.etiqueta ? ' · opción ' + v.etiqueta : ''}${a.length > 1 ? ' · lámina ' + (j + 1) : ''}`, etiqueta: v.etiqueta || '' }))); });
  const verGrande = (r) => setVisor(Math.max(0, items.findIndex((x) => x.r.id === r.id)));

  return html`<${Cabecera} titulo="Revisar" sub=${todas.length ? `${todas.length} pieza${todas.length === 1 ? '' : 's'} esperando tu visto bueno` : 'Nada pendiente'} />
    ${todas.length > 0 && html`<div class="rv-barra">
      <div class="pl-marcas">${[['todas', 'Todos'], ...marcas.map((m) => [m.id, m.nombre, m])].map(([id, t, m]) => html`<button key=${id} type="button" class=${'cz-chip' + (filtro === id ? ' on' : '')} onClick=${() => setFiltro(id)}>${m && html`<${Logo} m=${m} />`}${t}</button>`)}</div>
      <label class="st-check"><input type="checkbox" checked=${lista.length > 0 && sel.length === lista.length} onChange=${(e) => setSel(e.target.checked ? lista.map((p) => p.id) : [])} /><span>Seleccionar todas</span></label>
      <label class="st-check" title="Al aprobar, la pieza queda como borrador en Metricool con su fecha y hora"><input type="checkbox" checked=${autoMc} onChange=${(e) => guardarPrefs(yo, { studioAutoMc: e.target.checked })} /><span>Al aprobar, subir a Metricool (borrador)</span></label>
      <button class="btn prim" disabled=${!sel.length} onClick=${aprobarSel}>${I('check')}Aprobar ${sel.length || ''} seleccionada${sel.length === 1 ? '' : 's'}</button>
    </div>`}
    ${lista.length ? html`<div class="rv-lista">${lista.map((p) => {
      const m = (db.studio_marcas || []).find((x) => x.id === p.marca);
      const par = parDe(p);
      const v = (p.versiones || []).slice(-1)[0];
      const rs = recsDe(v);
      const elegida = p.elegida || par?.[0]?.id;
      return html`<article key=${p.id} class=${'pt-panel rv-tarj' + (sel.includes(p.id) ? ' sel' : '')}>
        <div class="rv-imgs">
          ${par ? par.map((x) => { const r = recsDe(x)[0]; const on = elegida === x.id; return html`<figure key=${x.id} class=${'rv-op' + (on ? ' on' : '')}>
              <button type="button" class="rv-img" onClick=${() => r && verGrande(r)} aria-label=${'Ver opción ' + x.etiqueta}>${r && html`<${ImgGrande} r=${r} />`}${recsDe(x).length > 1 && html`<em>${recsDe(x).length} láminas</em>`}</button>
              <button type="button" class=${'rv-elegir' + (on ? ' on' : '')} onClick=${() => guardarStudio('studio_piezas', { ...p, elegida: x.id }, yo)}>${on ? html`${I('check')}Opción ${x.etiqueta}` : 'Elegir ' + x.etiqueta}${x.motor ? ' · ' + x.motor : ''}</button></figure>`; })
          : rs.length ? html`<figure class="rv-op on uno"><button type="button" class="rv-img" onClick=${() => verGrande(rs[0])}><${ImgGrande} r=${rs[0]} />${rs.length > 1 && html`<em>${rs.length} láminas</em>`}</button></figure>`
          : html`<div class="rv-sin">${I('nota')}<span>Solo texto</span></div>`}
        </div>
        <div class="rv-txt">
          <p class="rv-cab"><input type="checkbox" aria-label="Seleccionar" checked=${sel.includes(p.id)} onChange=${(e) => setSel(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} />${m && html`<${Logo} m=${m} />`}<b>${m?.nombre}</b><span>${p.red} · ${fmtT(p.formato)} · ${fechaCorta(p.fecha)}${p.hora ? ' ' + p.hora : ''}</span></p>
          <h3>${p.tema || 'Sin tema'}</h3>
          ${p.copy && html`<p class=${'rv-copy' + (abierto[p.id] ? ' todo' : '')}>${p.copy}</p>${p.copy.length > 280 && html`<button type="button" class="rv-mas" onClick=${() => setAbierto({ ...abierto, [p.id]: !abierto[p.id] })}>${abierto[p.id] ? 'Ver menos' : 'Ver todo el copy'}</button>`}`}
          ${/\[DATO|\[FECHA|\[FUENTE/.test(p.copy || '') && html`<p class="cz-aviso">El copy tiene marcas como [DATO] por completar.</p>`}
          ${m?.medico && html`<label class="st-check"><input type="checkbox" checked=${!!p.medicoOk} onChange=${(e) => guardarStudio('studio_piezas', { ...p, medicoOk: e.target.checked }, yo)} /><span>Visto bueno del médico</span></label>`}
          <textarea class="control" rows="2" placeholder="Comentario, o qué cambiar" value=${notas[p.id] || ''} onInput=${(e) => setNotas((x) => ({ ...x, [p.id]: e.target.value }))}></textarea>
          <div class="sr-acc"><button class="btn prim" onClick=${() => aprobar(p) && toast(autoMc && vaAMetricool(p) ? (puenteActivo(db) ? 'Aprobada · subiendo a Metricool como borrador' : 'Aprobada · se sube a Metricool cuando el puente esté prendido') : 'Aprobada')}>${I('check')}${autoMc && vaAMetricool(p) ? 'Aprobar y subir' : 'Aprobar'}${par ? ' opción ' + ((p.versiones || []).find((x) => x.id === elegida)?.etiqueta || 'A') : ''}</button>
            <button class="btn" onClick=${() => cambios(p)}>Pedir cambios</button><a class="btn sr-sec" href=${'#/studio/pieza/' + p.id}>Abrir</a></div>
        </div>
      </article>`;
    })}</div>` : html`<section class="pt-panel rv-vacio">${I('check')}<p>${todas.length ? 'Nada de este cliente.' : 'No tienes piezas por revisar.'}</p><a class="btn" href="#/studio">Ir al inicio</a></section>`}
    ${visor !== null && items.length > 0 && html`<${Visor} items=${items} inicio=${visor} cerrar=${() => setVisor(null)} />`}`;
}
