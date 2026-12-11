// Estado de un proyecto o de un cliente (2 dic): En curso, En pausa, Terminado, Cancelado, Archivar y Papelera.
// El cambio lo hace la función «colaborador» y queda también en Notion (Fase en Master Proyectos, Etapa en Clients).
// Archivar solo lo oculta en el Portal. La papelera manda la página de Notion a su papelera (se recupera 30 días).
import { html, useState, useEffect, useRef } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar } from './ui.js?v=202612111300';
import { esAdmin, tienePoder, mismaPersona, renombrarProyectoLocal } from './store.js?v=202612111300';
import { colaborador } from './nube.js?v=202612111300';

const OPC = {
  proyecto: [
    { id: 'en_evaluacion', nombre: 'En evaluación' }, { id: 'por_iniciar', nombre: 'Por iniciar' }, { id: 'en_curso', nombre: 'En curso' }, { id: 'en_pausa', nombre: 'En pausa' },
    { id: 'terminado', nombre: 'Terminado' }, { id: 'cancelado', nombre: 'Cancelado', motivo: true },
  ],
  cliente: [{ id: 'activo', nombre: 'Activo (en curso)' }, { id: 'pausado', nombre: 'En pausa' }, { id: 'terminado', nombre: 'Terminado' }],
};

export const puedeAdministrar = (yo) => esAdmin(yo) || tienePoder(yo, 'administrador');
export const puedeCambiarEstado = (obj, yo) => puedeAdministrar(yo) || mismaPersona(obj?.responsable, yo);

export function etiquetaEstado(tipo, obj) {
  if (!obj) return '';
  if (obj.archivado) return 'Archivado';
  if (tipo === 'proyecto') return obj.cancelado ? 'Cancelado' : ({ en_evaluacion: 'En evaluación', por_iniciar: 'Por iniciar', en_curso: 'En curso', en_pausa: 'En pausa', terminado: 'Terminado' })[obj.fase || 'en_curso'];
  return ({ activo: 'Activo', pausado: 'En pausa', terminado: 'Terminado', potencial: 'Potencial', perdido: 'Perdido' })[obj.etapaNotion || obj.estadoPortal] || '';
}

export function MenuEstado({ tipo, obj, ctx }) {
  const { yo, toast } = ctx;
  const [abierto, setAbierto] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const caja = useRef();
  useEffect(() => {
    if (!abierto) return;
    const f = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
    const k = (e) => e.key === 'Escape' && setAbierto(false);
    addEventListener('pointerdown', f); addEventListener('keydown', k);
    return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', k); };
  }, [abierto]);
  if (!obj || !puedeCambiarEstado(obj, yo)) return null;
  const actual = tipo === 'proyecto' ? (obj.cancelado ? 'cancelado' : obj.fase || 'en_curso') : obj.etapaNotion || obj.estadoPortal;
  const nombre = tipo === 'proyecto' ? 'proyecto' : 'cliente';

  const hacer = async (accion, datos, listo) => {
    setTrabajando(true); setAbierto(false);
    const r = await colaborador(accion, datos).catch((e) => ({ ok: false, error: e.message }));
    setTrabajando(false);
    if (!r?.ok) return toast(r?.error || 'No se pudo hacer el cambio.');
    toast(listo);
  };
  const cambiar = (o) => {
    if (o.id === actual) return setAbierto(false);
    let motivo = null;
    if (o.motivo) { motivo = prompt(`¿Por qué se cancela «${obj.nombre}»?`); if (!motivo || !motivo.trim()) return; }
    hacer(tipo === 'proyecto' ? 'proyecto_estado' : 'cliente_estado', { id: obj.id, estado: o.id, motivo }, `Listo: ${obj.nombre} queda ${o.nombre.toLowerCase()}. También se cambió en Notion.`);
  };
  const archivar = () => hacer(tipo === 'proyecto' ? 'proyecto_estado' : 'cliente_estado', { id: obj.id, estado: obj.archivado ? 'reactivar' : 'archivado' },
    obj.archivado ? `${obj.nombre} vuelve a la vista normal.` : `${obj.nombre} se archivó: ya no sale en la vista normal (filtro «Archivados»).`);
  // Carlos 7 dic: «una vez creado el proyecto no puedo actualizar el nombre». También desde este menú.
  const renombrar = async () => {
    setAbierto(false);
    const n = (prompt('Nuevo nombre del proyecto', obj.nombre) || '').trim();
    if (!n || n === obj.nombre) return;
    setTrabajando(true);
    const r = obj.notionId ? await colaborador('proyecto_renombrar', { id: obj.id, nombre: n }).catch((e) => ({ ok: false, error: e.message })) : { ok: true };
    setTrabajando(false);
    if (!r?.ok) return toast(r?.error || 'No se pudo cambiar el nombre.');
    const l = renombrarProyectoLocal(obj.id, n, yo);
    toast(l.ok ? (obj.notionId ? 'Nombre cambiado. También en Notion.' : 'Nombre cambiado') : l.motivo);
  };
  const papelera = () => {
    if (!confirm(`¿Mandar «${obj.nombre}» a la papelera? Sale del Portal y en Notion va a la papelera; se puede recuperar durante 30 días desde Panel de administrador › Papelera.`)) return;
    hacer('papelera', { coleccion: tipo === 'proyecto' ? 'proyectos' : 'clientes', id: obj.id }, `${obj.nombre} está en la papelera.`).then(() => { location.hash = tipo === 'proyecto' ? '#/proyectos' : '#/clientes'; });
  };

  return html`<div class="me-caja" ref=${caja}>
    <button class="btn" aria-haspopup="menu" aria-expanded=${abierto} disabled=${trabajando} onClick=${() => setAbierto(!abierto)}>
      ${I('ajustes')}<span>${trabajando ? 'Guardando…' : `Estado: ${etiquetaEstado(tipo, obj) || '—'}`}</span>${I('flecha', abierto ? 'rot-arriba' : 'rot-abajo')}</button>
    ${abierto && html`<div class="me-menu" role="menu" aria-label=${`Estado del ${nombre}`}>
      <p class="me-t">Estado del ${nombre} <small>(también cambia en Notion)</small></p>
      ${OPC[tipo].map((o) => html`<button key=${o.id} role="menuitemradio" aria-checked=${actual === o.id} class=${actual === o.id ? 'activo' : ''} onClick=${() => cambiar(o)}>
        <i class=${'me-punto e-' + o.id}></i>${o.nombre}${o.motivo ? html`<small>pide motivo</small>` : null}</button>`)}
      <hr />
      ${tipo === 'proyecto' && !String(obj.id).startsWith('g-') && html`<button role="menuitem" onClick=${renombrar}>${I('editar')}Cambiar el nombre</button>`}
      <button role="menuitem" onClick=${archivar}>${I('archivo')}${obj.archivado ? 'Sacar del archivo' : 'Archivar'}<small>${obj.archivado ? '' : 'solo en el Portal'}</small></button>
      ${puedeAdministrar(yo) && html`<button role="menuitem" class="peligro" onClick=${papelera}>${I('basura')}Mandar a la papelera</button>`}
    </div>`}
  </div>`;
}

// ---------- Responsable del proyecto o del cliente (spec 2 dic, punto 2) ----------
// Independiente del responsable de cada tarea. Se guarda también en Notion: Project Owner o Account Owner.
export function ElegirResponsable({ tipo, obj, ctx }) {
  const { db, yo, toast } = ctx;
  const [guardando, setGuardando] = useState(false);
  const r = db.personas.find((p) => p.id === obj?.responsable);
  const etq = tipo === 'proyecto' ? 'Responsable del proyecto' : 'Responsable del cliente';
  if (!obj) return null;
  if (!puedeCambiarEstado(obj, yo)) return html`<span class="ca-quien">${r ? html`<${Avatar} p=${r} />${etq}: ${r.id === yo ? 'tú' : r.corto}` : `${etq}: sin asignar`}</span>`;
  const cambiar = async (e) => {
    const persona = e.target.value; if (!persona || persona === obj.responsable) return;
    setGuardando(true);
    const res = await colaborador('responsable', { coleccion: tipo === 'proyecto' ? 'proyectos' : 'clientes', id: obj.id, persona }).catch((x) => ({ ok: false, error: x.message }));
    setGuardando(false);
    if (!res?.ok) return toast(res?.error || 'No se pudo cambiar el responsable.');
    toast(`${etq}: ${db.personas.find((p) => p.id === persona)?.corto}${res.enNotion ? ' (también en Notion)' : ''}`);
  };
  return html`<label class="ca-quien er-caja">${r ? html`<${Avatar} p=${r} />` : null}<span>${etq}:</span>
    <select class="control chico" value=${obj.responsable || ''} disabled=${guardando} onChange=${cambiar} aria-label=${etq}>
      ${!obj.responsable && html`<option value="">Sin asignar</option>`}
      ${db.personas.filter((p) => !p.suspendido && !p.espejoDe).map((p) => html`<option key=${p.id} value=${p.id}>${p.id === yo ? `${p.corto} (tú)` : p.corto}</option>`)}
    </select></label>`;
}

// ---------- Logotipo del cliente: clic en el logo para cargarlo o reemplazarlo ----------
const reducirLogo = (archivo) => new Promise((ok, mal) => {
  const img = new Image(); const url = URL.createObjectURL(archivo);
  img.onload = () => { const lado = 256, k = Math.min(1, lado / Math.max(img.width, img.height)); const cv = document.createElement('canvas');
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url); ok(cv.toDataURL('image/png')); };
  img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No pude leer esa imagen.')); };
  img.src = url;
});
export function LogoEditable({ c, ctx, children }) {
  const { yo, toast } = ctx;
  const entrada = useRef();
  if (!c || !puedeCambiarEstado(c, yo)) return children;
  const subir = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('Elige una imagen (PNG, JPG o WebP).');
    try {
      const logo = await reducirLogo(f);
      const r = await colaborador('logo', { id: c.id, logo });
      toast(r?.ok ? 'Logotipo actualizado' : r?.error || 'No se pudo guardar el logotipo.');
    } catch (x) { toast(x.message); }
  };
  const quitar = async () => { if (!confirm('¿Quitar el logotipo? Se verán las iniciales.')) return; const r = await colaborador('logo', { id: c.id, logo: null }); toast(r?.ok ? 'Logotipo quitado' : r?.error); };
  return html`<span class="le-caja"><button class="le-btn" title="Cargar o reemplazar el logotipo" onClick=${() => entrada.current?.click()}>${children}<span class="le-ico">${I('editar')}</span></button>
    ${c.logo && html`<button class="enlace le-quitar" onClick=${quitar}>Quitar logo</button>`}
    <input ref=${entrada} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange=${subir} /></span>`;
}
