// Estado de un proyecto o de un cliente (2 dic): En curso, En pausa, Terminado, Cancelado, Archivar y Papelera.
// El cambio lo hace la función «colaborador» y queda también en Notion (Fase en Master Proyectos, Etapa en Clients).
// Archivar solo lo oculta en el Portal. La papelera manda la página de Notion a su papelera (se recupera 30 días).
import { html, useState, useEffect, useRef } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612022215';
import { esAdmin, tienePoder } from './store.js?v=202612022215';
import { colaborador } from './nube.js?v=202612022215';

const OPC = {
  proyecto: [
    { id: 'por_iniciar', nombre: 'Por iniciar' }, { id: 'en_curso', nombre: 'En curso' }, { id: 'en_pausa', nombre: 'En pausa' },
    { id: 'terminado', nombre: 'Terminado' }, { id: 'cancelado', nombre: 'Cancelado', motivo: true },
  ],
  cliente: [{ id: 'activo', nombre: 'Activo (en curso)' }, { id: 'pausado', nombre: 'En pausa' }, { id: 'terminado', nombre: 'Terminado' }],
};

export const puedeAdministrar = (yo) => esAdmin(yo) || tienePoder(yo, 'administrador');
export const puedeCambiarEstado = (obj, yo) => puedeAdministrar(yo) || obj?.responsable === yo;

export function etiquetaEstado(tipo, obj) {
  if (!obj) return '';
  if (obj.archivado) return 'Archivado';
  if (tipo === 'proyecto') return obj.cancelado ? 'Cancelado' : ({ por_iniciar: 'Por iniciar', en_curso: 'En curso', en_pausa: 'En pausa', terminado: 'Terminado' })[obj.fase || 'en_curso'];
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
      <button role="menuitem" onClick=${archivar}>${I('archivo')}${obj.archivado ? 'Sacar del archivo' : 'Archivar'}<small>${obj.archivado ? '' : 'solo en el Portal'}</small></button>
      ${puedeAdministrar(yo) && html`<button role="menuitem" class="peligro" onClick=${papelera}>${I('basura')}Mandar a la papelera</button>`}
    </div>`}
  </div>`;
}
