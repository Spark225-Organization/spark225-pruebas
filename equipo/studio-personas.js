// Spark Studio · 22 dic: «Personas y automático» en la ficha del cliente.
// - Personas de la marca: el vocero, los médicos… con 4 a 10 fotos reales de referencia (Storage privado) y su autorización por escrito.
//   Sin autorización, el puente se niega a usar su cara. Con médicos, cada pieza donde aparecen necesita su visto bueno (COFEPRIS).
// - Modo automático: cada semana el puente toma lo que falta del calendario, Claude decide tema, copy y foto, Gemini genera la foto
//   (con la cara de la persona si aplica) y la pieza llega sola a «Por aprobar». Nada se publica solo.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612111700';
import { guardarMarca, nuevoIdStudio, nube, store } from './store.js?v=202612111700';
import { subirArchivoStudio, borrarArchivoStudio } from './nube.js?v=202612111700';
import { miniaturaDe } from './studio.js?v=202612111700';
import { fotosIA, NOMBRE_MOTOR } from './studio-conexiones.js?v=202612111700';

export const ROLES = ['Vocero o director', 'Médico', 'Colaborador', 'Embajador', 'Otro'];
export const personasListas = (m) => (m?.personas || []).filter((x) => x.autorizacion?.si && (x.fotos || []).length);


function Persona({ m, x, yo, toast, abierta, abrir }) {
  const [subiendo, setSubiendo] = useState(0);
  // Se lee la marca al momento de guardar: las fotos tardan en subir y la ficha pudo cambiar mientras.
  const actual = () => (store.get().studio_marcas || []).find((y) => y.id === m.id) || m;
  const cambiar = (c) => { const mm = actual(); guardarMarca({ ...mm, personas: (mm.personas || []).map((y) => (y.id === x.id ? { ...y, ...c } : y)) }, yo); };
  const fotos = x.fotos || [];
  const subir = async (files) => {
    if (!nube.activa) return toast('Necesitas sesión en la nube para subir fotos');
    const lista = [...files].filter((f) => /^image\/(jpeg|png|webp|heic)/.test(f.type)).slice(0, 10 - fotos.length);
    if (!lista.length) return toast('Sube fotos JPG o PNG');
    setSubiendo(lista.length);
    const nuevas = [];
    for (const f of lista) {
      try {
        const ruta = `${m.id}/personas/${x.id}/${nuevoIdStudio('f')}.${(f.name.split('.').pop() || 'jpg').toLowerCase()}`;
        await subirArchivoStudio(ruta, f);
        nuevas.push({ ruta, mime: f.type, miniatura: await miniaturaDe(f) });
      } catch { toast(`No se pudo subir «${f.name}»`); }
      setSubiendo((n) => n - 1);
    }
    cambiar({ fotos: [...((actual().personas || []).find((y) => y.id === x.id)?.fotos || []), ...nuevas] });
  };
  const quitarFoto = (f) => { borrarArchivoStudio(f.ruta).catch(() => {}); cambiar({ fotos: fotos.filter((y) => y.ruta !== f.ruta) }); };
  const quitar = () => {
    if (!confirm(`¿Quitar a ${x.nombre || 'esta persona'} y borrar sus fotos?`)) return;
    fotos.forEach((f) => borrarArchivoStudio(f.ruta).catch(() => {}));
    guardarMarca({ ...m, personas: (m.personas || []).filter((y) => y.id !== x.id) }, yo);
  };
  const lista = x.autorizacion?.si && fotos.length >= 1;
  return html`<li class=${'pe-card' + (abierta ? ' abierta' : '')}>
    <button class="pe-cab" onClick=${abrir}>
      <span class="pe-cara">${fotos[0]?.miniatura ? html`<img src=${fotos[0].miniatura} alt="" />` : I('persona')}</span>
      <span class="pe-nom"><b>${x.nombre || 'Sin nombre'}</b><small>${x.rol || 'Sin rol'} · ${fotos.length} foto${fotos.length === 1 ? '' : 's'}</small></span>
      <em class=${'cx-estado ' + (lista ? 'ok' : 'falta')}>${lista ? 'Lista para IA' : !x.autorizacion?.si ? 'Falta autorización' : 'Faltan fotos'}</em>
    </button>
    ${abierta && html`<div class="pe-cuerpo">
      <div class="fi-fila">
        <label class="ob-campo"><span>Nombre</span><input class="control" value=${x.nombre || ''} onChange=${(e) => cambiar({ nombre: e.target.value.trim() })} /></label>
        <label class="ob-campo"><span>Rol</span><select class="control" value=${x.rol || ''} onChange=${(e) => cambiar({ rol: e.target.value, medico: e.target.value === 'Médico' })}>
          <option value="">Elige…</option>${ROLES.map((r) => html`<option key=${r} value=${r}>${r}</option>`)}</select></label>
      </div>
      <label class="ob-campo"><span>Cómo se presenta (opcional)</span><input class="control" placeholder="Ej. traje azul marino sin corbata; bata blanca con su nombre bordado" value=${x.descripcion || ''} onChange=${(e) => cambiar({ descripcion: e.target.value })} /></label>
      <p class="ml-etq">Fotos de referencia</p>
      <p class="st-meta">De 4 a 10 fotos recientes: cara visible, buena luz, distintos ángulos, sin lentes oscuros ni filtros. Entre mejores las fotos, más se parece.</p>
      <div class="pe-fotos">
        ${fotos.map((f) => html`<span key=${f.ruta} class="pe-foto"><img src=${f.miniatura} alt="" /><button aria-label="Quitar foto" onClick=${() => quitarFoto(f)}>${I('x')}</button></span>`)}
        ${fotos.length < 10 && html`<label class="pe-foto pe-mas">${subiendo ? html`<span class="carga-giro"></span>` : I('mas')}<input type="file" accept="image/*" multiple hidden onChange=${(e) => subir(e.target.files)} /></label>`}
      </div>
      <label class="st-check pe-aut"><input type="checkbox" checked=${!!x.autorizacion?.si} onChange=${(e) => cambiar({ autorizacion: e.target.checked ? { si: true, fecha: new Date().toISOString(), por: yo } : { si: false } })} />
        <span><b>Tengo su autorización por escrito</b> para usar su imagen y generar fotos con IA para publicidad de esta marca.${x.autorizacion?.si ? ` Marcada el ${new Date(x.autorizacion.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}.` : ''}</span></label>
      ${x.medico && html`<p class="st-meta pe-aviso">Es médico: cada pieza donde aparezca necesita su visto bueno antes de publicar, y la imagen nunca lo muestra recomendando un producto (COFEPRIS).</p>`}
      <button class="btn sr-sec pe-quitar" onClick=${quitar}>${I('basura')}Quitar persona</button>
    </div>`}
  </li>`;
}

export function PersonasAuto({ m, yo, db, toast }) {
  const [abierta, setAbierta] = useState(null);
  const a = m.auto || {};
  const ca = (c) => guardarMarca({ ...m, auto: { ...a, ...c } }, yo);
  const nueva = () => {
    const id = nuevoIdStudio('pe');
    guardarMarca({ ...m, personas: [...(m.personas || []), { id, nombre: '', rol: '', fotos: [], autorizacion: { si: false } }] }, yo);
    setAbierta(id);
  };
  const listas = personasListas(m);
  const fIA = fotosIA(db);
  const gem = fIA.listo;
  const chats = Object.entries(m.ia_chats || {}).flatMap(([quien, c]) => Object.entries(c || {}).map(([srv, url]) => ({ quien, srv, url })));
  return html`<section class="pt-panel fi-sitio">
      <div class="pe-tit"><h2 class="fi-h2">Modo automático</h2>
        <button class=${'cx-switch' + (a.activo ? ' on' : '')} role="switch" aria-checked=${a.activo ? 'true' : 'false'} aria-label="Modo automático" onClick=${() => { ca({ activo: !a.activo, desde: a.desde || new Date().toISOString() }); toast(a.activo ? 'Modo automático apagado' : 'Modo automático prendido: Claude empieza en la próxima hora'); }}><i></i></button></div>
      <p class="st-meta">Cada semana Claude toma lo que viene en el calendario (y si no hay nada, propone la parrilla), escribe el copy, decide la foto, Gemini o ChatGPT la genera con tu sesión y Claude diseña la pieza con la marca. Todo llega a «Por aprobar»; nada se publica solo.</p>
      <div class="fi-fila">
        <label class="ob-campo"><span>Piezas por semana</span><select class="control" value=${a.porSemana || 3} onChange=${(e) => ca({ porSemana: +e.target.value })}>${[1, 2, 3, 4, 5, 7, 10].map((n) => html`<option key=${n} value=${n}>${n}</option>`)}</select></label>
        <label class="st-check"><input type="checkbox" checked=${a.fotos !== false} onChange=${(e) => ca({ fotos: e.target.checked })} /><span>Fotos con IA (Gemini o ChatGPT)</span></label>
        <label class="st-check"><input type="checkbox" checked=${a.personas !== false} onChange=${(e) => ca({ personas: e.target.checked })} /><span>Usar a las personas de la marca</span></label>
      </div>
      <ul class="ws-checks">
        <li class=${gem ? 'ok' : 'mal'}>${gem ? `Fotos con ${fIA.motores.map((x) => NOMBRE_MOTOR[x]).join(' y ')} en una Mac del puente` : html`Falta abrir sesión de Gemini o ChatGPT: <a href="#/studio/conexiones">Conexiones › Abrir sesión en mi Mac</a>`}</li>
        <li class=${listas.length ? 'ok' : 'gris'}>${listas.length ? `${listas.length} persona${listas.length > 1 ? 's' : ''} lista${listas.length > 1 ? 's' : ''} para salir en las fotos` : 'Sin personas listas: las fotos saldrán sin caras reconocibles'}</li>
        <li class=${m.aprueba ? 'ok' : 'gris'}>${m.aprueba ? 'Las piezas llegan a quien aprueba este cliente' : 'Las piezas llegan a un administrador (puedes elegir quién aprueba en Identidad)'}</li>
      </ul>
      ${chats.length > 0 && html`<p class="st-meta">Conversación de este cliente: ${chats.map((c, i) => html`${i ? ' · ' : ''}<a key=${c.url} href=${c.url} target="_blank" rel="noopener">${NOMBRE_MOTOR[c.srv] || c.srv} (${(store.get().personas || []).find((p) => p.id === c.quien)?.corto || c.quien})</a>`)}. Ábrela con la misma cuenta para ver o seguir las fotos.</p>`}
    </section>
    <section class="pt-panel fi-sitio">
      <div class="pe-tit"><h2 class="fi-h2">Personas de la marca</h2><button class="btn" onClick=${nueva}>${I('mas')}Agregar persona</button></div>
      <p class="st-meta">Quien da la cara por la marca: el vocero, los médicos, el equipo. Con sus fotos, la IA los pone en escenas reales para que la publicidad no se vea plana.</p>
      ${(m.personas || []).length === 0 && html`<p class="pt-vacio">Todavía no hay personas. Agrega al vocero o a los médicos con su autorización.</p>`}
      <ul class="pe-lista">${(m.personas || []).map((x) => html`<${Persona} key=${x.id} m=${m} x=${x} yo=${yo} toast=${toast} abierta=${abierta === x.id} abrir=${() => setAbierta(abierta === x.id ? null : x.id)} />`)}</ul>
    </section>`;
}
