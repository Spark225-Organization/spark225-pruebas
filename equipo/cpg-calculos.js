// Módulo CPG · cálculos (30 dic 2026). Sin pantalla ni datos: solo las cuentas del Media Plan, para poder probarlas solas.
// Los porcentajes se capturan como se leen (25 = 25 %).
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const div = (a, b) => (b > 0 ? a / b : 0);
export const hay = (v) => v !== '' && v != null && Number.isFinite(Number(v));

// Cocreación de objetivos: de las ventas que se quieren a la inversión que hace falta.
export function calcularMeta(m = {}) {
  const ticket = num(m.ticket);
  const ventaNueva = num(m.ventas) * ticket;
  const objetivo = Math.max(0, ventaNueva - num(m.existentes));
  const ventas = div(objetivo, ticket);
  const oportunidades = div(ventas, num(m.cierre) / 100);
  const prospectos = div(oportunidades, num(m.oportunidad) / 100);
  const pagados = Math.max(0, prospectos - num(m.organicos));
  const clics = div(pagados, num(m.conversion) / 100);
  const impresiones = div(clics, num(m.ctr) / 100);
  const inversion = (impresiones / 1000) * num(m.cpm);
  return { ventaNueva, objetivo, ventas, oportunidades, prospectos, pagados, clics, impresiones, inversion, cpl: div(inversion, pagados), cac: div(inversion, ventas),
    crecimiento: num(m.anterior) > 0 ? ((ventaNueva - num(m.anterior)) / num(m.anterior)) * 100 : null };
}

// Proyección por campaña: se compra por CPM o por CPC; lo demás sale de ahí.
export function calcularCampana(c = {}) {
  const inv = num(c.inversion), costo = num(c.costo), ctr = num(c.ctr) / 100;
  const porClic = c.modelo === 'CPC';
  const clics = porClic ? div(inv, costo) : div(inv, costo) * 1000 * ctr;
  const impresiones = porClic ? div(clics, ctr) : div(inv, costo) * 1000;
  const conversiones = clics * (num(c.conversion) / 100);
  return { inversion: inv, impresiones, clics, conversiones, cpm: div(inv, impresiones) * 1000, cpc: div(inv, clics), cpa: div(inv, conversiones) };
}
export function sumarCampanas(l = []) {
  const t = l.map(calcularCampana).reduce((a, c) => { ['inversion', 'impresiones', 'clics', 'conversiones'].forEach((k) => { a[k] += c[k]; }); return a; }, { inversion: 0, impresiones: 0, clics: 0, conversiones: 0 });
  return { ...t, cpm: div(t.inversion, t.impresiones) * 1000, ctr: div(t.clics, t.impresiones) * 100, cpa: div(t.inversion, t.conversiones) };
}

// Semanas del mes: s1 = días 1 a 7, s2 = 8 a 14… s5 = del 29 al fin de mes (febrero de 28 días tiene 4).
export function semanasDe(mes) {
  const [y, m] = mes.split('-').map(Number);
  const fin = new Date(y, m, 0).getDate();
  return [1, 2, 3, 4, 5].map((n) => ({ n, desde: (n - 1) * 7 + 1, hasta: Math.min(n * 7, fin) })).filter((s) => s.desde <= fin);
}
export function semanaActual(mes, hoy) {
  const s = semanasDe(mes);
  if (hoy.slice(0, 7) < mes) return 1;
  if (hoy.slice(0, 7) > mes) return s.length;
  return Math.ceil(Number(hoy.slice(8, 10)) / 7);
}
export function mesSiguiente(mes) { const [y, m] = mes.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; }

// Lo que se captura cada semana. Los indicadores se calculan: así el total del mes no promedia promedios.
export const CAPTURA = [
  { g: 'Meta', campos: [['m_inv', 'Inversión'], ['m_imp', 'Impresiones'], ['m_clics', 'Clics'], ['m_conv', 'Conversiones'], ['m_citas', 'Citas agendadas'], ['m_rep', 'Reproducciones de video'], ['m_rep70', 'Vieron más del 70 %'], ['m_var', 'Variaciones por grupo de anuncios']] },
  { g: 'Google', campos: [['g_inv', 'Inversión'], ['g_imp', 'Impresiones'], ['g_clics', 'Clics'], ['g_conv', 'Conversiones'], ['g_citas', 'Citas agendadas']] },
  { g: 'CRM y ventas', campos: [['confirmadas', 'Citas confirmadas'], ['asistidas', 'Citas asistidas'], ['canceladas', 'Citas canceladas'], ['vendido', 'Monto vendido']] },
];
// tipo: suma (se acumula en el mes) o razon (numerador / denominador). «menos»: mientras más bajo, mejor.
export const INDICADORES = [
  { id: 'roas', g: 'De negocio', t: 'ROAS', de: ['vendido'], entre: ['m_inv', 'g_inv'], f: 'x' },
  { id: 'vendido', g: 'De negocio', t: 'Monto vendido', de: ['vendido'], f: '$' },
  { id: 'citas_m', g: 'De marketing', t: 'Citas de Meta', de: ['m_citas'], f: '#' },
  { id: 'citas_g', g: 'De marketing', t: 'Citas de Google', de: ['g_citas'], f: '#' },
  { id: 'cpc_m', g: 'De marketing', t: 'Costo por cita Meta', de: ['m_inv'], entre: ['m_citas'], f: '$', menos: true },
  { id: 'cpc_g', g: 'De marketing', t: 'Costo por cita Google', de: ['g_inv'], entre: ['g_citas'], f: '$', menos: true },
  { id: 'ctr', g: 'Diseño', t: 'CTR de Meta', de: ['m_clics'], entre: ['m_imp'], f: '%' },
  { id: 'video', g: 'Diseño', t: 'Vieron más del 70 % del video', de: ['m_rep70'], entre: ['m_rep'], f: '%' },
  { id: 'variaciones', g: 'Diseño', t: 'Variaciones por grupo de anuncios', de: ['m_var'], promedio: true, f: '#' },
  { id: 'a_cita', g: 'CRM', t: 'Conversión a cita agendada', de: ['m_citas', 'g_citas'], entre: ['m_conv', 'g_conv'], f: '%' },
  { id: 'asistidas', g: 'CRM', t: 'Citas asistidas', de: ['asistidas'], f: '#' },
  { id: 'p_conf', g: 'CRM', t: 'Citas confirmadas', de: ['confirmadas'], entre: ['m_citas', 'g_citas'], f: '%' },
  { id: 'p_asis', g: 'CRM', t: 'Asistencia', de: ['asistidas'], entre: ['m_citas', 'g_citas'], f: '%' },
  { id: 'p_canc', g: 'CRM', t: 'Citas canceladas', de: ['canceladas'], entre: ['m_citas', 'g_citas'], f: '%', menos: true },
  { id: 'cpa_m', g: 'Performance', t: 'Costo por conversión Meta', de: ['m_inv'], entre: ['m_conv'], f: '$', menos: true },
  { id: 'cpa_g', g: 'Performance', t: 'Costo por conversión Google', de: ['g_inv'], entre: ['g_conv'], f: '$', menos: true },
  { id: 'cv_m', g: 'Performance', t: 'Conversión de Meta', de: ['m_conv'], entre: ['m_clics'], f: '%' },
  { id: 'cv_g', g: 'Performance', t: 'Conversión de Google', de: ['g_conv'], entre: ['g_clics'], f: '%' },
];
export const esSuma = (k) => !k.entre && !k.promedio;
// Valor de un indicador en una o varias semanas. null = sin datos (nunca 0 inventado).
// En una razón solo cuentan las semanas que tienen los dos lados; si falta la mitad, no se mezcla.
export function valorDe(k, semanas) {
  const suma = (s, ids) => ids.filter((id) => hay(s[id])).reduce((a, id) => a + Number(s[id]), 0);
  const con = semanas.filter((s) => s && k.de.some((id) => hay(s[id])) && (!k.entre || k.entre.some((id) => hay(s[id]))));
  if (!con.length) return null;
  const a = con.reduce((t, s) => t + suma(s, k.de), 0);
  if (k.promedio) return a / con.length;
  if (!k.entre) return a;
  const b = con.reduce((t, s) => t + suma(s, k.entre), 0);
  return b > 0 ? (a / b) * (k.f === '%' ? 100 : 1) : null;
}
// Semáforo contra los umbrales del plan. «parte»: fracción del mes ya capturada (solo afecta a lo que se acumula).
export function nivelDe(k, valor, u, parte = 1) {
  if (valor === null || !u || !hay(u.verde)) return null;
  const meta = (x) => Number(x) * (esSuma(k) ? parte : 1);
  const llega = (x) => hay(x) && (k.menos ? valor <= meta(x) + 1e-9 : valor >= meta(x) - 1e-9);
  return llega(u.super) ? 'super' : llega(u.verde) ? 'verde' : llega(u.amarillo) ? 'amarillo' : 'rojo';
}
// Umbrales en orden: súper verde mejor que verde, verde mejor que amarillo.
export function umbralEnOrden(k, u) {
  const l = [u?.super, u?.verde, u?.amarillo].filter(hay).map(Number);
  return l.every((x, i) => !i || (k.menos ? l[i - 1] <= x : l[i - 1] >= x));
}
