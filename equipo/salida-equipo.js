// «Se va del equipo» (3 dic): reparte de una vez el trabajo abierto de alguien que deja Spark.
// Tareas por proyecto (destino sugerido: quien lleva el proyecto), sale de donde colabora, proyectos y clientes
// que coordinaba pasan a otra persona (también en Notion), y opcionalmente se suspende su acceso.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I, Avatar } from './ui.js?v=202612111100';
import { trabajoDe, salidaEquipo } from './store.js?v=202612111100';
import { colaborador, cambiarPerfilAdmin } from './nube.js?v=202612111100';

export function SalidaEquipo({ p, ctx, cerrar, alTerminar }) {
  const { db, yo, toast } = ctx;
  const t = trabajoDe(p.id);
  const activas = db.personas.filter((x) => x.id !== p.id && !x.suspendido && !x.espejoDe && x.permiso !== 'medico');
  const valida = (id) => activas.some((x) => x.id === id);
  const proy = (id) => db.proyectos.find((x) => x.id === id);
  const cli = (id) => db.clientes.find((x) => x.id === id)?.nombre || '';

  // Tareas agrupadas por proyecto; el destino natural es quien lleva el proyecto (si no es quien se va).
  const grupos = Object.values(t.responsable.reduce((m, a) => {
    const k = a.proyecto || '__sin';
    (m[k] ||= { id: k, nombre: proy(a.proyecto)?.nombre || 'Sin proyecto', cliente: cli(proy(a.proyecto)?.cliente || a.cliente), natural: valida(proy(a.proyecto)?.responsable) ? proy(a.proyecto).responsable : '', tareas: [] }).tareas.push(a);
    return m;
  }, {})).sort((a, b) => b.tareas.length - a.tareas.length);

  const [general, setGeneral] = useState('');
  const [porGrupo, setPorGrupo] = useState({});
  const [porTarea, setPorTarea] = useState({});
  const [porDueno, setPorDueno] = useState({});
  const [abierto, setAbierto] = useState(null);
  const [quitarColabora, setQuitarColabora] = useState(true);
  const [suspender, setSuspender] = useState(!p.suspendido);
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  const destinoGrupo = (g) => porGrupo[g.id] || g.natural || general;
  const destinoTarea = (g, a) => porTarea[a.id] || destinoGrupo(g);
  const duenos = [...t.proyectos.map((x) => ({ ...x, col: 'proyectos', tipo: 'Proyecto' + (cli(x.cliente) ? ' · ' + cli(x.cliente) : '') })), ...t.clientes.map((x) => ({ ...x, col: 'clientes', tipo: 'Cliente' }))];
  const destinoDueno = (d) => porDueno[d.col + d.id] || general;
  const corto = (id) => db.personas.find((x) => x.id === id)?.corto || '';
  const nada = !t.responsable.length && !t.colabora.length && !duenos.length;

  const elegir = (valor, cambiar, vacio) => html`<select class="control chico" value=${valor} onChange=${(e) => cambiar(e.target.value)}>
    <option value="">${vacio}</option>${activas.map((x) => html`<option key=${x.id} value=${x.id}>${x.id === yo ? `${x.corto} (tú)` : x.corto}</option>`)}</select>`;

  const aplicar = async () => {
    setError('');
    const faltan = grupos.flatMap((g) => g.tareas.filter((a) => !destinoTarea(g, a)));
    if (faltan.length) return setError(`Falta elegir a quién pasan ${faltan.length} ${faltan.length === 1 ? 'tarea' : 'tareas'}. Elige un destino general o uno por proyecto.`);
    const sinDueno = duenos.filter((d) => !destinoDueno(d));
    if (sinDueno.length) return setError(`Elige quién toma ${sinDueno.map((d) => `«${d.nombre}»`).join(', ')}.`);
    if (!motivo.trim()) return setError('Escribe el motivo (queda en la bitácora).');
    setOcupado(true);
    try {
      const destinos = {};
      grupos.forEach((g) => g.tareas.forEach((a) => { destinos[a.id] = destinoTarea(g, a); }));
      const { movidas, quitadas } = salidaEquipo(p.id, destinos, quitarColabora, yo, motivo.trim());
      const fallos = [];
      let enNotion = 0;
      for (const d of duenos) {
        const r = await colaborador('responsable', { coleccion: d.col, id: d.id, persona: destinoDueno(d) }).catch((x) => ({ ok: false, error: x.message }));
        if (!r?.ok) fallos.push(`${d.nombre}: ${r?.error || 'error'}`); else if (r.enNotion) enNotion++;
      }
      if (suspender && !p.suspendido) await cambiarPerfilAdmin(p.id, { suspendido: true });
      ctx.registrar('personas: salida del equipo', { objeto: p.email, motivo: motivo.trim(), despues: { tareas: movidas, colaborador: quitadas, duenos: duenos.length - fallos.length, suspendido: suspender } });
      toast(`Listo: ${movidas} ${movidas === 1 ? 'tarea pasó' : 'tareas pasaron'}${quitadas ? `, salió de ${quitadas} como colaborador` : ''}${duenos.length ? `, ${duenos.length - fallos.length} de ${duenos.length} proyectos/clientes con nuevo responsable` : ''}${suspender ? ' y su acceso quedó suspendido' : ''}.`);
      if (fallos.length) setError('No se pudo cambiar: ' + fallos.join(' · '));
      else { await alTerminar?.(); cerrar(); }
    } catch (e) { setError('No se pudo terminar: ' + (e.message || e)); }
    finally { setOcupado(false); }
  };

  return html`
    <div class="velo alto" onClick=${() => !ocupado && cerrar()}></div>
    <div class="hoja fp se" role="dialog" aria-modal="true" aria-label=${`${p.nombre} se va del equipo`}>
      <div class="fp-cab"><div class="hoja-t"><${Avatar} p=${p} />${p.nombre} se va del equipo</div><button class="icon-btn chico" onClick=${cerrar} disabled=${ocupado} aria-label="Cerrar">${I('x')}</button></div>
      ${nada ? html`<p class="hoja-p">No tiene trabajo abierto. Solo queda suspender su acceso.</p>` : html`
      <p class="hoja-p">Su trabajo abierto pasa a otras personas. Las tareas terminadas y archivadas se quedan a su nombre como historial.</p>
      <label class="se-general"><span>Destino general</span>${elegir(general, setGeneral, 'Elige a alguien…')}<small class="tenue">Para lo que no tiene a alguien que lleve el proyecto.</small></label>`}

      ${grupos.length > 0 && html`<section class="se-sec"><div class="hoja-t chico">Tareas donde es responsable <span class="num">${t.responsable.length}</span></div>
        <ul class="se-lista">${grupos.map((g) => html`<li key=${g.id} class="se-g">
          <div class="se-fila">
            <button class="enlace se-nom" onClick=${() => setAbierto(abierto === g.id ? null : g.id)} aria-expanded=${abierto === g.id}>${I('flecha', abierto === g.id ? 'rot-arriba' : 'rot-abajo')}<b>${g.nombre}</b>${g.cliente && html`<small class="tenue">${g.cliente}</small>`}<small class="tenue num">${g.tareas.length}</small></button>
            ${elegir(porGrupo[g.id] || g.natural || '', (v) => setPorGrupo({ ...porGrupo, [g.id]: v }), general ? `Destino general (${corto(general)})` : 'Elige a alguien…')}
          </div>
          ${g.natural && !porGrupo[g.id] && html`<small class="se-nota tenue">Sugerido: quien lleva el proyecto.</small>`}
          ${abierto === g.id && html`<ul class="se-tareas">${g.tareas.map((a) => html`<li key=${a.id} class="se-fila">
            <span class="se-tit">${a.titulo}</span>
            ${elegir(porTarea[a.id] || '', (v) => setPorTarea({ ...porTarea, [a.id]: v }), destinoGrupo(g) ? `Igual que el proyecto (${corto(destinoGrupo(g))})` : 'Igual que el proyecto')}
          </li>`)}</ul>`}
        </li>`)}</ul></section>`}

      ${t.colabora.length > 0 && html`<section class="se-sec"><label class="se-chk"><input type="checkbox" checked=${quitarColabora} onChange=${() => setQuitarColabora(!quitarColabora)} />
        Quitarlo de las <b class="num">${t.colabora.length}</b> ${t.colabora.length === 1 ? 'tarea' : 'tareas'} donde colabora <small class="tenue">(no se agrega a nadie en su lugar)</small></label></section>`}

      ${duenos.length > 0 && html`<section class="se-sec"><div class="hoja-t chico">Lo que coordinaba <span class="num">${duenos.length}</span></div>
        <ul class="se-lista">${duenos.map((d) => html`<li key=${d.col + d.id} class="se-fila">
          <span class="se-tit"><small class="tenue">${d.tipo}</small> ${d.nombre}</span>
          ${elegir(porDueno[d.col + d.id] || '', (v) => setPorDueno({ ...porDueno, [d.col + d.id]: v }), general ? `Destino general (${corto(general)})` : 'Elige a alguien…')}
        </li>`)}</ul><small class="se-nota tenue">También se cambia en Notion (Project Owner / Account Owner).</small></section>`}

      <section class="se-sec">
        ${!p.suspendido && html`<label class="se-chk"><input type="checkbox" checked=${suspender} onChange=${() => setSuspender(!suspender)} />Suspender su acceso al terminar <small class="tenue">(se puede reactivar después)</small></label>`}
        <label class="se-motivo"><span>Motivo</span><input class="control" placeholder="Por ejemplo: terminó su contrato el 15 de diciembre" value=${motivo} onInput=${(e) => setMotivo(e.target.value)} /></label>
      </section>
      ${error && html`<p class="asis-error" role="alert">${I('alerta')}${error}</p>`}
      <div class="fp-pie"><button class="btn fantasma" onClick=${cerrar} disabled=${ocupado}>Cancelar</button>
        <button class="btn prim" onClick=${aplicar} disabled=${ocupado}>${ocupado ? 'Pasando…' : nada ? 'Suspender acceso' : 'Pasar el trabajo'}</button></div>
    </div>`;
}
