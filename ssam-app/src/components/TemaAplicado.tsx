// Aplica el tema del modo programador (Bloque 8) a todo el SSAM sin tocar el
// código de cada pantalla: el acento reemplaza el naranja de marca donde se use
// (fondos, textos, bordes, anillos, con y sin transparencia, y sus estados) y
// la densidad compacta reduce un poco la escala. Con el tema de siempre no hace nada.
import { useConfigActiva } from "@/lib/config";
import { tema, TEMA_BASE } from "@/lib/configBase";

const NARANJA = "#E37439";
const OSCURO = "#C45B24";
const PROPS: Record<string, string> = { bg: "background-color", text: "color", border: "border-color", ring: "--tw-ring-color", accent: "accent-color" };
const VARIANTES = ["", "hover:", "focus:", "focus-visible:", "group-hover:"];
const PSEUDO: Record<string, string> = { "": "", "hover:": ":hover", "focus:": ":focus", "focus-visible:": ":focus-visible", "group-hover:": "", "active:": ":active" };
const OPACIDADES = [5, 6, 7, 10, 12, 15, 20, 25, 30, 35, 40, 50, 60];

function hexAHsl(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function css(acento: string) {
  const reglas: string[] = [`:root{--acento:${acento};--acento-oscuro:color-mix(in srgb,${acento} 82%,black);--primary:${hexAHsl(acento)};--ring:${hexAHsl(acento)};}`];
  const sel = (clase: string, v: string) => {
    const pseudo = PSEUDO[v];
    return v === "group-hover:" ? `.group:hover [class~="${v}${clase}"]` : `[class~="${v}${clase}"]${pseudo}`;
  };
  for (const [pref, prop] of Object.entries(PROPS)) {
    for (const v of VARIANTES) {
      for (const [hex, color] of [[NARANJA, "var(--acento)"], [OSCURO, "var(--acento-oscuro)"]] as const) {
        reglas.push(`${sel(`${pref}-[${hex}]`, v)}{${prop}:${color} !important}`);
        for (const o of OPACIDADES) {
          const mezcla = `color-mix(in srgb,${color} ${o}%,transparent)`;
          reglas.push(`${sel(`${pref}-[${hex}]/${o}`, v)}{${prop}:${mezcla} !important}`);
          reglas.push(`${sel(`${pref}-[${hex}]/[${(o / 100).toFixed(2).replace(/0$/, "")}]`, v)}{${prop}:${mezcla} !important}`);
        }
      }
    }
  }
  return reglas.join("\n");
}

let cache = { acento: "", texto: "" };
export function TemaAplicado() {
  useConfigActiva();
  const t = tema();
  try {
    document.documentElement.dataset.densidad = t.densidad;
  } catch { /* nada */ }
  if (t.acento.toUpperCase() === TEMA_BASE.acento.toUpperCase() && t.densidad === "comoda") return null;
  if (cache.acento !== t.acento) cache = { acento: t.acento, texto: t.acento.toUpperCase() === TEMA_BASE.acento.toUpperCase() ? "" : css(t.acento) };
  return (
    <style data-ssam-tema>
      {cache.texto}
      {t.densidad === "compacta" ? "html[data-densidad=compacta]{font-size:14.5px}" : ""}
    </style>
  );
}
