#!/usr/bin/env python3
"""Puente Studio · IA por navegador (22 dic 2026).
Usa la app web de Gemini (y ChatGPT, beta) con la sesión de la persona, en un Chrome aparte del puente
(perfil propio: ~/Library/Application Support/PuenteStudio/chrome-ia), sin API. Cada marca tiene su propia conversación.
Uso:
  ia_web.py sesion                  # abre el Chrome del puente para iniciar sesión; se cierra solo al cerrar la ventana (o a los 15 min)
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
ESPERA_IMAGEN = 240  # segundos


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
        raise RuntimeError('No hay sesión de Gemini en el Chrome del puente: en Studio › Conexiones, «Abrir sesión en mi Mac».')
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
    return pg.locator('[data-testid="login-button"]').count() == 0


def chatgpt_generar(pg, ped):
    pg.goto(ped.get('chat') or URLS['chatgpt'], timeout=60000)
    if not chatgpt_hay_sesion(pg):
        raise RuntimeError('No hay sesión de ChatGPT en el Chrome del puente: en Studio › Conexiones, «Abrir sesión en mi Mac».')
    antes = pg.locator('[data-message-author-role="assistant"]').count()
    refs = [r for r in ped.get('refs') or [] if os.path.exists(r)]
    if refs:
        pg.locator('input[type=file]').first.set_input_files(refs)
        pg.wait_for_timeout(5000)
    pg.locator('#prompt-textarea').first.click()
    pg.keyboard.insert_text(ped['texto'])
    pg.wait_for_timeout(600)
    pg.locator('[data-testid="send-button"]').first.click()
    t0 = time.time()
    while time.time() - t0 < ESPERA_IMAGEN:
        pg.wait_for_timeout(4000)
        msgs = pg.locator('[data-message-author-role="assistant"]')
        if msgs.count() <= antes:
            continue
        cont = pg.locator('article').last
        imgs = cont.locator('img')
        for i in range(imgs.count()):
            el = imgs.nth(i)
            if (el.evaluate('e => e.naturalWidth') or 0) > 300 and not pg.locator('[data-testid="stop-button"]').count():
                src = el.get_attribute('src')
                r = pg.context.request.get(src)
                ruta = ped['salida'] + ('.png' if 'png' in (r.headers.get('content-type') or '') else '.webp' if 'webp' in (r.headers.get('content-type') or '') else '.jpg')
                open(ruta, 'wb').write(r.body())
                return ruta, pg.url, cont.inner_text()[:600]
        if not pg.locator('[data-testid="stop-button"]').count() and time.time() - t0 > 30 and not imgs.count():
            raise RuntimeError('ChatGPT respondió sin imagen: ' + msgs.last.inner_text()[:300])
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


def sesion(limite=900):
    with sync_playwright() as p:
        ctx = abrir(p, visible=True)
        pg = ctx.pages[0] if ctx.pages else ctx.new_page()
        pg.goto(URLS['gemini'])
        ctx.new_page().goto(URLS['chatgpt'])
        pg.bring_to_front()
        print('Se abrió el Chrome del puente: inicia sesión en Gemini (Google) y, si tienes, en ChatGPT. Luego cierra la ventana (Cmd + Q).', flush=True)
        cerrado = []
        ctx.on('close', lambda *_: cerrado.append(1))
        t0 = time.time()
        while not cerrado and time.time() - t0 < limite:
            try:
                if not ctx.pages:
                    break
                ctx.pages[0].wait_for_timeout(1000)
            except Exception:
                break
        try:
            ctx.close()
        except Exception:
            pass
        print('Listo.', flush=True)


if __name__ == '__main__':
    orden = sys.argv[1] if len(sys.argv) > 1 else ''
    try:
        if orden == 'sesion':
            sesion()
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
