// Inicio personalizable: cada persona agrega, quita y reordena sus widgets.
import { html, useState, useEffect, useRef } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { WIDGETS, CAPACIDAD_SEMANA, sumarDias } from './datos.js?v=202612111100';
import { alternarFoco, vigentes, participa, estatusVisible, horasEstimadas, layoutDe, guardarLayout, personalDe, guardarPersonal, visiblePara, historialGlobal, marcarCorreo, correoAActividad, sinLeerChat, prefsDe, guardarPrefs, simularTranscripcion, ponerCorreos, minutaDeCorreo, crear, nuevaVacia, enFiltroInicio, avisoImportante, completarAsistentes, mismaPersona, acuerdoPendiente, minutaDuplicada } from './store.js?v=202612111100';
import { I, Avatar, fechaRelativa, diasEntre, minutos, hhmm, duracion, haceCuanto } from './ui.js?v=202612111100';
import { hoyISO } from './datos.js?v=202612111100';
import { iniciarArrastre, useArrastre } from './arrastre.js?v=202612111100';
import { correosRecientes, leerTranscripcion, agendaDeHoy, juntasPorAceptar, asistentesDeJunta } from './google.js?v=202612111100';
import { googleConectado as tokenGoogle, entrarConGoogle } from './nube.js?v=202612111100';

const uid = () => Math.random().toString(36).slice(2, 8);

export function Widgets({ ctx, persona, editable, hoy, ancho }) {
  const [editando, setEditando] = useState(false);
  const arr = useArrastre();
  const lista = layoutDe(persona).filter((w) => w.tipo !== 'cliente' || ctx.db.clientes.some((c) => c.id === w.cliente));
  const quitar = (id) => guardarLayout(persona, lista.filter((w) => w.id !== id));
  const reordenar = (id, antesDe) => {
    if (id === antesDe) return;
    const w = lista.find((x) => x.id === id);
    const resto = lista.filter((x) => x.id !== id);
    const i = antesDe ? resto.findIndex((x) => x.id === antesDe) : resto.length;
    resto.splice(i < 0 ? resto.length : i, 0, w);
    guardarLayout(persona, resto);
  };
  const agregar = (w) => { guardarLayout(persona, [...layoutDe(persona), { id: 'w' + uid(), ...w }]); ctx.toast('Agregado'); };

  const suyas = vigentes().filter((a) => participa(a, persona) && visiblePara(a, ctx.yo) && enFiltroInicio(a, ctx.yo));
  const datos = { ctx, persona, hoy, suyas, editable };
  // Para que el Inicio no se vea saturado: los primeros 4 a la vista y el resto con «Ver más» (se recuerda).
  const MAX = 4;
  const todos = editando || !editable || prefsDe(ctx.yo).widgetsTodos;
  const vistos = todos ? lista : lista.slice(0, MAX);

  return html`
    <aside class=${'widgets' + (editando ? ' editando' : '') + (ancho ? ' ancho' : '')} aria-label="Widgets" data-tour="widgets">
      ${editable && html`<div class="w-barra">
        <button class=${'btn ' + (editando ? 'prim' : 'fantasma')} onClick=${() => setEditando(!editando)} aria-pressed=${editando} aria-label=${editando ? 'Terminar de editar' : 'Editar widgets'} title="Editar widgets">${editando ? 'Listo' : I('ajustes')}</button>
      </div>`}
      ${vistos.map((w) => {
        const def = WIDGETS.find((x) => x.tipo === w.tipo);
        const sobre = arr?.destino?.tipo === 'widget' && arr.destino.wid === w.id && arr.datos.widget !== w.id;
        return html`
          <div key=${w.id} class=${`w-celda t-${def?.tam || 's'}` + (sobre ? ' sobre' : '') + (arr?.datos?.widget === w.id ? ' fantasma' : '')}
            data-drop="widget" data-wid=${w.id}
            onPointerDown=${editando ? (e) => iniciarArrastre(e, { datos: { widget: w.id }, etiqueta: def?.nombre, alSoltar: (d) => {
              if (d.tipo === 'widget') reordenar(w.id, d.wid);
              if (d.tipo === 'papelera') quitar(w.id);
            } }) : null}>
            ${editando && html`<button class="w-quitar" aria-label=${`Quitar ${def?.nombre}`} onPointerDown=${(e) => e.stopPropagation()} onClick=${() => quitar(w.id)}>${I('menos')}</button>`}
            <${Widget} w=${w} ...${datos} />
          </div>`;
      })}
      ${editable && !editando && lista.length > MAX && html`<button class="w-mas" onClick=${() => guardarPrefs(ctx.yo, { widgetsTodos: !prefsDe(ctx.yo).widgetsTodos })} aria-expanded=${!!todos}>${todos ? 'Ver menos widgets' : `Ver ${lista.length - MAX} widgets más`}</button>`}
      ${editando && html`<button class="w-celda t-s w-agregar" onClick=${() => ctx.abrirGaleria(agregar)} aria-label="Agregar widget">${I('mas')}</button>`}
    </aside>`;
}

function Widget(props) {
  const t = props.w.tipo;
  if (t === 'foco') return html`<${WFoco} ...${props} />`;
  if (t === 'cliente') return html`<${WCliente} ...${props} />`;
  if (t === 'esperando') return html`<${WEsperando} ...${props} />`;
  if (t === 'carga') return html`<${WCarga} ...${props} />`;
  if (t === 'sigue') return html`<${WSigue} ...${props} />`;
  if (t === 'archivos') return html`<${WArchivos} ...${props} />`;
  if (t === 'personal') return html`<${WPersonal} ...${props} />`;
  if (t === 'nota') return html`<${WNota} ...${props} />`;
  if (t === 'proxima') return html`<${WProxima} ...${props} />`;
  if (t === 'jornada') return html`<${WJornada} ...${props} />`;
  if (t === 'cumplimiento') return html`<${WCumplimiento} ...${props} />`;
  if (t === 'facturas') return html`<${WFacturas} ...${props} />`;
  if (t === 'correo') return props.ctx.enNube ? html`<${WCorreoReal} ...${props} />` : html`<${WCorreo} ...${props} />`;
  if (t === 'agenda') return html`<${WAgenda} ...${props} />`;
  if (t === 'minutas') return html`<${WMinutas} ...${props} />`;
  if (t === 'chat') return html`<${WChat} ...${props} />`;
  if (t === 'clientes') return html`<${WClientes} ...${props} />`;
  if (t === 'minimes') return html`<${WMiniMes} ...${props} />`;
  if (t === 'historial') return html`<${WHistorial} ...${props} />`;
  return null;
}

const cab = (icono, texto, extra) => html`<div class="w-t">${I(icono)}<span>${texto}</span>${extra ? html`<b class="num">${extra}</b>` : null}</div>`;

// Foco (Daily 4 dic): tú eliges hasta 3 tareas para hoy desde aquí mismo, y las quitas con la ×.
function WFoco({ ctx, suyas, hoy, persona }) {
  const [elegir, setElegir] = useState(false);
  const deHoy = suyas.filter((a) => a.fecha === hoy);
  const foco = suyas.filter((a) => a.foco === hoy && a.responsable === persona);
  const hechas = deHoy.filter((a) => a.estatus === 'hecho').length;
  const pct = deHoy.length ? hechas / deHoy.length : 0;
  const C = 2 * Math.PI * 28;
  const propio = persona === ctx.yo;
  const abiertos = foco.filter((a) => a.estatus !== 'hecho').length;
  // Candidatas: tus abiertas, primero las vencidas y las de hoy, luego por fecha.
  const candidatas = suyas.filter((a) => a.responsable === persona && a.estatus !== 'hecho' && a.foco !== hoy)
    .sort((a, b) => (a.sinFecha - b.sinFecha) || (a.fecha || '9').localeCompare(b.fecha || '9')).slice(0, 12);
  const alternar = (a) => { const r = alternarFoco(a.id, ctx.yo); if (!r.ok) ctx.toast(r.motivo || 'Máximo 3 en foco'); else if (r.on && abiertos + 1 >= 3) setElegir(false); };
  return html`<div class="w w-foco">
    <svg width="72" height="72" viewBox="0 0 72 72" role="img" aria-label=${`${hechas} de ${deHoy.length}`}>
      <defs><linearGradient id="g-anillo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F5C245" /><stop offset="1" stop-color="#E47739" /></linearGradient></defs>
      <circle cx="36" cy="36" r="28" fill="none" stroke="var(--grafito)" stroke-width="8" />
      <circle cx="36" cy="36" r="28" fill="none" stroke="url(#g-anillo)" stroke-width="8" stroke-linecap="round" stroke-dasharray=${C} stroke-dashoffset=${C * (1 - pct)} transform="rotate(-90 36 36)" style="transition:stroke-dashoffset 400ms var(--ease)" />
      <text x="36" y="41" text-anchor="middle" class="anillo-num">${hechas}/${deHoy.length}</text>
    </svg>
    <div class="foco-der">
      ${cab('foco', 'Foco', `${foco.length}/3`)}
      <ul class="lista-w">${foco.map((a) => {
        const c = ctx.db.clientes.find((x) => x.id === a.cliente);
        return html`<li key=${a.id} class="foco-it"><button onClick=${() => ctx.abrir(a.id)}><span class="bolita" style=${`--c:${c?.color}`}></span><span class=${'lw-t' + (a.estatus === 'hecho' ? ' tachado' : '')}>${a.titulo}</span></button>
          ${propio && html`<button class="foco-x" onClick=${() => alternar(a)} aria-label=${`Quitar «${a.titulo}» del foco`} title="Quitar del foco">×</button>`}</li>`;
      })}</ul>
      ${propio && abiertos < 3 && !elegir && html`<button class="enlace foco-elegir" onClick=${() => setElegir(true)}>${I('mas')}${foco.length ? 'Agregar al foco' : 'Elige en qué te enfocas hoy'}</button>`}
      ${propio && elegir && html`<div class="foco-pick">
        ${candidatas.length ? html`<ul>${candidatas.map((a) => { const tarde = !a.sinFecha && a.fecha < hoy; return html`<li key=${a.id}><button onClick=${() => alternar(a)}>
          <span class="lw-t">${a.titulo}</span><small class=${'num' + (tarde ? ' rojo' : '')}>${a.sinFecha ? 'sin fecha' : fechaRelativa(a.fecha)}</small></button></li>`; })}</ul>`
          : html`<p class="tenue">No tienes tareas abiertas.</p>`}
        <button class="enlace" onClick=${() => setElegir(false)}>Listo</button></div>`}
    </div>
  </div>`;
}

function WCliente({ w, ctx, suyas, hoy }) {
  const c = ctx.db.clientes.find((x) => x.id === w.cliente);
  const del = suyas.filter((a) => a.cliente === c.id);
  const abiertas = del.filter((a) => a.estatus !== 'hecho');
  const venc = abiertas.filter((a) => a.fecha < hoy).length;
  const bloq = abiertas.filter((a) => estatusVisible(a) === 'bloqueado').length;
  const esp = abiertas.filter((a) => a.estatus === 'esperando').length;
  const prox = [...abiertas].sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const alerta = venc || bloq;
  return html`<button class="w w-cli" style=${`--c:${c.color}`} onClick=${() => prox && ctx.abrir(prox.id)}>
    <div class="w-t"><span class="cli-n">${c.nombre}</span></div>
    <div class="w-grande num" style=${alerta ? 'color:var(--brasa)' : ''}>${abiertas.length}</div>
    <div class="w-chips">
      ${venc > 0 && html`<span class="mini alerta">${venc} ${I('alerta')}</span>`}
      ${bloq > 0 && html`<span class="mini alerta">${bloq} ${I('cadena')}</span>`}
      ${esp > 0 && html`<span class="mini">${esp} ${I('espera')}</span>`}
      ${!abiertas.length && html`<span class="mini">${I('check')}</span>`}
    </div>
  </button>`;
}

function diasEsperando(a) {
  const h = [...(a.historial || [])].reverse().find((x) => /Esperando|En revisión/.test(x.que));
  const desde = (h ? h.cuando : a.creada || '').slice(0, 10);
  return desde ? Math.max(0, diasEntre(desde, hoyISO())) : 0;
}

function WEsperando({ ctx, suyas }) {
  const l = suyas.filter((a) => a.estatus === 'esperando').map((a) => ({ a, d: diasEsperando(a) })).sort((x, y) => y.d - x.d);
  return html`<div class="w">
    ${cab('espera', 'En revisión')}
    <div class="w-grande num">${l.length}</div>
    <ul class="lista-w">${l.slice(0, 3).map(({ a, d }) => html`<li key=${a.id}><button onClick=${() => ctx.abrir(a.id)}><span class="lw-t">${a.titulo}</span><span class=${'lw-m num' + (d >= 3 ? ' alerta' : '')}>${d}d</span></button></li>`)}</ul>
  </div>`;
}

function inicioSemana(iso) { const d = new Date(iso + 'T12:00:00'); return sumarDias(iso, -((d.getDay() + 6) % 7)); }

function WCarga({ ctx, hoy }) {
  const dom = sumarDias(inicioSemana(hoy), 6);
  const filas = ctx.db.personas.map((p) => ({ p, h: vigentes().filter((a) => a.responsable === p.id && a.estatus !== 'hecho' && a.fecha <= dom).reduce((s, a) => s + horasEstimadas(a), 0) }));
  return html`<div class="w">
    ${cab('equipo', 'Semana')}
    <div class="carga">${filas.map(({ p, h }) => html`
      <a key=${p.id} href=${p.id === ctx.yo ? '#/' : '#/persona/' + p.id} class="carga-f" title=${`${p.nombre}: ${h} de ${CAPACIDAD_SEMANA} h`}>
        <${Avatar} p=${p} />
        <span class="barra-c"><i class=${h / CAPACIDAD_SEMANA > 0.85 ? 'alta' : ''} style=${`width:${Math.min(100, (h / CAPACIDAD_SEMANA) * 100)}%`}></i></span>
        <span class="h num">${h}h</span>
      </a>`)}</div>
  </div>`;
}

function WSigue({ ctx, suyas, hoy }) {
  const l = suyas.filter((a) => a.fecha > hoy && a.estatus !== 'hecho').sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 4);
  return html`<div class="w">
    ${cab('semana', 'Próximas tareas')}
    <ul class="lista-w">${l.map((a) => { const c = ctx.db.clientes.find((x) => x.id === a.cliente); return html`<li key=${a.id}><button onClick=${() => ctx.abrir(a.id)}><span class="bolita" style=${`--c:${c?.color}`}></span><span class="lw-t">${a.titulo}</span><span class="lw-m">${fechaRelativa(a.fecha)}</span></button></li>`; })}</ul>
  </div>`;
}

function WArchivos({ persona, ctx }) {
  const pr = personalDe(persona);
  const [nuevo, setNuevo] = useState(null);
  const propia = persona === ctx.yo;
  const agregar = () => {
    const url = (nuevo.url || '').trim();
    if (!/^https?:\/\//i.test(url)) return ctx.toast('Pega un enlace https://');
    guardarPersonal(persona, { archivos: [...pr.archivos, { id: uid(), titulo: nuevo.titulo.trim() || url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url }] });
    setNuevo(null);
  };
  return html`<div class="w">
    ${cab('carpeta', 'Mis archivos')}
    <ul class="archivos">${pr.archivos.map((f) => html`<li key=${f.id}>
      <a href=${f.url} target="_blank" rel="noopener">${I('carpeta')}<span>${f.titulo}</span></a>
      ${propia && html`<button class="quitar" aria-label=${`Quitar ${f.titulo}`} onClick=${() => guardarPersonal(persona, { archivos: pr.archivos.filter((x) => x.id !== f.id) })}>${I('x')}</button>`}
    </li>`)}</ul>
    ${propia && (nuevo
      ? html`<div class="agregar-col"><input class="control" placeholder="Nombre" value=${nuevo.titulo} onInput=${(e) => setNuevo({ ...nuevo, titulo: e.target.value })} />
          <input class="control" placeholder="https://" value=${nuevo.url} onInput=${(e) => setNuevo({ ...nuevo, url: e.target.value })} onKeyDown=${(e) => e.key === 'Enter' && agregar()} />
          <div class="fila-btn"><button class="btn fantasma" onClick=${() => setNuevo(null)}>${I('x')}</button><button class="btn" onClick=${agregar}>${I('check')}</button></div></div>`
      : html`<button class="btn fantasma mas-chico" onClick=${() => setNuevo({ titulo: '', url: '' })} aria-label="Agregar archivo">${I('mas')}</button>`)}
  </div>`;
}

function WPersonal({ persona, ctx }) {
  const pr = personalDe(persona);
  const [t, setT] = useState('');
  const propia = persona === ctx.yo;
  if (!propia) return html`<div class="w">${cab('lista', 'Pendientes')}<div class="w-pie">${I('ojo')}</div></div>`;
  const agregar = () => { if (!t.trim()) return; guardarPersonal(persona, { pendientes: [...pr.pendientes, { id: uid(), texto: t.trim(), hecho: false }] }); setT(''); };
  const abiertos = pr.pendientes.filter((x) => !x.hecho).length;
  return html`<div class="w">
    ${cab('lista', 'Mis pendientes', abiertos || null)}
    <ul class="check-lista">${pr.pendientes.map((x) => html`<li key=${x.id}>
      <input type="checkbox" checked=${x.hecho} aria-label=${x.texto} onChange=${() => guardarPersonal(persona, { pendientes: pr.pendientes.map((y) => (y.id === x.id ? { ...y, hecho: !y.hecho } : y)) })} />
      <span class=${'txt' + (x.hecho ? ' hecho' : '')}>${x.texto}</span>
      <button class="quitar" aria-label=${`Quitar ${x.texto}`} onClick=${() => guardarPersonal(persona, { pendientes: pr.pendientes.filter((y) => y.id !== x.id) })}>${I('x')}</button></li>`)}</ul>
    <input class="control sutil" placeholder="+ Agregar" value=${t} onInput=${(e) => setT(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') agregar(); }} aria-label="Nuevo pendiente personal" />
  </div>`;
}

function WNota({ persona, ctx }) {
  const pr = personalDe(persona);
  const [v, setV] = useState(pr.nota);
  const t = useRef();
  const propia = persona === ctx.yo;
  useEffect(() => () => clearTimeout(t.current), []);
  return html`<div class="w w-nota">
    ${cab('nota', 'Nota')}
    ${propia ? html`<textarea class="nota-campo" value=${v} placeholder="Escribe…" aria-label="Nota rápida"
      onInput=${(e) => { setV(e.target.value); clearTimeout(t.current); const val = e.target.value; t.current = setTimeout(() => guardarPersonal(persona, { nota: val }), 400); }}></textarea>`
      : html`<div class="w-pie">${I('ojo')}</div>`}
  </div>`;
}

function useMinuto() {
  const [t, set] = useState(() => new Date());
  useEffect(() => { const k = setInterval(() => set(new Date()), 30000); return () => clearInterval(k); }, []);
  return t;
}

// Lo siguiente: el próximo bloque con cuenta regresiva.
function WProxima({ ctx, suyas, hoy }) {
  const ahora = useMinuto();
  const m = ahora.getHours() * 60 + ahora.getMinutes();
  const sig = suyas.filter((a) => a.fecha === hoy && a.bloque && a.estatus !== 'hecho' && minutos(a.bloque.inicio) + a.bloque.min > m)
    .sort((a, b) => minutos(a.bloque.inicio) - minutos(b.bloque.inicio))[0];
  if (!sig) return html`<div class="w">${cab('reloj', 'Lo siguiente')}<div class="w-grande">${I('check')}</div></div>`;
  const c = ctx.db.clientes.find((x) => x.id === sig.cliente);
  const falta = minutos(sig.bloque.inicio) - m;
  return html`<button class="w w-prox" style=${`--c:${c?.color}`} onClick=${() => ctx.abrir(sig.id)}>
    ${cab('reloj', falta <= 0 ? 'Ahora' : 'En')}
    <div class="w-grande num">${falta <= 0 ? sig.bloque.inicio : duracion(falta)}</div>
    <div class="prox-t"><span class="bolita"></span>${sig.titulo}</div>
  </button>`;
}

// Jornada: cuánto queda del día laboral.
function WJornada() {
  const ahora = useMinuto();
  const m = ahora.getHours() * 60 + ahora.getMinutes();
  const ini = 9 * 60, fin = 19 * 60;
  const pct = Math.max(0, Math.min(1, (m - ini) / (fin - ini)));
  return html`<div class="w">
    ${cab('sol', 'Jornada')}
    <div class="w-grande num">${m >= fin ? I('luna') : duracion(Math.max(0, fin - Math.max(m, ini)))}</div>
    <span class="barra-c jornada"><i style=${`width:${pct * 100}%`}></i></span>
  </div>`;
}

// A tiempo: porcentaje de lo cerrado esta semana antes de su fecha original.
function WCumplimiento({ persona, hoy }) {
  const l = sumarDias(hoy, -((new Date(hoy + 'T12:00:00').getDay() + 6) % 7));
  const cerradas = vigentes().filter((a) => a.responsable === persona && a.estatus === 'hecho' && (a.cerrada || '').slice(0, 10) >= l);
  const aTiempo = cerradas.filter((a) => (a.cerrada || '').slice(0, 10) <= (a.fechaOriginal || a.fecha)).length;
  const pct = cerradas.length ? Math.round((aTiempo / cerradas.length) * 100) : null;
  return html`<div class="w">
    ${cab('check', 'A tiempo')}
    <div class="w-grande num" style=${pct !== null && pct < 80 ? 'color:var(--brasa)' : ''}>${pct === null ? '—' : pct + '%'}</div>
    <div class="w-pie num">${aTiempo}/${cerradas.length}</div>
  </div>`;
}

function WFacturas({ ctx, persona }) {
  const mias = ctx.db.chat.mensajes.filter((m) => m.tipo === 'factura' && (m.de === persona || m.para === persona));
  const abiertas = mias.filter((m) => m.estatus !== 'pagada').length;
  return html`<button class="w" onClick=${() => ctx.abrirChat()}>
    ${cab('factura', 'Facturas')}
    <div class="w-grande num">${abiertas}</div>
    <div class="w-pie num">${mias.length - abiertas} ${I('check')}</div>
  </button>`;
}

// Correo: simulado hasta conectar Gmail. Las transcripciones de juntas se vuelven minuta solas;
// cualquier otro correo se vuelve tarea con un toque.
function WCorreo({ ctx }) {
  const l = ctx.db.correos;
  const nuevos = l.filter((m) => !m.leido).length;
  const simular = () => { const m = simularTranscripcion(ctx.yo); ctx.toast(`Llegó la transcripción: ${m.titulo}. Ya es minuta.`, { texto: 'Ver', f: () => ctx.abrirMinuta(m.id) }); };
  return html`<div class="w">
    ${cab('correo', 'Correo', nuevos || null)}
    <ul class="correos">${l.slice(0, 4).map((m) => {
      const c = ctx.db.clientes.find((x) => x.id === m.cliente);
      const esMinuta = m.tipo === 'transcripcion' && m.minuta;
      return html`<li key=${m.id} class=${m.leido ? '' : 'nuevo'} style=${`--c:${c?.color}`}>
        <button class="c-cuerpo" onClick=${() => { marcarCorreo(m.id, true); if (esMinuta) ctx.abrirMinuta(m.minuta); }}>
          <span class="c-de">${m.de}<em>${haceCuanto(m.cuando)}</em></span><span class="c-as">${m.asunto}</span></button>
        ${esMinuta ? html`<span class="c-minuta" title="Se volvió minuta">${I('nota')}Minuta</span>`
          : m.actividad ? html`<span class="c-ok" title="Ya es tarea">${I('check')}</span>`
          : html`<button class="icon-btn chico" title="Convertir en tarea" aria-label="Convertir en tarea" onClick=${() => { correoAActividad(m.id, ctx.yo); ctx.toast('Ahora es tarea'); }}>${I('mas')}</button>`}
      </li>`;
    })}</ul>
    <div class="w-pie-acc"><button class="enlace" onClick=${simular}>Simular que llega una junta</button><span class="demo-tag">demo</span></div>
  </div>`;
}

// Minutas recientes: son de todo el equipo. Marca cuántos acuerdos aún no tienen tarea.
function WMinutas({ ctx }) {
  const l = ctx.db.minutas.filter((m) => !minutaDuplicada(m)).slice(0, 3);
  const pend = ctx.db.minutas.filter((m) => !minutaDuplicada(m)).reduce((s, m) => s + m.acuerdos.filter((k) => acuerdoPendiente(m, k)).length, 0);
  return html`<div class="w">
    ${cab('nota', 'Minutas', pend ? `${pend} sin tarea` : null)}
    ${l.length === 0 ? html`<p class="w-vacio">Aquí aparecen las juntas que llegan al correo.</p>` : html`<ul class="lista-w">${l.map((m) => {
      const c = ctx.db.clientes.find((x) => x.id === m.cliente);
      const n = m.acuerdos.filter((k) => acuerdoPendiente(m, k)).length;
      return html`<li key=${m.id}><button onClick=${() => ctx.abrirMinuta(m.id)}><span class="bolita" style=${`--c:${c?.color}`}></span><span class="lw-t">${m.titulo}</span>${n ? html`<em class="lw-n num">${n}</em>` : html`<span class="lw-ok">${I('check')}</span>`}</button></li>`;
    })}</ul>`}
  </div>`;
}

function WChat({ ctx }) {
  const ult = [...ctx.db.chat.mensajes].filter((m) => ctx.db.chat.canales.find((c) => c.id === m.canal)?.miembros.includes(ctx.yo)).slice(-3).reverse();
  const n = sinLeerChat(ctx.yo);
  return html`<button class="w" onClick=${() => ctx.abrirChat()}>
    ${cab('chat', 'Chat', n || null)}
    <ul class="chat-mini">${ult.map((m) => { const p = ctx.db.personas.find((x) => x.id === m.de); return html`<li key=${m.id}><${Avatar} p=${p} /><span>${m.tipo === 'factura' ? html`${I('factura')} ${m.archivo}` : m.texto}</span></li>`; })}</ul>
  </button>`;
}

function WClientes({ ctx, suyas, hoy }) {
  const l = ctx.db.clientes.filter((c) => !c.privado).map((c) => {
    const ab = suyas.filter((a) => a.cliente === c.id && a.estatus !== 'hecho');
    return { c, n: ab.length, alerta: ab.some((a) => a.fecha < hoy || estatusVisible(a) === 'bloqueado') };
  });
  return html`<div class="w">
    ${cab('clientes', 'Clientes')}
    <div class="clientes-mini">${l.map(({ c, n, alerta }) => html`<span key=${c.id} class="cm" style=${`--c:${c.color}`} title=${c.nombre}>
      <i></i><b class="num">${n}</b>${alerta ? html`<em></em>` : null}<small>${c.nombre}</small></span>`)}</div>
  </div>`;
}

function WMiniMes({ ctx, suyas, hoy }) {
  const ini = hoy.slice(0, 8) + '01';
  const lun = sumarDias(ini, -((new Date(ini + 'T12:00:00').getDay() + 6) % 7));
  const dias = Array.from({ length: 35 }, (_, i) => sumarDias(lun, i));
  return html`<div class="w">
    ${cab('semana', new Intl.DateTimeFormat('es-MX', { month: 'long' }).format(new Date(hoy + 'T12:00:00')))}
    <div class="minimes">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => html`<span class="mm-s" key=${'s' + i}>${d}</span>`)}
      ${dias.map((f) => { const n = suyas.filter((a) => a.fecha === f && a.estatus !== 'hecho').length; return html`<button key=${f}
        class=${'mm-d' + (f === hoy ? ' hoy' : '') + (f.slice(5, 7) !== hoy.slice(5, 7) ? ' fuera' : '')} onClick=${() => { ctx.setFecha(f); guardarPrefs(ctx.yo, { vista: 'dia' }); }}>
        <span class="num">${+f.slice(8)}</span>${n ? html`<i style=${`opacity:${Math.min(1, 0.35 + n * 0.25)}`}></i>` : null}</button>`; })}
    </div>
  </div>`;
}

function WHistorial({ ctx }) {
  const l = historialGlobal().slice(0, 4);
  return html`<button class="w" onClick=${() => { location.hash = '#/historial'; }}>
    ${cab('historial', 'Movimientos')}
    <ul class="hist-mini">${l.map((h, i) => { const p = ctx.db.personas.find((x) => x.id === h.quien); return html`<li key=${i}><${Avatar} p=${p} /><span><b>${p?.corto}</b> ${h.que}${h.titulo ? html` · <em>${h.titulo}</em>` : null}</span></li>`; })}</ul>
  </button>`;
}

// ---------- Galería para agregar widgets ----------
export function Galeria({ db, agregar, cerrar }) {
  const [cli, setCli] = useState(false);
  return html`
    <div class="velo alto" onClick=${cerrar}></div>
    <div class="hoja" role="dialog" aria-modal="true" aria-label="Agregar widget">
      <div class="hoja-asa"></div>
      ${!cli ? html`<div class="galeria">${WIDGETS.map((w) => html`
        <button key=${w.tipo} class=${'g-op t-' + w.tam} onClick=${() => (w.porCliente ? setCli(true) : (agregar({ tipo: w.tipo }), cerrar()))}>
          <span class="g-ico">${I(w.icono)}</span><span>${w.nombre}</span></button>`)}</div>`
      : html`<div class="galeria">${db.clientes.filter((c) => !c.privado).map((c) => html`
        <button key=${c.id} class="g-op g-cli" style=${`--c:${c.color}`} onClick=${() => { agregar({ tipo: 'cliente', cliente: c.id }); cerrar(); }}><span class="g-ico"></span><span>${c.nombre}</span></button>`)}</div>`}
    </div>`;
}

// ---------- Google real ----------
function ConectarGoogle({ texto }) {
  return html`<div class="w-google"><p>${texto}</p><button class="btn chico" onClick=${() => entrarConGoogle()}>Conectar Google</button></div>`;
}

// Lo importante del correo: juntas que te mandó alguien de Spark225 y aún no aceptas,
// y notas de Gemini de juntas recientes. Avisa una sola vez por cada una.
const CLAVE_AVISADOS = 'ssam-importantes-avisados';
const CLAVE_VISTAS = 'ssam-notas-vistas';
const leerSet = (k) => { try { return new Set(JSON.parse(localStorage.getItem(k) || '[]')); } catch (_) { return new Set(); } };
const guardarSet = (k, s) => { try { localStorage.setItem(k, JSON.stringify([...s].slice(-200))); } catch (_) { /* nada */ } };
const fechaJunta = (j) => {
  const d = new Date(j.inicio);
  const dia = d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
  return j.todoElDia ? dia : `${dia}, ${d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}`;
};
const nombreJunta = (asunto) => asunto.match(/["“«](.+?)["”»]/)?.[1] || asunto.replace(/^notas?:\s*/i, '');
const RECIENTE = 864e5; // notas de Gemini de las últimas 24 horas

// Tu Gmail: últimos correos. Las transcripciones de juntas se vuelven minuta solas, para todo el equipo.
function WCorreoReal({ ctx }) {
  const [estado, setEstado] = useState(tokenGoogle() ? 'cargando' : 'sin');
  const [juntas, setJuntas] = useState([]);
  const [vistas, setVistas] = useState(() => leerSet(CLAVE_VISTAS));
  const [menu, setMenu] = useState(null); // id del correo con el menú de «Ocultar» abierto
  const [filtros, setFiltros] = useState(false);
  const procesando = useRef(new Set());
  const avisar = (clave, texto, extra) => {
    const avisados = leerSet(CLAVE_AVISADOS);
    if (avisados.has(clave)) return;
    avisados.add(clave); guardarSet(CLAVE_AVISADOS, avisados);
    avisoImportante(ctx.yo, clave, texto, extra);
  };
  const cargar = async () => {
    if (!tokenGoogle()) return setEstado('sin');
    setEstado('cargando');
    try {
      const [l, inv] = await Promise.all([correosRecientes(ctx.db.clientes), juntasPorAceptar(ctx.db.personas).catch(() => [])]);
      ponerCorreos(l);
      setJuntas(inv);
      setEstado('ok');
      inv.forEach((j) => avisar(j.id, `${j.de} te invitó a «${j.titulo}» (${fechaJunta(j)}). Acéptala para que se refleje en tu calendario.`, { url: j.url }));
      for (const c of l.filter((x) => x.tipo === 'transcripcion' && !ctx.db.minutas.some((m) => m.correo === x.id))) {
        if (procesando.current.has(c.id)) continue;
        procesando.current.add(c.id);
        try {
          const datos = await leerTranscripcion(c, ctx.db.personas, ctx.yo);
          minutaDeCorreo(c, datos, ctx.yo);
        } catch (_) { /* se reintenta en la siguiente carga */ }
      }
      // Fase 6: minutas ya existentes sin asistentes del calendario (solo traen a quien recibió las notas).
      // Se completan una vez desde el calendario de esa persona; así cada minuta queda solo para quienes asistieron.
      const faltan = ctx.db.minutas.filter((m) => m.fuente !== 'notion' && !m.asistentesCalendario && (m.asistentes || []).length <= 1 && (m.asistentes || []).some((x) => mismaPersona(x, ctx.yo))).slice(0, 8);
      for (const m of faltan) {
        try { completarAsistentes(m.id, await asistentesDeJunta(m.titulo, m.fecha, ctx.db.personas)); } catch (_) { /* siguiente carga */ }
      }
    } catch (e) { setEstado(e.sinPermiso ? 'sin' : 'error'); }
  };
  useEffect(() => { cargar(); const t = setInterval(cargar, 5 * 60000); return () => clearInterval(t); }, []);
  const l = ctx.db.correos || [];
  const minutaDe = (c) => c.minuta || ctx.db.minutas.find((m) => m.correo === c.id)?.id || null;
  const notas = l.filter((c) => c.tipo === 'transcripcion' && Date.now() - new Date(c.cuando) < RECIENTE && !vistas.has(c.id));
  // Aviso de notas de Gemini: cuando ya existe su minuta (la haya creado quien sea del equipo).
  useEffect(() => {
    notas.forEach((c) => { const m = minutaDe(c); if (m) avisar('tr-' + c.gmail, `Llegaron las notas de Gemini de «${nombreJunta(c.asunto)}».`, { minuta: m }); });
  }, [l, ctx.db.minutas]);
  const verNota = (c) => {
    const s = new Set(vistas); s.add(c.id); setVistas(s); guardarSet(CLAVE_VISTAS, s);
    const m = minutaDe(c);
    if (m) ctx.abrirMinuta(m); else window.open(c.url, '_blank', 'noopener');
  };
  const juntasVis = juntas.slice(0, 3);
  // Spec del rediseño (28 nov): las notas de Gemini NO van en Correo. Se vuelven minuta solas y llegan por la campana
  // y por «Minutas por revisar»; aquí solo queda el correo de personas.
  const notasVis = [];
  // Filtro de correo (Daily 4 dic): cada quien oculta remitentes o dominios completos; se guarda en sus preferencias.
  const ocultos = prefsDe(ctx.yo).correoOcultos || [];
  const dominio = (e) => (e || '').split('@')[1] || '';
  const oculto = (m) => ocultos.includes(m.email) || ocultos.includes('@' + dominio(m.email));
  const ocultar = (regla) => { guardarPrefs(ctx.yo, { correoOcultos: [...new Set([...ocultos, regla])] }); setMenu(null); ctx.toast(`Ya no verás correo de ${regla}`, { texto: 'Deshacer', f: () => guardarPrefs(ctx.yo, { correoOcultos: ocultos.filter((x) => x !== regla) }) }); };
  const resto = l.filter((c) => c.tipo !== 'transcripcion' && !oculto(c));
  const nuevos = resto.filter((m) => !m.leido).length;
  const importantes = juntasVis.length + notasVis.length;
  return html`<div class="w">
    ${cab('correo', 'Correo', nuevos || null)}
    ${ocultos.length > 0 && html`<button class="enlace c-filtros-btn" onClick=${() => setFiltros(!filtros)} aria-expanded=${filtros}>${I('filtro')}${ocultos.length} ${ocultos.length === 1 ? 'oculto' : 'ocultos'}</button>`}
    ${filtros && html`<ul class="c-filtros">${ocultos.map((r) => html`<li key=${r}><span>${r}</span><button class="enlace" onClick=${() => guardarPrefs(ctx.yo, { correoOcultos: ocultos.filter((x) => x !== r) })}>Volver a mostrar</button></li>`)}</ul>`}
    ${estado === 'sin' ? html`<${ConectarGoogle} texto="Conecta tu Google para ver tu correo y volver minutas las juntas." />`
      : estado === 'error' ? html`<p class="w-vacio">No pude leer tu correo. <button class="enlace" onClick=${cargar}>Reintentar</button></p>`
      : estado === 'cargando' && !l.length ? html`<p class="w-vacio">Cargando…</p>`
      : html`
        ${importantes > 0 && html`<section class="importantes" aria-label="Importante">
          <p class="imp-t">${I('campana')}Importante<b>${importantes}</b></p>
          <ul>
            ${juntasVis.map((j) => html`<li key=${j.id} class="imp">
              <span class="imp-ico">${I('semana')}</span>
              <span class="imp-cuerpo"><b>${j.de} te invitó a «${j.titulo}»</b><small>${fechaJunta(j)} · Acéptala para que se refleje en tu calendario.</small></span>
              <a class="btn prim chico" href=${j.url} target="_blank" rel="noopener">Aceptar en Calendar</a>
            </li>`)}
            ${notasVis.map((c) => html`<li key=${c.id} class="imp">
              <span class="imp-ico">${I('nota')}</span>
              <span class="imp-cuerpo"><b>Notas de Gemini: «${nombreJunta(c.asunto)}»</b><small>Llegaron ${haceCuanto(c.cuando)} · Revisa los acuerdos y asígnalos.</small></span>
              <button class="btn prim chico" onClick=${() => verNota(c)}>${minutaDe(c) ? 'Ver minuta' : 'Abrir correo'}</button>
            </li>`)}
          </ul>
        </section>`}
        <ul class="correos">${resto.slice(0, 5).map((m) => {
        const c = ctx.db.clientes.find((x) => x.id === m.cliente);
        return html`<li key=${m.id} class=${m.leido ? '' : 'nuevo'} style=${`--c:${c?.color}`}>
          <a class="c-cuerpo" href=${m.url} target="_blank" rel="noopener" onClick=${(e) => { if (m.minuta) { e.preventDefault(); ctx.abrirMinuta(m.minuta); } }}>
            <span class="c-de">${m.de}<em>${haceCuanto(m.cuando)}</em></span><span class="c-as">${m.asunto}</span></a>
          ${m.email && html`<button class="icon-btn chico c-ocultar" title="Ocultar este tipo de correo" aria-label="Ocultar este tipo de correo" aria-expanded=${menu === m.id} onClick=${() => setMenu(menu === m.id ? null : m.id)}>${I('ojo-no')}</button>`}
          ${menu === m.id && html`<div class="c-menu" role="menu">
            <button role="menuitem" onClick=${() => ocultar(m.email)}>Ocultar a ${m.email}</button>
            ${dominio(m.email) && !/^(gmail|hotmail|outlook|yahoo|icloud)\./.test(dominio(m.email)) && html`<button role="menuitem" onClick=${() => ocultar('@' + dominio(m.email))}>Ocultar todo lo de @${dominio(m.email)}</button>`}
          </div>`}
          ${m.minuta ? html`<span class="c-minuta" title="Se volvió minuta">${I('nota')}Minuta</span>`
            : html`<button class="icon-btn chico" title="Convertir en tarea" aria-label="Convertir en tarea" onClick=${() => {
              crear(nuevaVacia(ctx.yo, { titulo: m.asunto.slice(0, 110), cliente: m.cliente, proyecto: 'g-' + m.cliente, esfuerzo: 'S', asignadaPor: ctx.yo, enlaces: [{ id: 'gmail', titulo: 'Abrir correo', url: m.url }], notas: 'Desde el correo de ' + m.de }), ctx.yo);
              ctx.toast('Ahora es tarea');
            }}>${I('mas')}</button>`}
        </li>`;
      })}</ul>`}
  </div>`;
}

// Agenda de hoy (Google Calendar, solo lectura).
function WAgenda({ ctx }) {
  const [eventos, setEventos] = useState(null);
  const [estado, setEstado] = useState(tokenGoogle() ? 'cargando' : 'sin');
  useEffect(() => {
    if (!ctx.enNube || !tokenGoogle()) { setEstado('sin'); return; }
    agendaDeHoy().then((l) => { setEventos(l); setEstado('ok'); }).catch((e) => setEstado(e.sinPermiso ? 'sin' : 'error'));
  }, []);
  const hora = (iso) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  const ahora = Date.now();
  return html`<div class="w">
    ${cab('semana', 'Agenda de hoy', eventos?.length || null)}
    ${!ctx.enNube ? html`<p class="w-vacio">Con tu cuenta real aquí salen tus juntas de Google Calendar.</p>`
      : estado === 'sin' ? html`<${ConectarGoogle} texto="Conecta tu Google para ver tus juntas de hoy." />`
      : estado === 'error' ? html`<p class="w-vacio">No pude leer tu calendario.</p>`
      : !eventos ? html`<p class="w-vacio">Cargando…</p>`
      : eventos.length === 0 ? html`<p class="w-vacio">Sin juntas hoy.</p>`
      : html`<ul class="agenda">${eventos.map((e) => html`<li key=${e.id} class=${e.fin && new Date(e.fin) < ahora ? 'pasado' : ''}>
          <span class="ag-h num">${e.todoElDia ? 'Todo el día' : hora(e.inicio)}</span>
          <a href=${e.meet || e.url} target="_blank" rel="noopener">${e.titulo}</a>
        </li>`)}</ul>`}
  </div>`;
}

// Un widget suelto (sin la rejilla editable): lo usa la columna derecha del nuevo Inicio.
export function WidgetSuelto({ tipo, ctx, hoy }) {
  const persona = ctx.yo;
  const suyas = vigentes().filter((a) => participa(a, persona) && visiblePara(a, ctx.yo));
  return html`<div class="w-celda t-s w-suelto"><${Widget} w=${{ id: 'suelto-' + tipo, tipo }} ctx=${ctx} persona=${persona} hoy=${hoy} suyas=${suyas} editable=${false} /></div>`;
}

// Foco a lo ancho del Inicio (Adán, 11 dic): tus 3 lugares de foco en fila y, abajo, todas tus tareas abiertas
// para escoger, con buscador y filtros (vencidas, hoy, esta semana, todas). Se agregan y quitan con un toque.
export function FocoAncho({ ctx, hoy }) {
  const persona = ctx.yo;
  const [, refrescar] = useState(0);
  const [elegir, setElegir] = useState(false);
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState('todas');
  const suyas = vigentes().filter((a) => participa(a, persona) && visiblePara(a, ctx.yo));
  const deHoy = suyas.filter((a) => a.fecha === hoy);
  const hechas = deHoy.filter((a) => a.estatus === 'hecho').length;
  const foco = suyas.filter((a) => a.foco === hoy && a.responsable === persona);
  const abiertos = foco.filter((a) => a.estatus !== 'hecho').length;
  const finSemana = sumarDias(hoy, 6);
  const norm = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const cli = (a) => ctx.db.clientes.find((x) => x.id === a.cliente);
  const abiertas = suyas.filter((a) => a.responsable === persona && a.estatus !== 'hecho' && a.foco !== hoy);
  const FILTROS = [
    ['vencidas', 'Vencidas', (a) => !a.sinFecha && a.fecha < hoy],
    ['hoy', 'Hoy', (a) => !a.sinFecha && a.fecha === hoy],
    ['semana', 'Esta semana', (a) => !a.sinFecha && a.fecha >= hoy && a.fecha <= finSemana],
    ['todas', 'Todas', () => true],
  ];
  const fn = FILTROS.find((f) => f[0] === filtro)[2];
  const candidatas = abiertas.filter(fn).filter((a) => !q || norm(a.titulo + ' ' + (cli(a)?.nombre || '')).includes(norm(q)))
    .sort((a, b) => (a.sinFecha - b.sinFecha) || (a.fecha || '9').localeCompare(b.fecha || '9'));
  const alternar = (a) => { const r = alternarFoco(a.id, ctx.yo); if (!r.ok) ctx.toast(r.motivo || 'Máximo 3 en foco'); refrescar((n) => n + 1); };
  const lugares = [0, 1, 2].map((k) => foco[k] || null);
  const C = 2 * Math.PI * 28;
  const pct = deHoy.length ? hechas / deHoy.length : 0;
  return html`<section class="foco-ancho">
    <div class="fa-cab">
      <svg width="64" height="64" viewBox="0 0 72 72" role="img" aria-label=${`${hechas} de ${deHoy.length} de hoy hechas`}>
        <defs><linearGradient id="g-anillo-fa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F5C245" /><stop offset="1" stop-color="#E47739" /></linearGradient></defs>
        <circle cx="36" cy="36" r="28" fill="none" stroke="var(--grafito)" stroke-width="8" />
        <circle cx="36" cy="36" r="28" fill="none" stroke="url(#g-anillo-fa)" stroke-width="8" stroke-linecap="round" stroke-dasharray=${C} stroke-dashoffset=${C * (1 - pct)} transform="rotate(-90 36 36)" style="transition:stroke-dashoffset 400ms var(--ease)" />
        <text x="36" y="41" text-anchor="middle" class="anillo-num">${hechas}/${deHoy.length}</text>
      </svg>
      <div class="fa-tit"><h2>Foco de hoy</h2><span class="tenue">${foco.length}/3 · lo que sí o sí sale hoy</span></div>
      <button class=${'btn ' + (elegir ? 'fantasma' : 'prim')} onClick=${() => setElegir(!elegir)}>${elegir ? 'Listo' : abiertos < 3 ? 'Escoger tareas' : 'Cambiar'}</button>
    </div>
    <ol class="fa-lugares">${lugares.map((a, k) => a
      ? html`<li key=${a.id} class=${'fa-lugar' + (a.estatus === 'hecho' ? ' hecha' : '')} style=${`--c:${cli(a)?.color || 'var(--tinta-3)'}`}>
          <button class="fa-abrir" onClick=${() => ctx.abrir(a.id)}><span class="fa-num num">${k + 1}</span><span class="fa-txt"><b>${a.titulo}</b><small>${cli(a)?.nombre || ''}${a.sinFecha ? '' : ' · ' + fechaRelativa(a.fecha)}</small></span></button>
          <button class="foco-x" onClick=${() => alternar(a)} aria-label=${`Quitar «${a.titulo}» del foco`} title="Quitar del foco">×</button></li>`
      : html`<li key=${'v' + k} class="fa-lugar vacio"><button class="fa-abrir" onClick=${() => setElegir(true)}><span class="fa-num num">${k + 1}</span><span class="fa-txt tenue">Escoge una tarea</span></button></li>`)}</ol>
    ${elegir && html`<div class="fa-pick">
      <div class="fa-filtros">
        <input class="control fa-buscar" autofocus placeholder="Buscar en mis tareas" value=${q} onInput=${(e) => setQ(e.target.value)} aria-label="Buscar en mis tareas" />
        <div class="fa-chips" role="radiogroup" aria-label="Filtro">${FILTROS.map(([id, t, f]) => html`<button key=${id} role="radio" class="chip-op" aria-checked=${filtro === id} aria-pressed=${filtro === id} onClick=${() => setFiltro(id)}>${t} <small class="num">${abiertas.filter(f).length}</small></button>`)}</div>
      </div>
      ${candidatas.length ? html`<ul class="fa-cands">${candidatas.map((a) => { const tarde = !a.sinFecha && a.fecha < hoy; const lleno = abiertos >= 3;
        return html`<li key=${a.id}><button disabled=${lleno} title=${lleno ? 'Ya tienes 3 en foco: quita una primero' : 'Agregar al foco'} style=${`--c:${cli(a)?.color || 'var(--tinta-3)'}`} onClick=${() => alternar(a)}>
          <i class="bolita"></i><span class="fa-txt"><b>${a.titulo}</b><small>${cli(a)?.nombre || ''}</small></span><small class=${'num fa-f' + (tarde ? ' rojo' : '')}>${a.sinFecha ? 'sin fecha' : fechaRelativa(a.fecha)}</small><span class="fa-mas" aria-hidden="true">+</span></button></li>`; })}</ul>`
        : html`<p class="tenue fa-vacio">${abiertas.length ? 'Nada con ese filtro.' : 'No tienes tareas abiertas.'}</p>`}
    </div>`}
  </section>`;
}
