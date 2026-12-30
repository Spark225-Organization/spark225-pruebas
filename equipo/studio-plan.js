// Spark Studio · Plan (22 dic 2026, rediseño). Reemplaza la parrilla mensual: tablero de la semana (una columna por día),
// piezas en miniatura que se arrastran de día, bandeja «Sin fecha», panel lateral de la pieza y «Planear con Claude»,
// que pregunta cliente, periodo, mezcla, redes y temas, y acomoda todo.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';
import { guardarStudio, prefsDe, guardarPrefs } from './store.js?v=202612301600';
import { Cabecera, Logo, marcasDe } from './studio.js?v=202612301600';
import { FORMATOS, ESTADOS, promptPieza, puenteActivo } from './studio-redes.js?v=202612301600';
import { ImgGrande, Carrusel, CarruselAB } from './studio-galeria.js?v=202612301600';
import { versionVigente, parejaDe, laminasDe } from './studio-menu.js?v=202612301600';
import { fechaCorta } from './studio-crear2.js?v=202612301600';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const lunes = (f) => { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
const mas = (f, n) => { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const fmtT = (id) => (FORMATOS.find((f) => f.id === id) || {}).t || id;
const estadoT = (id) => ESTADOS.find((e) => e.id === id)?.t || id;
const VISUALES = ['post45', 'post11', 'carrusel', 'story', 'horizontal', 'infografia'];
const ultima = versionVigente;
const portada = (db, p) => { const v = ultima(p); return v && (db.studio_recursos || []).find((r) => r.id === v.recursos?.[0]); };
const ICO = (f) => (FORMATOS.find((x) => x.id === f)?.video ? 'video' : ['blog', 'landing', 'meta', 'google'].includes(f) ? 'documento' : f === 'texto' ? 'nota' : 'diseno');

function Tarjeta({ p, m, db, abrir, arrastrar }) {
  const r = portada(db, p);
  return html`<button type="button" class=${'pl-tarj' + (r?.miniatura ? ' con-img' : '')} data-e=${p.estado} draggable="true" onDragStart=${(e) => { e.dataTransfer.setData('text/plain', p.id); arrastrar(p.id); }} onDragEnd=${() => arrastrar(null)} onClick=${() => abrir(p.id)}>
    ${r?.miniatura && html`<span class="pl-tarj-img"><img src=${r.miniatura} alt="" loading="lazy" />${(p.versiones || []).some((v) => v.etiqueta === 'B') && html`<em>A·B</em>`}</span>`}
    <span class="pl-tarj-cab">${m && html`<${Logo} m=${m} />`}${I(ICO(p.formato))}<small>${p.red}${p.hora ? ' · ' + p.hora : ''}</small></span>
    <b>${p.tema || 'Sin tema'}</b><span class="sr-estado" data-e=${p.estado}>${estadoT(p.estado)}</span>
  </button>`;
}

export function Plan({ marcaId, ctx }) {
  const { db, yo, toast } = ctx;
  const marcas = marcasDe(db).filter((m) => !m.archivada);
  const pref = prefsDe(yo).studioPlanMarca;
  const [filtro, setFiltroL] = useState(marcaId && marcas.some((m) => m.id === marcaId) ? marcaId : pref && marcas.some((m) => m.id === pref) ? pref : 'todas');
  const [sem, setSem] = useState(lunes(iso(new Date())));
  const [vista, setVista] = useState('semana');
  const [abierta, setAbierta] = useState(null);
  const [arr, setArr] = useState(null);
  const [sobre, setSobre] = useState(null);
  const [planear, setPlanear] = useState(false);
  const setFiltro = (v) => { setFiltroL(v); guardarPrefs(yo, { studioPlanMarca: v }); };
  const marcaDe = (id) => marcas.find((m) => m.id === id);
  const todas = (db.studio_piezas || []).filter((p) => (filtro === 'todas' || p.marca === filtro) && marcaDe(p.marca));
  const hoy = iso(new Date());
  const dias = Array.from({ length: 7 }, (_, i) => mas(sem, i));
  const sinFecha = todas.filter((p) => !p.fecha && !['aprobada', 'programada'].includes(p.estado));
  const deDia = (f) => todas.filter((p) => p.fecha === f).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
  const enSemana = todas.filter((p) => p.fecha >= dias[0] && p.fecha <= dias[6]);
  const ideasVisuales = enSemana.filter((p) => p.estado === 'idea' && VISUALES.includes(p.formato));
  const mover = (id, fecha) => {
    const p = todas.find((x) => x.id === id); if (!p || p.fecha === fecha) return;
    guardarStudio('studio_piezas', { ...p, fecha }, yo);
    toast(fecha ? `Movida al ${fechaCorta(fecha)}` : 'Quitada del calendario');
  };
  const soltar = (fecha) => (e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain') || arr; setSobre(null); if (id) mover(id, fecha); };
  const zona = (fecha) => ({ onDragOver: (e) => { e.preventDefault(); setSobre(fecha ?? 'sin'); }, onDragLeave: () => setSobre(null), onDrop: soltar(fecha) });
  const nuevaEn = (f) => { location.hash = `#/studio/crear/${filtro === 'todas' ? '_' : filtro}/fecha-${f}`; };
  const disenarTodas = () => {
    ideasVisuales.forEach((p) => {
      const m = marcaDe(p.marca);
      guardarStudio('studio_encargos', { tipo: 'pieza', pieza: p.id, marca: p.marca, prompt: promptPieza(p, m, db, 'Claude'), indicaciones: '', estado: 'pendiente', foto: p.foto }, yo);
      guardarStudio('studio_piezas', { ...p, motor: 'Claude', estado: 'produccion' }, yo);
    });
    toast(`${ideasVisuales.length} piezas a Claude: llegan con opciones A y B`);
  };
  const encPlan = (db.studio_encargos || []).filter((e) => e.tipo === 'parrilla' && (filtro === 'todas' || e.marca === filtro)).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))[0];
  const planEnCurso = encPlan && ['pendiente', 'trabajando'].includes(encPlan.estado);
  const [y, mm, dd] = sem.split('-').map(Number);
  const tituloSem = `${dd} ${MESES[mm - 1].slice(0, 3)} – ${Number(dias[6].slice(8))} ${MESES[Number(dias[6].slice(5, 7)) - 1].slice(0, 3)} ${dias[6].slice(0, 4)}`;
  // Vista de mes: cuadrícula compacta; un clic en un día abre su semana.
  const mes = sem.slice(0, 7);
  const primero = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)) - 1, 1);
  const iniMes = lunes(iso(primero));
  const celdas = Array.from({ length: 42 }, (_, i) => mas(iniMes, i)).filter((f, i, a) => i < 35 || a[35].slice(0, 7) === mes);
  const cuenta = ESTADOS.map((e) => [e, enSemana.filter((p) => p.estado === e.id).length]).filter(([, n]) => n);

  return html`<${Cabecera} titulo="Plan" sub="Arrastra las piezas entre días; toca una para verla">
      <button class="btn" onClick=${() => setPlanear(true)} disabled=${planEnCurso}>${I('chat')}${planEnCurso ? 'Claude está planeando…' : 'Planear con Claude'}</button>
      <a class="btn prim" href=${`#/studio/crear/${filtro === 'todas' ? '' : filtro}`}>${I('mas')}Crear</a><//>
    ${planEnCurso && html`<p class="sr-encargo"><i></i>${encPlan.estado === 'trabajando' ? 'Claude acomoda el plan…' : puenteActivo(db) ? 'En fila para Claude…' : 'En fila: el puente está apagado'}</p>`}
    ${encPlan?.estado === 'error' && html`<p class="sr-encargo error">Claude no pudo con el plan: ${encPlan.error}</p>`}
    <div class="pl-barra">
      <div class="pl-marcas">${chipM(filtro === 'todas', 'Todos', () => setFiltro('todas'))}${marcas.map((m) => chipM(filtro === m.id, html`<${Logo} m=${m} />${m.nombre}`, () => setFiltro(m.id)))}</div>
      <div class="pl-nav">
        <button class="icon-btn" aria-label="Anterior" onClick=${() => setSem(vista === 'mes' ? lunes(iso(new Date(primero.getFullYear(), primero.getMonth() - 1, 15))) : mas(sem, -7))}>${I('adelante', 'rot-180')}</button>
        <b>${vista === 'mes' ? MESES[primero.getMonth()] + ' ' + primero.getFullYear() : tituloSem}</b>
        <button class="icon-btn" aria-label="Siguiente" onClick=${() => setSem(vista === 'mes' ? lunes(iso(new Date(primero.getFullYear(), primero.getMonth() + 1, 15))) : mas(sem, 7))}>${I('adelante')}</button>
        <button class="btn sr-sec" onClick=${() => setSem(lunes(hoy))}>Hoy</button>
        <div class="segmentado" role="group">${[['semana', 'Semana'], ['mes', 'Mes']].map(([k, t]) => html`<button key=${k} aria-pressed=${vista === k} onClick=${() => setVista(k)}>${t}</button>`)}</div>
      </div>
    </div>
    ${vista === 'semana' && html`<div class="pl-resumen"><span>${enSemana.length} pieza${enSemana.length === 1 ? '' : 's'} esta semana</span>${cuenta.map(([e, n]) => html`<span key=${e.id} class="sr-estado" data-e=${e.id}>${n} ${e.t.toLowerCase()}</span>`)}
      ${ideasVisuales.length > 0 && html`<button class="btn" onClick=${disenarTodas}>${I('diseno')}Diseñar las ${ideasVisuales.length} ideas con Claude</button>`}</div>`}

    ${vista === 'semana' ? html`<div class="pl-semana">${dias.map((f, i) => html`<div key=${f} class=${'pl-dia' + (f === hoy ? ' hoy' : '') + (f < hoy ? ' pasado' : '') + (sobre === f ? ' sobre' : '') + (i > 4 ? ' finde' : '')} ...${zona(f)}>
        <p class="pl-dia-t"><b>${DIAS[i]}</b><span>${Number(f.slice(8))}</span></p>
        <div class="pl-dia-lista">${deDia(f).map((p) => html`<${Tarjeta} key=${p.id} p=${p} m=${marcaDe(p.marca)} db=${db} abrir=${setAbierta} arrastrar=${setArr} />`)}</div>
        <button class="pl-mas" onClick=${() => nuevaEn(f)} aria-label=${'Crear el ' + fechaCorta(f)}>${I('mas')}<span>Crear</span></button>
      </div>`)}</div>`
    : html`<div class="pl-mes">${DIAS.map((x) => html`<span key=${x} class="pl-mes-n">${x}</span>`)}${celdas.map((f) => { const ps = deDia(f); return html`<button key=${f} type="button" class=${'pl-mes-d' + (f.slice(0, 7) !== mes ? ' fuera' : '') + (f === hoy ? ' hoy' : '') + (sobre === f ? ' sobre' : '')} ...${zona(f)} onClick=${() => { setSem(lunes(f)); setVista('semana'); }}>
        <span>${Number(f.slice(8))}</span>${ps.slice(0, 4).map((p) => html`<i key=${p.id} data-e=${p.estado} title=${p.tema}>${p.tema || 'Sin tema'}</i>`)}${ps.length > 4 && html`<em>+${ps.length - 4}</em>`}</button>`; })}</div>`}

    <section class=${'pt-panel pl-sin' + (sobre === 'sin' ? ' sobre' : '')} ...${zona(null)}>
      <h2 class="pt-h">Sin fecha <span class="num">${sinFecha.length}</span><small class="pl-ayuda">Arrastra aquí para quitarle la fecha, o de aquí a un día</small></h2>
      ${sinFecha.length ? html`<div class="pl-sin-lista">${sinFecha.map((p) => html`<${Tarjeta} key=${p.id} p=${p} m=${marcaDe(p.marca)} db=${db} abrir=${setAbierta} arrastrar=${setArr} />`)}</div>` : html`<p class="pt-vacio">Todo tiene fecha.</p>`}
    </section>
    ${abierta && html`<${Panel} id=${abierta} db=${db} yo=${yo} toast=${toast} cerrar=${() => setAbierta(null)} />`}
    ${planear && html`<${Planear} db=${db} yo=${yo} toast=${toast} marcaIni=${filtro === 'todas' ? null : filtro} cerrar=${() => setPlanear(false)} />`}`;
}
const chipM = (on, txt, al) => html`<button type="button" class=${'cz-chip' + (on ? ' on' : '')} aria-pressed=${on} onClick=${al}>${txt}</button>`;

// ---------- Panel lateral de una pieza ----------
function Panel({ id, db, yo, toast, cerrar }) {
  const p = (db.studio_piezas || []).find((x) => x.id === id);
  const m = p && (db.studio_marcas || []).find((x) => x.id === p.marca);
  if (!p || !m) return null;
  const vig = versionVigente(p);
  const ab = parejaDe(p, vig);
  const carrusel = p.formato === 'carrusel' && laminasDe(db, vig).length > 1;
  const rec = (v) => v && (db.studio_recursos || []).find((r) => r.id === v.recursos?.[0]);
  const cambiar = (c) => guardarStudio('studio_piezas', { ...p, ...c }, yo);
  const disenar = () => {
    guardarStudio('studio_encargos', { tipo: 'pieza', pieza: p.id, marca: m.id, prompt: promptPieza(p, m, db, 'Claude'), indicaciones: '', estado: 'pendiente', foto: p.foto }, yo);
    cambiar({ motor: 'Claude', estado: 'produccion' }); toast('Claude la está diseñando');
  };
  return html`<div class="pl-velo" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <aside class="pl-panel" role="dialog" aria-label=${p.tema || 'Pieza'}>
      <div class="pl-panel-cab"><${Logo} m=${m} /><b>${m.nombre}</b><button class="gv-x oscuro" aria-label="Cerrar" onClick=${cerrar}>×</button></div>
      ${carrusel ? (ab ? html`<${CarruselAB} db=${db} p=${p} pareja=${ab} elegir=${(v) => cambiar({ elegida: v.id })} />` : html`<${Carrusel} laminas=${laminasDe(db, vig)} titulo=${p.tema || 'Carrusel'} />`)
        : ab ? html`<div class="pl-ab">${ab.map((v) => { const r = rec(v); return html`<button key=${v.id} type="button" class=${p.elegida === v.id ? 'on' : ''} onClick=${() => cambiar({ elegida: v.id })}>${r && html`<${ImgGrande} r=${r} />`}<span>Opción ${v.etiqueta}${p.elegida === v.id ? ' · elegida' : ''}</span></button>`; })}</div>`
        : rec(ultima(p)) ? html`<div class="pl-img"><${ImgGrande} r=${rec(ultima(p))} /></div>` : html`<div class="pl-img vacio">${I(ICO(p.formato))}<span>${p.estado === 'produccion' ? 'Claude la está haciendo…' : 'Aún sin diseño'}</span></div>`}
      <h3>${p.tema || 'Sin tema'}</h3>
      <p class="pl-meta"><span class="sr-estado" data-e=${p.estado}>${estadoT(p.estado)}</span>${p.red} · ${fmtT(p.formato)}${p.detalles?.laminas ? ` · ${p.detalles.laminas} láminas` : ''}</p>
      <div class="pl-fecha"><input class="control" type="date" value=${p.fecha || ''} onChange=${(e) => cambiar({ fecha: e.target.value || null })} /><input class="control" type="time" value=${p.hora || '10:00'} onChange=${(e) => cambiar({ hora: e.target.value })} />
        ${p.fecha && html`<button class="btn sr-sec" onClick=${() => cambiar({ fecha: null })}>Sin fecha</button>`}</div>
      ${p.brief && html`<p class="pl-brief">${p.brief}</p>`}
      ${p.copy && html`<p class="pl-copy">${p.copy}</p>`}
      <div class="pl-acc">
        <a class="btn prim" href=${'#/studio/pieza/' + p.id}>Abrir completa</a>
        ${p.estado === 'idea' && VISUALES.includes(p.formato) && html`<button class="btn" onClick=${disenar}>${I('diseno')}Diseñar con Claude</button>`}
        ${p.estado === 'revision' && html`<a class="btn" href="#/studio/revisar">${I('check')}Revisar</a>`}
      </div>
    </aside></div>`;
}

// ---------- Planear con Claude: preguntas una por una ----------
const MEZCLA = [['post45', 'Visuales'], ['carrusel', 'Carruseles'], ['story', 'Stories'], ['reel', 'Reels'], ['blog', 'Blogs'], ['texto', 'Solo texto']];
function periodo(k) {
  const hoy = iso(new Date()); const lu = lunes(hoy);
  if (k === 'esta') return [hoy, mas(lu, 6)];
  if (k === 'proxima') return [mas(lu, 7), mas(lu, 13)];
  if (k === 'dos') return [mas(lu, 7), mas(lu, 20)];
  const d = new Date(); const ini = k === 'mes' ? hoy : iso(new Date(d.getFullYear(), d.getMonth() + 1, 1));
  const ref = new Date(ini + 'T12:00'); return [ini, iso(new Date(ref.getFullYear(), ref.getMonth() + 1, 0))];
}
const PERIODOS = [['esta', 'Lo que queda de esta semana'], ['proxima', 'La próxima semana'], ['dos', 'Las próximas 2 semanas'], ['mes', 'Lo que queda del mes'], ['sig', 'El mes que entra']];

function Planear({ db, yo, toast, marcaIni, cerrar }) {
  const marcas = marcasDe(db).filter((m) => !m.archivada);
  const [paso, setPaso] = useState(marcaIni ? 1 : 0);
  const [d, setD] = useState({ marca: marcaIni, per: 'proxima', mezcla: { post45: 2, carrusel: 1, story: 0, reel: 1, blog: 0, texto: 0 }, redes: [], temas: '', evitar: '', disenar: true });
  const cd = (c) => setD((x) => ({ ...x, ...c }));
  const m = marcas.find((x) => x.id === d.marca);
  const redesM = [...new Set((m?.perfiles || []).map((x) => x.red).filter((r) => r && !['WhatsApp', 'Sitio web'].includes(r)))];
  const redes = redesM.length ? redesM : ['LinkedIn', 'Instagram', 'Facebook'];
  const total = Object.values(d.mezcla).reduce((s, n) => s + n, 0);
  const [desde, hasta] = periodo(d.per);
  const pasos = ['Cliente', 'Periodo', 'Mezcla', 'Redes', 'Temas', 'Claude'];
  const enviar = () => {
    if (!m) return toast('Elige el cliente');
    if (!total) return toast('Elige al menos una pieza');
    const rs = d.redes.length ? d.redes : redes;
    guardarStudio('studio_encargos', { tipo: 'parrilla', marca: m.id, mes: desde.slice(0, 7), desde, hasta, mezcla: d.mezcla, cuantas: total, redes: rs, indicaciones: d.temas.trim(), evitar: d.evitar.trim(), disenar: d.disenar, estado: 'pendiente' }, yo);
    toast(puenteActivo(db) ? `Claude planea ${total} piezas (1–2 min)` : 'En fila: el puente está apagado');
    cerrar();
  };
  const sig = () => setPaso((x) => Math.min(5, x + 1));
  const stepper = (k, t) => html`<div key=${k} class="pq-mez"><span>${t}</span><button type="button" class="icon-btn" aria-label=${'Menos ' + t} onClick=${() => cd({ mezcla: { ...d.mezcla, [k]: Math.max(0, d.mezcla[k] - 1) } })}>−</button><b>${d.mezcla[k]}</b><button type="button" class="icon-btn" aria-label=${'Más ' + t} onClick=${() => cd({ mezcla: { ...d.mezcla, [k]: Math.min(20, d.mezcla[k] + 1) } })}>+</button></div>`;
  return html`<div class="st-velo" onClick=${(e) => e.target === e.currentTarget && cerrar()}>
    <div class="pt-panel pq" role="dialog" aria-label="Planear con Claude">
      <div class="pq-cab"><b>${I('chat')}Planear con Claude</b><button class="gv-x oscuro" aria-label="Cerrar" onClick=${cerrar}>×</button></div>
      <ol class="pq-pasos">${pasos.map((t, i) => html`<li key=${t} class=${i === paso ? 'on' : i < paso ? 'hecho' : ''}><button type="button" disabled=${i > paso && !m} onClick=${() => setPaso(i)}>${t}</button></li>`)}</ol>
      <div class="pq-cuerpo">
        ${paso === 0 && html`<h3>¿Para qué cliente planeamos?</h3><div class="cz-marcas">${marcas.map((x) => html`<button key=${x.id} type="button" class=${'cz-marca' + (x.id === d.marca ? ' on' : '')} onClick=${() => { cd({ marca: x.id, redes: [] }); sig(); }}><${Logo} m=${x} /><span>${x.nombre}</span></button>`)}</div>`}
        ${paso === 1 && html`<h3>¿Qué periodo?</h3><div class="pq-ops">${PERIODOS.map(([k, t]) => html`<button key=${k} type="button" class=${'pq-op' + (d.per === k ? ' on' : '')} onClick=${() => { cd({ per: k }); sig(); }}><b>${t}</b><small>${fechaCorta(periodo(k)[0])} a ${fechaCorta(periodo(k)[1])}</small></button>`)}</div>`}
        ${paso === 2 && html`<h3>¿Cuántas piezas de cada tipo?</h3><div class="pq-mezs">${MEZCLA.map(([k, t]) => stepper(k, t))}</div><p class="cz-sub">Total: <b>${total}</b> piezas del ${fechaCorta(desde)} al ${fechaCorta(hasta)}. Los carruseles salen de 4 a 10 láminas según el tema.</p>`}
        ${paso === 3 && html`<h3>¿En qué redes?</h3><div class="cz-chips">${redes.map((r) => chipM(d.redes.includes(r), r, () => cd({ redes: d.redes.includes(r) ? d.redes.filter((x) => x !== r) : [...d.redes, r] })))}</div><p class="cz-sub">${d.redes.length ? '' : 'Sin elegir: Claude las reparte en todas sus redes.'}</p>`}
        ${paso === 4 && html`<h3>¿Algo importante en este periodo?</h3>
          <textarea class="control" rows="3" placeholder="Campañas, lanzamientos, fechas clave, temas que sí o sí van, artículos a promover…" value=${d.temas} onInput=${(e) => cd({ temas: e.target.value })}></textarea>
          <textarea class="control" rows="2" placeholder="Algo que evitar (opcional)" value=${d.evitar} onInput=${(e) => cd({ evitar: e.target.value })}></textarea>`}
        ${paso === 5 && html`<h3>¿Qué hace Claude?</h3><div class="pq-ops">
          <button type="button" class=${'pq-op' + (d.disenar ? ' on' : '')} onClick=${() => cd({ disenar: true })}><b>Planear y diseñar los visuales</b><small>Temas, copy y fechas; además diseña cada visual y carrusel en 2 opciones (A y B). Los reels y blogs quedan como idea.</small></button>
          <button type="button" class=${'pq-op' + (!d.disenar ? ' on' : '')} onClick=${() => cd({ disenar: false })}><b>Solo planear</b><small>Temas, copy y fechas como ideas; tú decides cuáles mandar a diseñar.</small></button></div>
          <p class="pq-res">${m && html`<${Logo} m=${m} />`}<span><b>${m?.nombre}</b> · ${total} piezas · ${fechaCorta(desde)} a ${fechaCorta(hasta)} · ${(d.redes.length ? d.redes : redes).join(', ')}</span></p>`}
      </div>
      <div class="pq-pie">${paso > 0 && html`<button class="btn sr-sec" onClick=${() => setPaso(paso - 1)}>Atrás</button>`}
        ${paso < 5 ? html`<button class="btn prim" disabled=${!m} onClick=${sig}>Siguiente${I('adelante')}</button>` : html`<button class="btn prim" onClick=${enviar}>${I('enviar')}Planear ${total} piezas</button>`}</div>
    </div></div>`;
}
