// Spark Studio · fase 4 (16 dic): pestaña «Sitio y reportes» de la ficha del cliente.
// - Dominio y plataforma del sitio, con revisión en vivo del DNS (dns.google) para saber dónde está hospedado y si responde.
// - Guía corta para conectar el dominio según la plataforma.
// - Blog: con WordPress, el puente sube el artículo aprobado como BORRADOR (la clave vive en el Llavero de una Mac, nunca aquí).
// - Metricool (id de la marca, opcional) y enlaces de Looker Studio, que salen en el resumen y en el reporte del mes.
import { html, useState } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
import { I } from './ui.js?v=202612301600';
import { guardarMarca } from './store.js?v=202612301600';
import { misMarcasMc } from './studio-menu.js?v=202612301600';

export const PLATAFORMAS = [
  { id: 'wordpress', t: 'WordPress' }, { id: 'wix', t: 'Wix' }, { id: 'github', t: 'GitHub Pages' },
  { id: 'shopify', t: 'Shopify' }, { id: 'squarespace', t: 'Squarespace' }, { id: 'otra', t: 'Otra' },
];
const GUIAS = {
  wordpress: ['En el panel de tu hosting (o en WordPress.com › Dominios) agrega el dominio.', 'En donde compraste el dominio, apunta los registros A o los servidores DNS que te indique el hosting.', 'Para que Studio suba blogs: en WordPress › Usuarios › Perfil crea una «Contraseña de aplicación» y guárdala en la Mac del puente con el comando de abajo.'],
  wix: ['En Wix › Configuración › Dominios, «Conectar un dominio que ya tienes».', 'Wix te da dos servidores DNS (ns*.wixdns.net) o un registro A y un CNAME: ponlos donde compraste el dominio.', 'Los blogs se suben a mano: descarga el HTML o copia el artículo desde la pieza.'],
  github: ['En el repositorio › Settings › Pages escribe el dominio en «Custom domain».', 'Donde compraste el dominio: 4 registros A a 185.199.108.153, .109.153, .110.153 y .111.153, y un CNAME de www a <usuario>.github.io.', 'Marca «Enforce HTTPS» cuando GitHub lo permita (tarda hasta 1 h).'],
  shopify: ['En Shopify › Configuración › Dominios › Conectar dominio existente.', 'Registro A a 23.227.38.65 y CNAME de www a shops.myshopify.com.', 'Los blogs se suben a mano en Tienda online › Artículos de blog.'],
  squarespace: ['En Squarespace › Dominios › Usar un dominio que ya tengo.', 'Agrega los registros que te muestra (CNAME y 4 registros A).', 'Los blogs se suben a mano: copia el artículo desde la pieza.'],
  otra: ['Pide al proveedor del sitio los registros DNS que necesita.', 'Ponlos donde compraste el dominio y espera hasta 24 h.', 'Usa «Revisar dominio» para confirmar que ya apunta.'],
};
// Huellas conocidas: IP o nombre al que apunta el dominio → plataforma.
const HUELLAS = [
  [/^185\.199\.1(08|09|10|11)\.153$|github\.io\.?$/, 'github', 'GitHub Pages'],
  [/^185\.230\.63\.|wixdns\.net\.?$|wix\.com\.?$/, 'wix', 'Wix'],
  [/^192\.0\.78\.|wordpress\.com\.?$|wpengine|kinsta|wpcomstaging/, 'wordpress', 'WordPress'],
  [/^23\.227\.38\.|myshopify\.com\.?$/, 'shopify', 'Shopify'],
  [/^198\.185\.159\.|^198\.49\.23\.|squarespace/, 'squarespace', 'Squarespace'],
  [/^76\.76\.21\.21$|vercel/, 'otra', 'Vercel'], [/^75\.2\.60\.5$|netlify/, 'otra', 'Netlify'],
  [/cloudflare\.com\.?$/, null, 'Cloudflare (oculta el hosting real)'],
];
const limpio = (d) => (d || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');

async function dns(nombre, tipo) {
  const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(nombre)}&type=${tipo}`).then((x) => x.json());
  return (r.Answer || []).map((a) => String(a.data).replace(/\.$/, ''));
}
async function conTiempo(p, ms) { return Promise.race([p, new Promise((_, mal) => setTimeout(() => mal(new Error('tiempo')), ms))]); }

export async function revisarDominio(dominio) {
  const d = limpio(dominio);
  const [a, www, ns] = await Promise.all([dns(d, 'A'), dns('www.' + d, 'CNAME'), dns(d, 'NS')]);
  const todo = [...a, ...www, ...ns];
  const hallada = HUELLAS.find(([re]) => todo.some((x) => re.test(x)));
  // WordPress responde su API con CORS abierto: si contesta, es WordPress aunque esté detrás de Cloudflare.
  let wp = false;
  try { wp = (await conTiempo(fetch(`https://${d}/wp-json/`, { mode: 'cors' }), 6000)).ok; } catch { wp = false; }
  let responde = false;
  try { await conTiempo(fetch(`https://${d}/`, { mode: 'no-cors' }), 6000); responde = true; } catch { responde = false; }
  return {
    dominio: d, a, www, ns, responde, wp, cuando: new Date().toISOString(),
    plataforma: wp ? 'wordpress' : hallada?.[1] || null, donde: wp ? 'WordPress' + (hallada && hallada[2] !== 'WordPress' ? ` (vía ${hallada[2]})` : '') : hallada?.[2] || (a.length ? 'Hosting propio o no identificado' : 'Sin registros: el dominio no apunta a ningún lado'),
  };
}

export const lookerDe = (m) => (m?.web?.looker || []).filter((l) => l.url);

export function SitioCliente({ m, yo, db, toast }) {
  const w = m.web || {};
  const inv = m.investigacion || {};
  const mcMarcas = misMarcasMc(db, yo);
  const cw = (c) => guardarMarca({ ...m, web: { ...w, ...c } }, yo);
  const [dom, setDom] = useState(inv.dominio || '');
  const [rev, setRev] = useState(w.revision || null);
  const [cargando, setCargando] = useState(false);
  const plat = w.plataforma || rev?.plataforma || '';
  const macsWp = (db.studio_encargos || []).filter((l) => l.tipo === 'latido' && (l.wp || []).includes(limpio(inv.dominio)));

  const revisar = async () => {
    const d = limpio(dom);
    if (!d) return toast('Escribe el dominio');
    setCargando(true);
    try {
      const r = await revisarDominio(d);
      setRev(r);
      guardarMarca({ ...m, investigacion: { ...inv, dominio: d }, web: { ...w, revision: r, plataforma: w.plataforma || r.plataforma || '' } }, yo);
    } catch { toast('No se pudo revisar el dominio: intenta de nuevo'); }
    setCargando(false);
  };
  const looker = w.looker?.length ? w.looker : [{ t: 'Tablero del cliente', url: '' }];
  const cl = (i, c) => cw({ looker: looker.map((l, j) => (j === i ? { ...l, ...c } : l)) });
  const comando = `python3 ~/Library/Application\\ Support/PuenteStudio/puente.py wordpress ${limpio(inv.dominio) || 'dominio.com'}`;

  return html`<section class="pt-panel fi-sitio">
      <h2 class="fi-h2">Sitio web</h2>
      <div class="fi-fila">
        <label class="ob-campo"><span>Dominio</span><input class="control" placeholder="ejemplo.com" value=${dom} onInput=${(e) => setDom(e.target.value)} /></label>
        <label class="ob-campo"><span>Plataforma</span><select class="control" value=${plat} onChange=${(e) => cw({ plataforma: e.target.value })}>
          <option value="">Sin definir</option>${PLATAFORMAS.map((p) => html`<option key=${p.id} value=${p.id}>${p.t}</option>`)}</select></label>
        <button class="btn prim" disabled=${cargando} onClick=${revisar}>${cargando ? html`<span class="carga-giro"></span>Revisando…` : html`${I('buscar')}Revisar dominio`}</button>
      </div>
      ${rev && html`<div class="ws-rev">
        <p><b>${rev.dominio}</b> · ${rev.donde}</p>
        <ul class="ws-checks">
          <li class=${rev.a.length ? 'ok' : 'mal'}>${rev.a.length ? `Apunta a ${rev.a.join(', ')}` : 'No tiene registro A'}</li>
          <li class=${rev.www.length ? 'ok' : 'gris'}>${rev.www.length ? `www → ${rev.www.join(', ')}` : 'www sin CNAME (puede estar bien)'}</li>
          <li class=${rev.responde ? 'ok' : 'mal'}>${rev.responde ? 'Responde con https' : 'No responde con https todavía'}</li>
          ${rev.wp && html`<li class="ok">Es WordPress: Studio puede subirle blogs como borrador</li>`}
        </ul>
        ${rev.plataforma && w.plataforma && rev.plataforma !== w.plataforma && html`<p class="st-meta">Ojo: elegiste ${PLATAFORMAS.find((p) => p.id === w.plataforma)?.t}, pero el dominio parece estar en ${rev.donde}.</p>`}
        <p class="st-meta">Revisado ${new Date(rev.cuando).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
      </div>`}
      ${plat && html`<details class="ws-guia" open=${!rev?.responde}><summary>Cómo conectar el dominio en ${PLATAFORMAS.find((p) => p.id === plat)?.t}</summary>
        <ol>${GUIAS[plat].map((g, i) => html`<li key=${i}>${g}</li>`)}</ol></details>`}
      ${plat === 'wordpress' && html`<div class="ws-wp">
        <b>Subir blogs a WordPress</b>
        ${macsWp.length
          ? html`<p class="st-meta">Listo: ${macsWp.length === 1 ? 'una Mac tiene' : macsWp.length + ' Macs tienen'} la clave de este sitio. En cada artículo aprobado aparece «Subir a WordPress». Se sube como borrador; publicarlo se hace en WordPress.</p>`
          : html`<p class="st-meta">Falta guardar la contraseña de aplicación en una Mac con puente. En esa Mac, abre Terminal y corre (te pide usuario y contraseña; tú la escribes y queda en el Llavero):</p>
            <div class="cx-cmd"><code>${comando}</code><button class="btn" onClick=${() => navigator.clipboard.writeText(comando).then(() => toast('Comando copiado'))}>${I('enlace')}Copiar</button></div>`}
      </div>`}
    </section>
    <section class="pt-panel fi-sitio">
      <h2 class="fi-h2">Redes y reportes</h2>
      ${mcMarcas?.length ? html`<label class="ob-campo"><span>En tu Metricool, este cliente es</span><select class="control" value=${w.metricoolDe?.[yo] || ''} onChange=${(e) => cw({ metricoolDe: { ...(w.metricoolDe || {}), [yo]: e.target.value } })}>
          <option value="">${w.metricool ? `La general (${w.metricool})` : 'Buscar por el nombre del cliente'}</option>${mcMarcas.map((x) => html`<option key=${x.id} value=${String(x.id)}>${x.nombre}${x.redes?.length ? ' · ' + x.redes.join(', ') : ''}</option>`)}</select></label>`
        : html`<p class="st-meta">Para elegir la marca de una lista, <a href="#/studio/conexiones">conecta tu Metricool</a>.</p>`}
      <label class="ob-campo"><span>Marca general en Metricool (para reportes y quien no eligió la suya)</span><input class="control" placeholder="Nombre o id de la marca en Metricool; si lo dejas vacío, se busca por el nombre del cliente" value=${w.metricool || ''} onChange=${(e) => cw({ metricool: e.target.value.trim() })} /></label>
      <p class="ml-etq">Tableros de Looker Studio</p>
      ${looker.map((l, i) => html`<div key=${i} class="fi-fila">
        <label class="ob-campo"><span>Nombre</span><input class="control" value=${l.t || ''} onChange=${(e) => cl(i, { t: e.target.value })} /></label>
        <label class="ob-campo ws-url"><span>Enlace</span><input class="control" placeholder="https://lookerstudio.google.com/reporting/…" value=${l.url || ''} onChange=${(e) => cl(i, { url: e.target.value.trim() })} /></label>
        ${l.url && html`<a class="btn sr-sec" href=${l.url} target="_blank" rel="noopener">${I('externo')}Abrir</a>`}
      </div>`)}
      <button class="btn sr-sec" onClick=${() => cw({ looker: [...looker, { t: '', url: '' }] })}>${I('mas')}Otro tablero</button>
      <p class="st-meta">Los tableros salen en el Resumen del cliente y al final de su reporte del mes. El envío programado de Looker se configura en Looker Studio (Compartir › Programar envío).</p>
    </section>`;
}
