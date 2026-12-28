#!/usr/bin/env python3
"""Puente Studio · IA por navegador (22 dic 2026).
Usa la app web de Gemini (y ChatGPT, beta) con la sesión de la persona, en un Chrome aparte del puente
(perfil propio: ~/Library/Application Support/PuenteStudio/chrome-ia), sin API. Cada marca tiene su propia conversación.
Uso:
  ia_web.py sesion [gemini|chatgpt] # abre el Chrome del puente para iniciar sesión; con chatgpt se cierra solo al entrar (máximo 15 min)
  ia_web.py estado                  # JSON: si hay sesión en cada servicio
  ia_web.py generar <pedido.json>   # genera una imagen; imprime JSON {"ok", "ruta", "chat", "texto"} o {"ok": false, "error"}
pedido.json: {"servicio": "gemini"|"chatgpt", "chat": url o null, "texto": "…", "refs": [rutas], "salida": "/ruta/sin/extension"}
No resuelve captchas ni evita detecciones: si el servicio pide verificación, falla con un mensaje claro para que la persona lo resuelva.
"""
import base64, json, os, sys, time
from playwright.sync_api import sync_playwright

BASE = os.path.expanduser('~/Library/Application Support/PuenteStudio')
PERFIL = os.path.join(BASE, 'chrome-ia')
URLS = {'gemini': 'https://gemini.google.com/app', 'chatgpt': 'https://chatgpt.com/'}
ESPERA_IMAGEN = 300  # segundos


def abrir(p, visible=False):
    args = ['--window-size=1280,900'] + ([] if visible else ['--window-position=-2400,0'])
    try:
        return p.chromium.launch_persistent_context(PERFIL, channel='chrome', headless=False, args=args, accept_downloads=True)
    except Exception as x:
        if 'existing' in str(x) or 'existente' in str(x) or 'closed' in str(x):
            raise RuntimeError('El Chrome del puente está abierto (quizá la ventana para iniciar sesión): ciérralo y vuelve a intentar.')
        raise


# ---------- Gemini ----------
def gemini_hay_sesion(pg):
    try:
        pg.locator('rich-textarea [contenteditable="true"]').first.wait_for(timeout=20000)
    except Exception:
        return False
    return pg.locator('a[href*="ServiceLogin"], a:has-text("Acceder"), a:has-text("Sign in")').count() == 0


def gemini_generar(pg, ped):
    pg.goto(ped.get('chat') or URLS['gemini'], timeout=60000)
    if not gemini_hay_sesion(pg):
        raise RuntimeError('No hay sesión de Gemini en el Chrome del puente: conéctalo en Studio › Conexiones.')
    if 'captcha' in pg.content().lower()[:20000] or 'unusual traffic' in pg.content().lower()[:20000]:
        raise RuntimeError('Google pidió verificación: abre la sesión en tu Mac y resuélvela.')
    antes = pg.locator('model-response').count()
    refs = [r for r in ped.get('refs') or [] if os.path.exists(r)]
    if refs:
        entrada = pg.locator('input[type=file]')
        if not entrada.count():  # el menú de «+» crea el input
            pg.locator('button[aria-label*="cargar" i], button[aria-label*="upload" i], button[aria-label*="Agregar" i], button[aria-label*="Add" i]').first.click()
            pg.wait_for_timeout(800)
        pg.locator('input[type=file]').last.set_input_files(refs)
        t0 = time.time()  # espera a que terminen de subir (las miniaturas aparecen y el botón de enviar se habilita)
        while time.time() - t0 < 60:
            pg.wait_for_timeout(1500)
            if pg.locator('uploader-file-preview, .file-preview, img[src^="blob:"]').count() >= len(refs) and pg.locator('button[aria-label*="Enviar"], button[aria-label*="Send"]').first.is_enabled():
                break
    ed = pg.locator('rich-textarea [contenteditable="true"]').first
    ed.click()
    pg.keyboard.insert_text(ped['texto'])
    pg.wait_for_timeout(600)
    pg.locator('button[aria-label*="Enviar"], button[aria-label*="Send"]').first.click()
    t0 = time.time()
    listo_desde = None
    while time.time() - t0 < ESPERA_IMAGEN:
        pg.wait_for_timeout(3000)
        resp = pg.locator('model-response')
        if resp.count() <= antes:
            continue
        ult = resp.last
        imgs = ult.locator('img')
        grande = None
        for i in range(imgs.count()):
            if (imgs.nth(i).evaluate('e => e.naturalWidth') or 0) > 300:
                grande = imgs.nth(i)
        listo = ult.locator('button[aria-label*="Rehacer"], button[aria-label*="Redo"], button[aria-label*="correcta"]').count() > 0
        if grande:
            pg.wait_for_timeout(2500)
            return bajar_gemini(pg, ult, grande, ped['salida']), pg.url, ult.inner_text()[:600]
        if listo:  # terminó de escribir: la imagen puede tardar en aparecer; si en 90 s no llega, respondió sin imagen
            listo_desde = listo_desde or time.time()
            cargando = ult.locator('generated-image, single-image, .image-container, [class*="loading"]').count()
            if time.time() - listo_desde > (90 if cargando else 45):
                raise RuntimeError('Gemini respondió sin imagen: ' + ult.inner_text()[:300])
    raise RuntimeError('Gemini tardó demasiado en generar la imagen')


def bajar_gemini(pg, resp, img, salida):
    try:  # tamaño completo con el menú «Más opciones › Descargar»
        resp.locator('button[aria-label="Más opciones"], button[aria-label="More options"]').first.click()
        pg.wait_for_timeout(800)
        it = pg.locator('[role=menuitem]:has-text("Descargar"), [role=menuitem]:has-text("Download")').first
        with pg.expect_download(timeout=90000) as d:
            it.click()
        dl = d.value
        ruta = salida + '.' + (dl.suggested_filename.rsplit('.', 1)[-1] or 'jpg')
        dl.save_as(ruta)
        return ruta
    except Exception:
        pg.keyboard.press('Escape')
    d = img.evaluate("e => { const c = document.createElement('canvas'); c.width = e.naturalWidth; c.height = e.naturalHeight; c.getContext('2d').drawImage(e, 0, 0); return c.toDataURL('image/png'); }")
    ruta = salida + '.png'
    open(ruta, 'wb').write(base64.b64decode(d.split(',', 1)[1]))
    return ruta


# ---------- ChatGPT (beta: sin probar con cuenta real) ----------
def chatgpt_hay_sesion(pg):
    try:
        pg.locator('#prompt-textarea').first.wait_for(timeout=20000)
    except Exception:
        return False
    pg.wait_for_timeout(2500)  # los botones de entrar aparecen un poco después que el cuadro de texto
    return pg.locator('[data-testid="login-button"], [data-testid="signup-button"], a[href*="/auth/login"]').count() == 0


def chatgpt_verificacion(pg):
    t = (pg.title() or '').lower()
    return 'just a moment' in t or 'un momento' in t or pg.locator('iframe[src*="challenges.cloudflare.com"]').count() > 0


def chatgpt_generar(pg, ped):
    pg.goto(ped.get('chat') or URLS['chatgpt'], timeout=60000)
    pg.wait_for_timeout(1500)
    if chatgpt_verificacion(pg):
        raise RuntimeError('ChatGPT pidió verificar que eres tú: en Studio › Conexiones, «Abrir la ventana», y resuélvelo ahí.')
    if not chatgpt_hay_sesion(pg):
        raise RuntimeError('No hay sesión de ChatGPT en el Chrome del puente: conéctalo en Studio › Conexiones.')
    TURNOS = '[data-testid^="conversation-turn-"]'
    antes = pg.locator(TURNOS).count()
    refs = [r for r in ped.get('refs') or [] if os.path.exists(r)]
    if refs:
        pg.locator('input[type=file]').first.set_input_files(refs)
        pg.wait_for_timeout(5000)
    pg.locator('#prompt-textarea').first.click()
    pg.keyboard.insert_text(ped['texto'])
    pg.wait_for_timeout(600)
    enviar = pg.locator('[data-testid="send-button"], button[aria-label*="Enviar"], button[aria-label*="Send"]').first
    for _ in range(40):  # con fotos adjuntas, el botón se habilita cuando terminan de subir
        if enviar.count() and enviar.is_enabled():
            break
        pg.wait_for_timeout(1000)
    enviar.click()
    t0 = time.time()
    previo, quieto = None, 0
    while time.time() - t0 < ESPERA_IMAGEN:
        pg.wait_for_timeout(4000)
        turnos = pg.locator(TURNOS)
        if turnos.count() < antes + 2:  # el mensaje enviado y la respuesta
            continue
        cont = turnos.last
        escribiendo = pg.locator('[data-testid="stop-button"]').count() > 0
        srcs = cont.locator('img').evaluate_all('es => es.filter(e => e.naturalWidth > 300).map(e => e.src)')
        src = srcs[-1] if srcs else None
        if src and not escribiendo:
            if src != previo:  # mientras genera enseña vistas borrosas: se espera a que la imagen ya no cambie
                previo = src
                continue
            r = pg.context.request.get(src)
            tipo = r.headers.get('content-type') or ''
            if not r.ok or 'image' not in tipo:
                raise RuntimeError('ChatGPT hizo la imagen pero no dejó bajarla')
            ruta = ped['salida'] + ('.png' if 'png' in tipo else '.webp' if 'webp' in tipo else '.jpg')
            open(ruta, 'wb').write(r.body())
            return ruta, pg.url, cont.inner_text()[:600]
        quieto = 0 if escribiendo or src else quieto + 1
        if quieto >= 12:  # ~48 s sin escribir y sin imagen
            raise RuntimeError('ChatGPT respondió sin imagen: ' + cont.inner_text()[:300])
    raise RuntimeError('ChatGPT tardó demasiado en generar la imagen')


def generar(ped):
    with sync_playwright() as p:
        ctx = abrir(p)
        try:
            pg = ctx.pages[0] if ctx.pages else ctx.new_page()
            fn = gemini_generar if ped.get('servicio', 'gemini') == 'gemini' else chatgpt_generar
            ruta, chat, texto = fn(pg, ped)
            return {'ok': True, 'ruta': ruta, 'chat': chat, 'texto': texto}
        finally:
            ctx.close()


def estado():
    with sync_playwright() as p:
        ctx = abrir(p)
        try:
            pg = ctx.pages[0] if ctx.pages else ctx.new_page()
            pg.goto(URLS['gemini'], timeout=60000)
            g = gemini_hay_sesion(pg)
            pg.goto(URLS['chatgpt'], timeout=60000)
            c = chatgpt_hay_sesion(pg)
            return {'gemini': g, 'chatgpt': c, 'cuando': time.time()}
        finally:
            ctx.close()


def chatgpt_ya_entro(ctx):
    """La persona ya inició sesión en ChatGPT: hay galleta de sesión (solo se ve si existe) y ya no hay botón de entrar."""
    for pg in ctx.pages:
        if pg.url.startswith('https://chatgpt.com') and '/auth' not in pg.url:
            galleta = any('session-token' in c['name'] for c in ctx.cookies('https://chatgpt.com'))
            return galleta and pg.locator('#prompt-textarea').count() > 0 and pg.locator('[data-testid="login-button"]').count() == 0
    return False


def sesion(servicio=None, limite=900):
    """Abre el Chrome del puente para iniciar sesión. Con servicio='chatgpt' abre solo ChatGPT y se cierra solo al entrar.
    Regresa True si detectó la sesión de ChatGPT."""
    entro = False
    with sync_playwright() as p:
        ctx = abrir(p, visible=True)
        pg = ctx.pages[0] if ctx.pages else ctx.new_page()
        if servicio == 'chatgpt':
            pg.goto(URLS['chatgpt'], timeout=60000)
        else:
            pg.goto(URLS['gemini'], timeout=60000)
            if not servicio:
                ctx.new_page().goto(URLS['chatgpt'])
        pg.bring_to_front()
        cerrado = []
        ctx.on('close', lambda *_: cerrado.append(1))
        t0, seguidas = time.time(), 0
        while not cerrado and time.time() - t0 < limite:
            try:
                if not ctx.pages:
                    break
                ctx.pages[0].wait_for_timeout(1000)
                if servicio == 'chatgpt':
                    seguidas = seguidas + 1 if chatgpt_ya_entro(ctx) else 0
                    if seguidas >= 4:  # 4 s seguidos dentro: ya guardó la sesión
                        entro = True
                        break
            except Exception:
                break
        try:
            ctx.close()
        except Exception:
            pass
    return entro


if __name__ == '__main__':
    orden = sys.argv[1] if len(sys.argv) > 1 else ''
    try:
        if orden == 'sesion':
            print(json.dumps({'entro': sesion(sys.argv[2] if len(sys.argv) > 2 else None)}))
        elif orden == 'estado':
            print(json.dumps(estado()))
        elif orden == 'generar':
            print(json.dumps(generar(json.load(open(sys.argv[2])))))
        else:
            print(__doc__)
    except Exception as x:
        if orden in ('generar', 'estado'):
            print(json.dumps({'ok': False, 'error': str(x)[:500]}))
        else:
            raise
