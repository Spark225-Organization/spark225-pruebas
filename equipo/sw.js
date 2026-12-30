// Service worker: permite instalar la app y abrirla sin conexión.
// 16 dic: los archivos propios salen al instante de la caché y se revisan en segundo plano (stale-while-revalidate).
// Cada publicación cambia CACHE: el service worker nuevo baja todo fresco y la página se recarga sola una vez.
// Fuentes y librerías con versión fija: caché primero.
const CACHE = 'ssam-equipo-202612301720';
const BASE = ['./', './index.html', './styles.css', './app.js', './actividad.js', './store.js', './datos.js', './ui.js', './mecha.js', './widgets.js', './arrastre.js', './vistas.js', './chat.js', './tour.js', './login.js', './nube.js', './nube-config.js', './google.js', './pipeline.js', './archivero.js', './asistente.js', './bienvenida.js', './instalar.js', './avisos.js', './tablero.js', './rh.js', './perfil.js', './proyectos.js', './bases.js', './vistas-notion.js', './reportes.js', './reportes-datos.js', './ayuda.js', './ayuda-datos.js', './portal.css', './portal-nav.js', './inicio-portal.js', './mi-trabajo.js', './clientes-portal.js', './minuta-revision.js', './mi-desempeno.js', './admin.js', './bloques.js', './actividades-proyecto.js', './proyectos-carpetas.js', './estado-cuenta.js', './equipo-direccion.js', './cpg.js', './cpg-calculos.js', './studio.js', './studio-redes.js', './studio-seo.js', './studio-investigacion.js', './studio-ficha.js', './studio-crear.js', './studio-menu.js', './studio-encargos.js', './studio-chat.js', './studio-conexiones.js', './studio-sitio.js', './studio-personas.js', './studio-galeria.js', './studio-crear2.js', './studio-plan.js', './studio-revisar.js', './studio-cliente.js', './studio-inicio2.js', './operacion.js', './medico.js', './studio.css', './icons/iso.png', './icons/icon-192.png'];

self.addEventListener('install', (e) => {
  // «reload»: sin pasar por la caché HTTP del navegador (GitHub Pages guarda 10 min).
  // «?sw=<CACHE>»: el CDN de GitHub guarda cada URL hasta 10 min; con la versión en la URL baja la copia recién publicada.
  // Se guarda con la ruta limpia, que es la clave que usa el fetch de abajo.
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(BASE.map((u) => {
    const limpia = new URL(u, self.location.href);
    return fetch(limpia.href + (limpia.search ? '&' : '?') + 'sw=' + CACHE, { cache: 'reload' }).then((r) => { if (!r.ok) throw new Error(u); return c.put(limpia.origin + limpia.pathname, r); });
  }))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const propio = url.origin === location.origin;
  if (propio) {
    // La versión la marca CACHE, así que «?v=» no importa: una sola copia por archivo, la de la caché precargada.
    const clave = url.origin + url.pathname;
    const red = fetch(clave + '?sw=' + CACHE, { cache: 'no-cache' }).then((r) => { if (r.ok && r.type === 'basic') { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(clave, copia)); } return r; });
    e.respondWith(caches.match(clave).then((m) => {
      if (m) { e.waitUntil(red.catch(() => {})); return m; }
      return red.catch(() => caches.match(e.request));
    }));
  } else if (/unpkg\.com|fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r; })));
  }
});

// Lista para la fase 3: aquí llegarán las notificaciones push del sistema.
self.addEventListener('push', (e) => {
  const d = e.data ? e.data.json() : { titulo: 'SSAM', texto: 'Tienes un aviso nuevo.' };
  e.waitUntil(self.registration.showNotification(d.titulo, { body: d.texto, icon: './icons/icon-192.png', badge: './icons/icon-192.png' }));
});

// Al tocar un aviso: abre el Portal (o lo trae al frente si ya está abierto).
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    const abierta = ws.find((w) => w.url.includes(self.registration.scope));
    if (abierta) return abierta.focus();
    return self.clients.openWindow(url.startsWith('http') && !url.includes(self.registration.scope) ? './' : url);
  }));
});

// Aviso que manda el servidor (aunque el Portal esté cerrado).
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { cuerpo: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Portal de colaboradores', {
    body: d.cuerpo || 'Tienes algo nuevo en el Portal.', icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: d.tag, data: { url: './' },
  }));
});
