#!/bin/bash
# Instalador del puente de Spark Studio (Claude en tu Mac). Se usa desde Studio › Conexiones › «Conectar mi Mac»:
#   /bin/bash -c "$(curl -fsSL https://pruebas.spark225.com/equipo/puente/instalar.sh)" -- <tu-id-del-Portal>
# Qué hace: revisa que tengas Claude Code (si no, lo instala), te pide iniciar sesión en Claude si hace falta,
# baja el puente, te pide tu correo y contraseña del Portal (los escribes tú; la sesión queda en el Llavero de macOS)
# y lo deja corriendo solo al prender la Mac. Desinstalar: bash "~/Library/Application Support/PuenteStudio/instalar.sh" quitar
set -e
BASE="https://pruebas.spark225.com/equipo/puente"
DEST="$HOME/Library/Application Support/PuenteStudio"
PLIST="$HOME/Library/LaunchAgents/com.spark225.puente-studio.plist"
PARA="$1"
c() { printf "\n\033[1;38;5;208m%s\033[0m\n" "$1"; }
if [ "$1" = "quitar" ]; then
  launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true; rm -f "$PLIST"; echo "Puente quitado."; exit 0
fi
c "Puente de Spark Studio · instalación"
[ "$(uname)" = "Darwin" ] || { echo "Este instalador es para Mac."; exit 1; }
command -v python3 >/dev/null || { echo "Falta Python 3: macOS te ofrecerá instalar las herramientas de desarrollador. Acepta y vuelve a correr este comando."; xcode-select --install 2>/dev/null; exit 1; }
[ -d "/Applications/Google Chrome.app" ] || echo "Aviso: no encontré Google Chrome. El puente lo usa para convertir los diseños en imagen; instálalo después."
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v claude >/dev/null; then
  c "1/3 · Instalando Claude Code (de claude.ai)…"
  curl -fsSL https://claude.ai/install.sh | bash
fi
c "1/3 · Revisando tu sesión de Claude…"
if ! claude -p "Responde solo: ok" --output-format json </dev/null >/dev/null 2>&1; then
  echo "Se abrirá tu navegador para entrar con tu cuenta de Claude (Pro o Max). Da clic en «Autorizar» y regresa aquí."
  echo "Es una sesión aparte: se pide aunque ya tengas Claude abierto en el navegador o en la app."
  # Sin «</dev/tty»: en macOS, Claude Code falla al leer de ahí (EINVAL, kqueue). La entrada ya es la Terminal.
  claude auth login --claudeai || true
  claude -p "Responde solo: ok" --output-format json </dev/null >/dev/null 2>&1 || { echo "Claude aún no tiene sesión. Vuelve a correr el comando cuando hayas iniciado sesión."; exit 1; }
fi
c "2/3 · Bajando el puente…"
mkdir -p "$DEST" "$HOME/Library/Logs"
curl -fsSL "$BASE/puente.py" -o "$DEST/puente.py"
curl -fsSL "$BASE/logo-spark.png" -o "$DEST/logo-spark.png"
curl -fsSL "$BASE/instalar.sh" -o "$DEST/instalar.sh"
curl -fsSL "$BASE/ia_web.py" -o "$DEST/ia_web.py"
# Fotos con IA con la sesión de Gemini/ChatGPT de cada quien: navegador del puente (Playwright usa el Chrome instalado).
echo "Preparando el navegador del puente para las fotos con IA…"
if [ ! -x "$DEST/venv-web/bin/python" ]; then /usr/bin/python3 -m venv "$DEST/venv-web"; fi
"$DEST/venv-web/bin/pip" install -q --disable-pip-version-check --upgrade playwright || echo "Aviso: no se pudo instalar el navegador del puente; las fotos con IA no estarán en esta Mac."
[ -n "$PARA" ] && [ ! -f "$DEST/config.json" ] && printf '{"para": "%s"}' "$PARA" > "$DEST/config.json"
c "3/3 · Entra con tu cuenta del Portal"
/usr/bin/python3 "$DEST/puente.py" configurar </dev/tty
launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true
if [ -x "$DEST/venv-web/bin/python" ]; then
  c "Último paso · Conecta tu ChatGPT (opcional)"
  echo "Se abre un Chrome aparte: entra con tu cuenta de ChatGPT y la ventana se cierra sola."
  read -r -p "Enter para conectarlo ahora, o escribe n y Enter para dejarlo después: " R </dev/tty || R=n
  case "$R" in [nN]*) ;; *) "$DEST/venv-web/bin/python" -I "$DEST/ia_web.py" sesion chatgpt 2>/dev/null | grep -q '"entro": true' && echo "ChatGPT conectado." || echo "No se terminó de conectar. Puedes hacerlo en Studio › Conexiones › «Conectar ChatGPT»." ;; esac
fi
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.spark225.puente-studio</string>
  <key>ProgramArguments</key><array><string>/usr/bin/python3</string><string>$DEST/puente.py</string></array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/puente-studio.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/puente-studio.log</string>
</dict></plist>
PL
launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
c "Listo: tu Mac ya trabaja para Spark Studio."
echo "En Studio › Conexiones verás tu Mac como «Activa» en uno o dos minutos. Puedes cerrar esta ventana."
