// Panel de una actividad: todo a la vista: archivos arriba, historial hasta abajo (Adán, 28 dic).
import { html, useState, useEffect, useRef, useMemo } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { ESTATUS, REPETICION, MOTIVOS_FECHA, ESFUERZO_HORAS, PRIORIDADES, hoyISO, sumarDias } from './datos.js?v=202612281140';
import { nuevaVacia, crear, actualizar, validar, archivar, restaurar, vigentes, dependenciaAbierta, personasUnicas, reprogramar, vecesReprogramada, managerDe, opcionesPlan, fasesProyecto, medicos, rangoDeFase, fueraDeFase, textoRangoFase, requiereAprobacion, posiblesDuplicadas } from './store.js?v=202612281140';
import { AvisoDuplicada } from './asistente.js?v=202612281140';
import { I, Anillo, Avatar, haceCuanto, duracion, fechaCorta, Migas } from './ui.js?v=202612281140';
import { colaborador } from './nube.js?v=202612281140';
import { LoQueNecesita } from './necesita.js?v=202612281140';
import { Raci, AvisoAprobacion } from './raci.js?v=202612281140';

const copia = (x) => JSON.parse(JSON.stringify(x));
const uid = () => Math.random().toString(36).slice(2, 9);

// Nombre y tipo legibles de un enlace, para saber qué es antes de abrirlo.
function tipoDeEnlace(u) {
  if (/docs\.google\.com\/document/i.test(u)) return 'Google Docs';
  if (/docs\.google\.com\/spreadsheets/i.test(u)) return 'Google Sheets';
  if (/docs\.google\.com\/presentation/i.test(u)) return 'Google Slides';
  if (/drive\.google\.com\/drive\/.*folders/i.test(u)) return 'Carpeta de Google Drive';
  if (/drive\.google\.com/i.test(u)) return 'Google Drive';
  return u.replace(/^https?:\/\/(www\.)?/i, '').split(/[/?#]/)[0];
}
function nombreDeEnlace(u) { return /google\.com/i.test(u) ? `Archivo de ${tipoDeEnlace(u)}`.replace('Archivo de Carpeta', 'Carpeta') : u.replace(/^https?:\/\/(www\.)?/i, '').slice(0, 40); }
// Los enlaces escritos en la descripción se pueden tocar.
function conEnlaces(t) { return String(t).split(/(https?:\/\/[^\s<>"']*[^\s<>"'.,;:)])/g).map((x, i) => (i % 2 ? html`<a href=${x} target="_blank" rel="noopener">${x}</a>` : x)); }

export function CajonActividad({ cajon, yo, db, toast, cerrar, pedirMotivo, abrir }) {
  const original = useMemo(() => {
    if (cajon.id) return copia(db.actividades.find((a) => a.id === cajon.id));
    return { ...nuevaVacia(yo), proyecto: 'g-interno', cliente: 'interno', esfuerzo: 'S', ...(cajon.nuevo || {}) };
  }, []);
  const [b, setB] = useState(() => copia(original));
  const [errores, setErrores] = useState({});
  const [verHist, setVerHist] = useState(false);
  const [descartar, setDescartar] = useState(false);
  const [nuevoCheck, setNuevoCheck] = useState('');
  const [nuevoEnlace, setNuevoEnlace] = useState('');
  const [nombreEnlace, setNombreEnlace] = useState('');
  const titulo = useRef();
  const esNueva = !original.id;
  // Tarea nueva con título parecido a otra abierta del mismo cliente: se avisa y se pide confirmar.
  const dups = useMemo(() => (esNueva && (b.titulo || '').trim().length >= 4 ? posiblesDuplicadas({ titulo: b.titulo, cliente: b.cliente }) : []), [esNueva, b.titulo, b.cliente]);
  const [dupOk, setDupOk] = useState(false);
  const hoy = hoyISO();

  useEffect(() => { if (esNueva) titulo.current?.focus(); }, []);
  const set = (k, v) => { setB((x) => ({ ...x, [k]: v })); setErrores((e) => ({ ...e, [k]: null })); };
  // Elegir una fecha (aunque sea la misma que traía de relleno) le quita el «Sin fecha» (WhatsApp de Carlos, 4 dic).
  const ponerFecha = (f) => { setB((x) => ({ ...x, fecha: f || x.fecha, sinFecha: f ? false : x.sinFecha })); setErrores((e) => ({ ...e, fecha: null })); };
  const sucio = JSON.stringify(b) !== JSON.stringify(original);
  const intentarCerrar = () => (sucio ? setDescartar(true) : cerrar());

  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape' && !descartar) { e.stopPropagation(); intentarCerrar(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); guardar(); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  });

  const cliente = db.clientes.find((c) => c.id === b.cliente);
  const proyectos = db.proyectos.filter((p) => p.cliente === b.cliente);
  const depAbierta = dependenciaAbierta(b);
  const responsable = db.personas.find((p) => p.id === b.responsable);
  const rangoF = rangoDeFase(b.proyecto, b.fasePlan);
  const fueraF = fueraDeFase(b);

  // A cargo (2 dic; arriba desde el 3 dic): toca a una persona para agregarla o quitarla; la primera (★) es la principal.
  const aCargo = (() => { // A cargo (2 dic): una sola fila. Toca a una persona para agregarla o quitarla; la primera es la principal (Responsable en Notion).
          const gente = personasUnicas(yo);
          // Las cuentas espejo no salen en la lista: se conservan tal cual y nunca quedan como principal.
          const todos = [b.responsable, ...b.colaboradores].filter(Boolean);
          const asignados = todos.filter((id) => gente.some((p) => p.id === id));
          const ocultos = todos.filter((id) => !asignados.includes(id));
          const poner = (lista) => { set('responsable', lista[0] || null); set('colaboradores', [...lista.slice(1), ...ocultos]); };
          const alternar = (id) => {
            if (!asignados.includes(id)) return poner([...asignados, id]);
            if (asignados.length === 1) return setErrores((e) => ({ ...e, responsable: 'La tarea necesita al menos una persona a cargo.' }));
            poner(asignados.filter((x) => x !== id));
          };
          const principal = (id, e) => { e.stopPropagation(); poner([id, ...asignados.filter((x) => x !== id)]); };
          const orden = [...gente.filter((p) => asignados.includes(p.id)).sort((a, b) => asignados.indexOf(a.id) - asignados.indexOf(b.id)), ...gente.filter((p) => !asignados.includes(p.id))];
          return html`<div class="fila-ico arriba ac-arriba" title="Responsable y colaboradores">
            ${I('equipo')}
            <div class="ac-caja">
              <p class="ac-ayuda">Responsable <small>· ★ = principal · toca para agregar o quitar colaboradores</small></p>
              <div class="ac-chips">${orden.map((p) => { const dentro = asignados.includes(p.id), esP = asignados[0] === p.id;
                return html`<button key=${p.id} class=${'per-op ac-op' + (esP ? ' ac-prin' : '')} aria-pressed=${dentro} onClick=${() => alternar(p.id)}
                  title=${dentro ? (esP ? `${p.corto} es la persona principal. Toca para quitarla.` : `Toca para quitar a ${p.corto}`) : `Toca para agregar a ${p.corto}`}>
                  <${Avatar} p=${p} />${p.corto}
                  ${dentro && (esP ? html`<span class="ac-estrella" aria-label="principal">★</span>`
                    : html`<span class="ac-estrella apagada" role="button" tabindex="0" title=${`Poner a ${p.corto} como principal`} onClick=${(e) => principal(p.id, e)} onKeyDown=${(e) => e.key === 'Enter' && principal(p.id, e)}>☆</span>`)}
                  ${dentro && html`<span class="ac-x" aria-hidden="true">×</span>`}</button>`; })}</div>
              ${errores.responsable && html`<p class="ac-error">${errores.responsable}</p>`}
            </div></div>`; })();

  // Archivos y enlaces (28 dic): sección propia y visible. El de Notion no se repite: ya sale junto a su contenido.
  const enlaceNuevo = () => { const u = nuevoEnlace.trim(); return /^https?:\/\//i.test(u) ? { id: uid(), titulo: nombreEnlace.trim() || nombreDeEnlace(u), url: u } : null; };
  const agregarEnlace = () => { const n = enlaceNuevo(); if (!n) return toast('El enlace debe empezar con https://'); set('enlaces', [...b.enlaces, n]); setNuevoEnlace(''); setNombreEnlace(''); };
  const adjuntos = b.enlaces.filter((l) => !(l.id === 'notion' && original.notion));
  const alEnter = (e) => { if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); agregarEnlace(); } };
  const archivos = html`<section class="adj" aria-label="Archivos y enlaces">
    <div class="adj-cab">${I('adjuntar')}<b>Archivos y enlaces</b>${adjuntos.length > 0 && html`<span class="adj-n">${adjuntos.length}</span>`}</div>
    ${adjuntos.length > 0 && html`<ul class="adj-lista">${adjuntos.map((l) => html`<li key=${l.id}>
      <a href=${l.url} target="_blank" rel="noopener">${I('archivo')}<span><b>${l.titulo}</b><small>${tipoDeEnlace(l.url)}</small></span><em>Abrir ${I('externo')}</em></a>
      <button class="quitar" title="Quitar" aria-label=${`Quitar ${l.titulo}`} onClick=${() => set('enlaces', b.enlaces.filter((x) => x.id !== l.id))}>${I('x')}</button></li>`)}</ul>`}
    <input class="control" placeholder="Pega aquí el enlace del archivo (Drive u otro)" value=${nuevoEnlace} onInput=${(e) => setNuevoEnlace(e.target.value)} onKeyDown=${alEnter} aria-label="Enlace del archivo" />
    ${nuevoEnlace.trim() && html`<div class="adj-nuevo"><input class="control" placeholder="Nombre (opcional)" value=${nombreEnlace} onInput=${(e) => setNombreEnlace(e.target.value)} onKeyDown=${alEnter} aria-label="Nombre del archivo" />
      <button class="btn chico prim" onClick=${agregarEnlace}>Agregar</button></div>`}
  </section>`;

  function guardar() {
    // Una tarea sin tamaño (las de alta rápida antes del 3 dic) se guarda como chica en vez de bloquearse.
    if (!b.esfuerzo) b.esfuerzo = 'S';
    // Un paso escrito sin dar Enter también se guarda.
    if (nuevoCheck.trim()) { b.checklist = [...b.checklist, { id: uid(), texto: nuevoCheck.trim(), hecho: false }]; setNuevoCheck(''); }
    // Un enlace pegado sin tocar «Agregar» también se guarda.
    if (nuevoEnlace.trim()) { const n = enlaceNuevo(); if (!n) return toast('El enlace debe empezar con https://'); b.enlaces = [...b.enlaces, n]; setNuevoEnlace(''); setNombreEnlace(''); }
    const e = validar(b, esNueva ? null : original);
    if (!esNueva && !b.responsable) delete e.responsable; // una tarea «Por asignar» se puede editar sin asignarla todavía
    if (depAbierta && (b.estatus === 'en_curso' || b.estatus === 'hecho') && b.estatus !== original.estatus) e.estatus = `Espera a «${depAbierta.titulo}»`;
    // Spec: On Hold siempre con motivo. Tarea nueva siempre con proyecto, salvo si es Personal.
    if (b.estatus === 'bloqueado' && original.estatus !== 'bloqueado' && !(b.motivo || '').trim()) e.estatus = 'Escribe por qué queda en espera.';
    const personal = db.clientes.find((c) => c.id === b.cliente)?.privado || b.cliente === 'personal';
    if (esNueva && !personal && (!b.proyecto || String(b.proyecto).startsWith('g-'))) { e.proyecto = 'Elige el proyecto (o márcala como Personal).'; }
    setErrores(e);
    if (Object.values(e).some(Boolean)) { toast('No se guardó: ' + Object.values(e).find(Boolean)); return; }
    if (esNueva && dups.length && !dupOk) { setDupOk(true); toast('Ya existe una tarea parecida. Revísala o toca «Agregar de todos modos».'); return; }
    if (esNueva) {
      const a = crear(b, yo);
      toast(a.responsable === yo ? 'Listo' : `Asignada a ${responsable?.corto}`);
      return cerrar();
    }
    const cambios = {};
    Object.keys(b).forEach((k) => { if (JSON.stringify(b[k]) !== JSON.stringify(original[k])) cambios[k] = b[k]; });
    if (!Object.keys(cambios).length) return cerrar();
    // Cambiar la fecha es reprogramar: desde la 2.ª vez espera la aprobación del manager (la fecha no cambia mientras).
    if (cambios.fecha && !original.sinFecha) return pedirMotivo((m) => {
      const { fecha, ...resto } = cambios;
      if (Object.keys(resto).length) actualizar(b.id, resto, yo);
      const r = reprogramar(b.id, fecha, m, yo);
      toast(r.pendiente ? 'Enviado a aprobación de tu manager' : 'Guardado'); cerrar();
    });
    const aAprobar = cambios.estatus === 'hecho' && requiereAprobacion(b, yo);
    actualizar(b.id, cambios, yo);
    toast(aAprobar ? `Enviada a aprobación de ${db.personas.find((p) => p.id === b.aprobador)?.corto || 'quien aprueba'}` : 'Guardado'); cerrar();
  }

  const dias = [0, 1, 2, 3, 4].map((n) => sumarDias(hoy, n));
  const etiquetaDia = (f) => (f === hoy ? 'Hoy' : f === sumarDias(hoy, 1) ? 'Mañana' : fechaCorta(f).split(' ').slice(0, 2).join(' '));

  return html`
    <div class="velo" onClick=${intentarCerrar}></div>
    <aside class="cajon" role="dialog" aria-modal="true" aria-label=${esNueva ? 'Nueva actividad' : b.titulo} style=${`--c:${cliente?.color || 'var(--tinta-3)'}`}>
      <div class="cajon-cab">
        <button class=${'icon-btn' + (b.foco === hoy ? ' activo' : '')} aria-pressed=${b.foco === hoy} title="Foco de hoy" onClick=${() => {
          if (b.foco === hoy) return set('foco', null);
          const n = vigentes().filter((a) => a.responsable === b.responsable && a.foco === hoy && a.id !== b.id && a.estatus !== 'hecho').length;
          if (n >= 3) return toast('Máximo 3 en foco');
          set('foco', hoy);
        }}>${I('foco')}</button>
        <span class="cajon-ruta">${cliente && html`<${Migas} partes=${[{ t: cliente.nombre, href: '#/cliente/' + cliente.id }, ...(b.proyecto && !b.proyecto.startsWith('g-') && db.proyectos.find((p) => p.id === b.proyecto) ? [{ t: db.proyectos.find((p) => p.id === b.proyecto).nombre, href: '#/proyecto/' + b.proyecto }] : [{ t: 'Sin proyecto' }])]} />`}</span>
        ${!esNueva && (original.archivada
          ? html`<button class="icon-btn" title="Restaurar" onClick=${() => { restaurar(original.id, yo); toast('Restaurada'); cerrar(); }}>${I('reset')}</button>`
          : html`<button class="icon-btn" title="Eliminar" aria-label="Eliminar" onClick=${() => { archivar(original.id, yo); toast('Eliminada', { texto: 'Deshacer', f: () => restaurar(original.id, yo) }); cerrar(); }}>${I('papelera')}</button>`)}
        <button class="icon-btn" onClick=${intentarCerrar} aria-label="Cerrar">${I('x')}</button>
      </div>

      <div class="cajon-tit">
        <label class="ct-nombre" title="Toca para cambiar el nombre">
          <textarea ref=${titulo} class=${'titulo-campo' + (errores.titulo ? ' error' : '')} rows="2" placeholder="Nueva actividad" value=${b.titulo}
            onInput=${(e) => set('titulo', e.target.value)} aria-label="Nombre de la tarea"></textarea>
          <span class="ct-lapiz" aria-hidden="true">${I('editar')}</span></label>
        ${dups.length > 0 && html`<${AvisoDuplicada} lista=${dups} ctx=${{ yo, db, abrir }} salir=${cerrar} />`}
        ${aCargo}
        <${Raci} b=${b} set=${set} db=${db} yo=${yo} />
        <div class="cajon-resumen">
          <span class="cr-dato">${I('semana')}${b.sinFecha ? 'Sin fecha' : fechaCorta(b.fecha)}</span>
          ${b.fasePlan && html`<span class="cr-dato">${I('columnas')}${b.fasePlan}</span>`}
        </div>
      </div>

      <div class="cajon-cuerpo">
        ${!esNueva && html`<${AvisoAprobacion} a=${original} db=${db} yo=${yo} toast=${toast} cerrar=${cerrar} />`}

        <div class="estatus-fila" role="radiogroup" aria-label="Estatus">
          ${ESTATUS.map((s) => html`<button key=${s.id} role="radio" aria-checked=${b.estatus === s.id} title=${s.nombre}
            class=${'est' + (b.estatus === s.id ? ' on' : '')} onClick=${() => { set('estatus', s.id); if (s.id === 'hecho' && !b.entregaReal) setB((x) => ({ ...x, entregaReal: hoy, cierreAuto: false })); }}><${Anillo} estatus=${s.id} /><span>${s.nombre}</span></button>`)}
        </div>
        ${(errores.estatus || depAbierta) && html`<div class="aviso-dep">${I('cadena')}<span>${errores.estatus || depAbierta.titulo}</span></div>`}
        ${b.estatus === 'bloqueado' && html`<label class="campo motivo-espera"><span>¿Por qué queda en espera?</span><input class="control" value=${b.motivo || ''} placeholder="Ej. esperando CRC, esperando datos" onInput=${(e) => set('motivo', e.target.value)} /></label>`}
        ${!esNueva && original.fecha && vecesReprogramada(original) >= 1 && managerDe(original.responsable) && html`<p class="aviso-repro">${I('alerta')}Ya se reprogramó ${vecesReprogramada(original)} ${vecesReprogramada(original) === 1 ? 'vez' : 'veces'}: si cambias la fecha, queda pendiente hasta que la apruebe el manager.</p>`}

        ${!esNueva && archivos}

        <div class="fila-ico arriba" title="Fecha compromiso de entrega">
          ${I('semana')}
          <div class="fc-compromiso">
            <label class="fc-caja"><span>Fecha compromiso de entrega</span>
              <input type="date" class="control fecha-mini" value=${b.sinFecha ? '' : b.fecha} min=${rangoF?.inicio || ''} max=${rangoF?.fin || ''} onInput=${(e) => ponerFecha(e.target.value)} aria-label="Fecha compromiso de entrega" /></label>
            <div class="chips-scroll">
              ${dias.map((f) => html`<button key=${f} class="chip-op" aria-pressed=${!b.sinFecha && b.fecha === f} onClick=${() => ponerFecha(f)}>${etiquetaDia(f)}</button>`)}
            </div>
          </div>
        </div>
        ${rangoF && html`<p class=${'fase-rango' + (fueraF ? ' fuera' : '')}>${I(fueraF ? 'alerta' : 'semana')}${fueraF || `Fase «${b.fasePlan}»: ${textoRangoFase(rangoF)}`}</p>`}

        <div class="fila-ico fc-cierre" title="Fecha de cierre (en Notion: Fecha Entrega REAL)">
          ${I('bandera')}
          <label class="fc-caja"><span>Fecha de cierre</span>
            <input type="date" class="control fecha-mini" value=${b.entregaReal || ''} onInput=${(e) => setB((x) => ({ ...x, entregaReal: e.target.value || null, cierreAuto: false }))} aria-label="Fecha de cierre" /></label>
          ${b.entregaReal && b.estatus !== 'hecho' ? html`<button class="enlace" onClick=${() => setB((x) => ({ ...x, entregaReal: null, cierreAuto: false }))}>Quitar</button>` : b.estatus === 'hecho' ? html`<small class=${errores.entregaReal ? 'ac-error' : 'tenue'}>${errores.entregaReal || 'Obligatoria al terminarla'}</small>` : html`<small class="tenue">${b.estatus === 'hecho' ? 'Sin fecha de cierre' : 'Se pone sola al terminarla; aquí puedes elegirla antes'}</small>`}
        </div>

        <div class="fila-ico" title="Prioridad">
          ${I('alerta')}
          <div class="chips-scroll" role="radiogroup" aria-label="Prioridad">${PRIORIDADES.map((p) => html`<button key=${p.id} role="radio" class=${'chip-op pri-op pri-' + p.id} aria-checked=${b.prioridad === p.id} aria-pressed=${b.prioridad === p.id}
            onClick=${() => set('prioridad', b.prioridad === p.id ? null : p.id)}><i></i>${p.nombre}</button>`)}</div>
        </div>

        <div class="fila-ico" title="Hora">
          ${I('reloj')}
          ${b.bloque ? html`<div class="duo">
              <input type="time" class="control" value=${b.bloque.inicio} onInput=${(e) => set('bloque', { ...b.bloque, inicio: e.target.value })} aria-label="Hora" />
              <select class="control" value=${b.bloque.min} onChange=${(e) => set('bloque', { ...b.bloque, min: +e.target.value })} aria-label="Duración">
                ${[15, 30, 45, 60, 90, 120, 180, 240].map((m) => html`<option key=${m} value=${m}>${duracion(m)}</option>`)}
              </select>
              <button class="icon-btn" onClick=${() => set('bloque', null)} aria-label="Quitar hora">${I('x')}</button></div>`
            : html`<button class="chip-op" onClick=${() => set('bloque', { inicio: '10:00', min: 60 })}>${I('mas')}Hora</button>`}
        </div>

        ${(() => { // Plan del proyecto: fase y frente (se guardan también en Notion).
          const op = opcionesPlan();
          const conPlan = b.fasePlan || b.frente || vigentes().some((a) => a.proyecto === b.proyecto && (a.fasePlan || a.frente));
          if (!conPlan || !b.proyecto || String(b.proyecto).startsWith('g-')) return null;
          return html`<div class="fila-ico" title="Plan del proyecto">
            ${I('columnas')}
            <div class="duo plan-duo">
              <label class="campo-mini"><span>Fase</span><select class="control" value=${b.fasePlan || ''} onChange=${(e) => set('fasePlan', e.target.value || null)}><option value="">Sin fase</option>${(() => { const l = fasesProyecto(b.proyecto).map((f) => f.nombre); return b.fasePlan && !l.includes(b.fasePlan) ? [...l, b.fasePlan] : l; })().map((f) => html`<option key=${f} value=${f}>${f}</option>`)}</select></label>
              <label class="campo-mini"><span>Frente</span><select class="control" value=${b.frente || ''} onChange=${(e) => set('frente', e.target.value || null)}><option value="">Sin frente</option>${op.frentes.map((f) => html`<option key=${f} value=${f}>${f}</option>`)}</select></label>
            </div></div>`; })()}

        ${medicos().length > 0 && html`<div class="fila-ico" title="Médico">
          ${I('salud')}
          <div class="ac-caja"><p class="ac-ayuda">Médico <small>· solo ve esta tarea en su cuenta</small></p>
            <div class="ac-chips">${medicos().map((m) => { const dentro = (b.medicos || []).includes(m.id);
              return html`<button key=${m.id} class="per-op ac-op" aria-pressed=${dentro} onClick=${() => set('medicos', dentro ? (b.medicos || []).filter((x) => x !== m.id) : [...(b.medicos || []), m.id])}>
                <${Avatar} p=${m} />${m.corto}${dentro && html`<span class="ac-x" aria-hidden="true">×</span>`}${dentro && b.medicoListo?.[m.id] ? html`<small class="tenue"> · listo</small>` : null}</button>`; })}</div></div>
        </div>`}


        <div class="fila-ico" title="Cliente">
          ${I('clientes')}
          <${ListaClientes} clientes=${db.clientes.filter((c) => !c.privado || b.responsable === yo)} actual=${b.cliente}
            elegir=${(id) => setB((x) => ({ ...x, cliente: id, proyecto: db.proyectos.some((p) => p.id === x.proyecto && p.cliente === id) ? x.proyecto : 'g-' + id }))} />
        </div>

        <${LoQueNecesita} b=${b} set=${set} db=${db} yo=${yo} abrir=${abrir} />

        <div class="fila-ico arriba" title="Pasos">
          ${I('lista')}
          <div style="flex:1;min-width:0">
            <ul class="check-lista">${b.checklist.map((c) => html`<li key=${c.id}>
              <input type="checkbox" checked=${c.hecho} aria-label=${c.texto} onChange=${() => set('checklist', b.checklist.map((x) => (x.id === c.id ? { ...x, hecho: !x.hecho } : x)))} />
              <span class=${'txt' + (c.hecho ? ' hecho' : '')}>${c.texto}</span>
              <button class="quitar" aria-label=${`Quitar ${c.texto}`} onClick=${() => set('checklist', b.checklist.filter((x) => x.id !== c.id))}>${I('x')}</button></li>`)}</ul>
            <input class="control sutil" placeholder="+ Paso" value=${nuevoCheck} onInput=${(e) => setNuevoCheck(e.target.value)}
              onKeyDown=${(e) => { if (e.key === 'Enter' && nuevoCheck.trim()) { e.preventDefault(); set('checklist', [...b.checklist, { id: uid(), texto: nuevoCheck.trim(), hecho: false }]); setNuevoCheck(''); } }} aria-label="Nuevo paso" />
          </div>
        </div>

        <div class="mas-cuerpo">
          <label class="campo"><span>Proyecto</span>
            <select class=${'control' + (errores.proyecto ? ' error' : '')} value=${b.proyecto || ''} onChange=${(e) => set('proyecto', e.target.value || null)}>
              ${proyectos.map((p) => html`<option key=${p.id} value=${p.id}>${p.nombre}</option>`)}
            </select>${errores.proyecto && html`<small class="ac-error">${errores.proyecto}</small>`}</label>
          <div class="campo"><span>Esfuerzo</span>
            <div class="segmentado" role="radiogroup">${['S', 'M', 'L'].map((t) => html`<button key=${t} role="radio" aria-pressed=${b.esfuerzo === t} aria-checked=${b.esfuerzo === t} onClick=${() => set('esfuerzo', t)} title=${`≈ ${ESFUERZO_HORAS[t]} h`}>${t}</button>`)}</div></div>
          <label class="campo"><span>Se repite</span>
            <div class="duo">
              <select class="control" value=${b.repeticion.tipo} onChange=${(e) => set('repeticion', { ...b.repeticion, tipo: e.target.value })}>${REPETICION.map((r) => html`<option key=${r.id} value=${r.id}>${r.nombre}</option>`)}</select>
              ${b.repeticion.tipo === 'cada_n' && html`<input type="number" min="1" class="control" value=${b.repeticion.cada} onInput=${(e) => set('repeticion', { ...b.repeticion, cada: +e.target.value })} aria-label="Días" />`}
            </div></label>
          ${esNueva && html`<label class="campo"><span>Descripción</span><textarea class="control" rows="3" placeholder="De qué trata la tarea. Escribe @nombre para avisarle" value=${b.notas} onInput=${(e) => set('notas', e.target.value)}></textarea></label>`}
        </div>
        ${esNueva && archivos}

        ${!esNueva && html`<div class="cajon-final"><${DetalleTarea} a=${original} b=${b} set=${set} db=${db} /></div>`}

        ${!esNueva && (() => { const h = [...(original.historial || [])].reverse(); const corto = 5; return html`<section class="hist-final" aria-label="Historial">
          <div class="dt-cab"><span class="dt-et">Historial</span>${h.length > corto && html`<button class="enlace" onClick=${() => setVerHist(!verHist)}>${verHist ? 'Ver menos' : `Ver todo (${h.length})`}</button>`}</div>
          ${h.length ? html`<ul class="historial">${(verHist ? h : h.slice(0, corto)).map((x, i) => {
            const p = db.personas.find((y) => y.id === x.quien);
            return html`<li key=${i}><b>${p?.corto || '—'}</b> ${x.que}${x.motivo && html`<span class="motivo">${x.motivo}</span>`}<span class="cuando">${haceCuanto(x.cuando)}</span></li>`;
          })}</ul>` : html`<p class="dt-vacio">Sin movimientos todavía.</p>`}</section>`; })()}
      </div>

      <div class="cajon-pie">
        <button class="btn prim ancho" onClick=${guardar}>${esNueva ? (dups.length && dupOk ? 'Agregar de todos modos' : 'Agregar') : 'Guardar'}</button>
      </div>
    </aside>
    ${descartar && html`
      <div class="velo alto" onClick=${() => setDescartar(false)}></div>
      <div class="hoja chica" role="alertdialog" aria-modal="true" aria-label="Cambios sin guardar">
        <div class="hoja-asa"></div>
        <div class="fila-btn"><button class="btn" onClick=${() => setDescartar(false)}>Seguir</button><button class="btn peligro" onClick=${cerrar}>Descartar</button></div>
      </div>`}`;
}

// Hoja de motivo al mover una fecha: un toque y listo.
export function HojaMotivo({ cancelar, elegir }) {
  return html`
    <div class="velo alto" onClick=${cancelar}></div>
    <div class="hoja chica" role="dialog" aria-modal="true" aria-label="¿Por qué se mueve?">
      <div class="hoja-asa"></div>
      <div class="hoja-t">¿Por qué se mueve?</div>
      <div class="opciones-motivo">${MOTIVOS_FECHA.map((m) => html`<button key=${m} onClick=${() => elegir(m)}>${m}</button>`)}</div>
    </div>`;
}

// ---------- Detalle de la tarea (3 dic): de qué trata, datos del plan y el contenido de su página en Notion ----------
const cacheNotion = new Map();
function DetalleTarea({ a, b, set, db }) {
  const [editar, setEditar] = useState(false);
  const [notion, setNotion] = useState(() => cacheNotion.get(a.id) || null);
  const [cargando, setCargando] = useState(false);
  const [verTodo, setVerTodo] = useState(false);
  const [editaN, setEditaN] = useState(null); // texto en edición del contenido de Notion
  const [guardando, setGuardando] = useState(false);
  const cargar = (forzar) => {
    if (!a.notion || (!forzar && cacheNotion.has(a.id))) return;
    setCargando(true);
    colaborador('notion_detalle', { tarea: a.id }).then((r) => { const v = r?.ok ? r : { error: r?.error || 'No se pudo leer Notion.' }; cacheNotion.set(a.id, v); setNotion(v); })
      .catch(() => setNotion({ error: 'No se pudo leer Notion.' })).finally(() => setCargando(false));
  };
  useEffect(() => cargar(false), [a.id]);
  // Bloques → texto editable (un renglón por bloque; 2 espacios por nivel).
  const aTexto = (bl) => bl.map((x) => '  '.repeat(x.n || 0) + (x.t === 'divider' ? '---' : x.t === 'heading_1' ? '# ' : x.t === 'heading_2' ? '## ' : x.t === 'heading_3' ? '### '
    : x.t === 'to_do' ? (x.hecho ? '[x] ' : '[ ] ') : x.t === 'bulleted_list_item' ? '- ' : x.t === 'numbered_list_item' ? '1. ' : x.t === 'quote' || x.t === 'callout' ? '> ' : '') + (x.t === 'divider' ? '' : x.x)).join('\n');
  const guardarN = async () => {
    setGuardando(true);
    const r = await colaborador('notion_guardar_detalle', { tarea: a.id, texto: editaN }).catch((e) => ({ ok: false, error: e.message }));
    setGuardando(false);
    if (!r?.ok) return alert(r?.error || 'No se pudo guardar en Notion.');
    setEditaN(null); cacheNotion.delete(a.id); cargar(true);
  };
  const marcar = async (x) => {
    const antes = x.hecho; x.hecho = !antes; setNotion({ ...notion });
    const r = await colaborador('notion_marcar', { tarea: a.id, bloque: x.id, hecho: !antes }).catch(() => null);
    if (!r?.ok) { x.hecho = antes; setNotion({ ...notion }); }
  };
  const minuta = a.minuta && db.minutas.find((m) => m.id === a.minuta);
  const datos = [
    a.fasePlan && ['Fase', a.fasePlan], a.frente && ['Frente', a.frente], a.tipoActividad && ['Tipo', a.tipoActividad],
    a.diaPlan !== null && a.diaPlan !== undefined && ['Día del plan', `D+${a.diaPlan}`], a.origen && ['Origen', a.origen],
    minuta && ['Minuta', minuta.titulo], a.creada && ['Creada', haceCuanto(a.creada)],
  ].filter(Boolean);
  const bloques = notion?.bloques || [];
  const muchos = bloques.length > 12;
  const visibles = verTodo ? bloques : bloques.slice(0, 12);
  const enlaceNotion = (a.enlaces || []).find((e) => e.id === 'notion')?.url || notion?.url;
  return html`<section class="dt">
    <div class="dt-cab"><span class="dt-et">De qué trata</span>
      ${!editar && html`<button class="enlace" onClick=${() => setEditar(true)}>${b.notas ? 'Editar' : 'Agregar descripción'}</button>`}</div>
    ${editar
      ? html`<textarea class="control dt-edit" rows="5" autofocus placeholder="De qué trata, qué se entrega y cómo se sabe que está lista. Escribe @nombre para avisarle." value=${b.notas || ''} onInput=${(e) => set('notas', e.target.value)}></textarea>
        <button class="enlace" onClick=${() => setEditar(false)}>Listo (se guarda con «Guardar»)</button>`
      : b.notas ? html`<p class="dt-txt">${conEnlaces(b.notas)}</p>` : html`<p class="dt-vacio">Sin descripción.</p>`}
    ${datos.length > 0 && html`<dl class="dt-datos">${datos.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`}
    ${a.notion && html`<div class="dt-notion">
      <div class="dt-cab"><span class="dt-et">Contenido de la tarea <small>(se guarda en Notion)</small></span>
        <span class="dt-acc">${notion && !notion.error && editaN === null && (notion.editable !== false
          ? html`<button class="enlace" onClick=${() => setEditaN(aTexto(bloques))}>${bloques.length ? 'Editar' : 'Escribir'}</button>`
          : html`<small class="tenue" title="Tiene tablas, imágenes u otros bloques que el Portal no puede reescribir sin perderlos">Tiene tablas o imágenes</small>`)}
        ${enlaceNotion && html`<a class="enlace" href=${enlaceNotion} target="_blank" rel="noopener">Notion ${I('externo')}</a>`}</span></div>
      ${editaN !== null ? html`<div class="dt-editor">
          <textarea class="control dt-edit" rows=${Math.min(22, Math.max(6, editaN.split('\n').length + 2))} value=${editaN} onInput=${(e) => setEditaN(e.target.value)} disabled=${guardando}></textarea>
          <p class="dt-ayuda">Un renglón por punto. <code>- </code> viñeta · <code>[ ] </code> pendiente · <code>[x] </code> hecho · <code># </code> título · <code>> </code> nota · dos espacios al inicio para meterlo un nivel.</p>
          <div class="dt-botones"><button class="btn chico prim" disabled=${guardando} onClick=${guardarN}>${guardando ? 'Guardando en Notion…' : 'Guardar en Notion'}</button>
            <button class="btn chico" disabled=${guardando} onClick=${() => setEditaN(null)}>Cancelar</button></div></div>`
      : cargando ? html`<p class="dt-vacio">Leyendo Notion…</p>`
        : notion?.error ? html`<p class="dt-vacio">${notion.error}</p>`
        : !bloques.length ? html`<p class="dt-vacio">Aún no tiene contenido. Toca «Escribir» para agregarlo.</p>`
        : html`<div class="dt-bloques">${visibles.map((x, i) => {
            const pad = `--n:${x.n || 0}`;
            if (x.t === 'divider') return html`<hr key=${i} />`;
            if (/^heading/.test(x.t)) return html`<p key=${i} class="dt-h" style=${pad}>${x.x}</p>`;
            if (x.t === 'to_do') return html`<p key=${i} class=${'dt-li dt-todo' + (x.hecho ? ' hecho' : '')} style=${pad}><button class="dt-caja" title=${x.hecho ? 'Desmarcar' : 'Marcar como hecho'} onClick=${() => marcar(x)}>${x.hecho ? '☑' : '☐'}</button> ${x.x}</p>`;
            if (x.t === 'bulleted_list_item' || x.t === 'numbered_list_item' || x.t === 'toggle') return html`<p key=${i} class="dt-li" style=${pad}>• ${x.x}</p>`;
            if (x.t === 'callout' || x.t === 'quote') return html`<p key=${i} class="dt-nota" style=${pad}>${x.x}</p>`;
            return html`<p key=${i} class="dt-p" style=${pad}>${x.x}</p>`;
          })}
          ${muchos && html`<button class="enlace" onClick=${() => setVerTodo(!verTodo)}>${verTodo ? 'Ver menos' : `Ver todo (${bloques.length})`}</button>`}</div>`}
    </div>`}
  </section>`;
}

// Cliente de la tarea (Adán, 11 dic): lista vertical con buscador, no chips de lado a lado:
// en la Mac, deslizar de lado en la fila de chips regresaba la página.
function ListaClientes({ clientes, actual, elegir }) {
  const [abierta, setAbierta] = useState(false);
  const [q, setQ] = useState('');
  const c = clientes.find((x) => x.id === actual);
  const norm = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lista = clientes.filter((x) => norm(x.nombre).includes(norm(q)));
  if (!abierta) return html`<button class="lc-actual" style=${`--c:${c?.color || 'var(--tinta-3)'}`} onClick=${() => setAbierta(true)} aria-haspopup="listbox">
    <i></i><span>${c?.nombre || 'Elige el cliente'}</span><small>Cambiar</small></button>`;
  return html`<div class="lc-caja">
    <input class="control lc-buscar" autofocus placeholder="Buscar cliente" value=${q} onInput=${(e) => setQ(e.target.value)} aria-label="Buscar cliente"
      onKeyDown=${(e) => { if (e.key === 'Escape') { e.stopPropagation(); setAbierta(false); } if (e.key === 'Enter' && lista[0]) { elegir(lista[0].id); setAbierta(false); setQ(''); } }} />
    <ul class="lc-lista" role="listbox" aria-label="Clientes">${lista.map((x) => html`<li key=${x.id}><button role="option" aria-selected=${x.id === actual} style=${`--c:${x.color}`}
      onClick=${() => { elegir(x.id); setAbierta(false); setQ(''); }}><i></i><span>${x.nombre}</span>${x.id === actual ? html`<small>Actual</small>` : null}</button></li>`)}
      ${!lista.length && html`<li class="tenue lc-vacio">Ningún cliente con «${q}»</li>`}</ul>
  </div>`;
}
