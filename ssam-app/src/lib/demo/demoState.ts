// Modo demo del portal (solo sitio de pruebas).
// Con VITE_SSAM_DEMO === "1" la app no usa Supabase: trabaja con una base
// ficticia en el navegador y se entra eligiendo un rol, sin contraseña.
// En materiales.spark225.com esta variable no existe y todo funciona con el
// login y la base reales.

export const DEMO = import.meta.env.VITE_SSAM_DEMO === "1";

// Vista previa del modo programador (Bloque 7, solo demo): el editor abre el SSAM
// en un marco con nombre «ssam-vista|rol|id». Ese marco entra como esa persona,
// en solo lectura, sin tocar la sesión de la pestaña (que comparte con el editor).
const VISTA = (() => {
  try {
    const [m, rol, id] = (window.name || "").split("|");
    return m === "ssam-vista" && (rol === "client" || rol === "interno") ? { rol: rol as "client" | "interno", id } : null;
  } catch {
    return null;
  }
})();
export const esVistaPrevia = () => !!VISTA;

export type DemoRol = "admin" | "client" | "disenador" | "interno";

const CLAVE_ROL = "ssam-demo-rol";

// El rol y el laboratorio van por pestaña (sessionStorage): así se puede tener
// a Paco en una pestaña y al cliente en otra sin que se mezclen. localStorage
// guarda el último elegido para abrir pestañas nuevas con ese rol.
function leerSesion(clave: string): string | null {
  try {
    return sessionStorage.getItem(clave) ?? localStorage.getItem(clave);
  } catch {
    return null;
  }
}
function guardarSesion(clave: string, valor: string | null) {
  if (VISTA) return; // la vista previa nunca cambia la sesión del editor
  try {
    if (valor) {
      sessionStorage.setItem(clave, valor);
      localStorage.setItem(clave, valor);
    } else {
      sessionStorage.removeItem(clave);
      localStorage.removeItem(clave);
    }
  } catch {
    /* nada */
  }
}

export function rolDemo(): DemoRol | null {
  if (VISTA) return VISTA.rol;
  try {
    const v = leerSesion(CLAVE_ROL);
    return v === "admin" || v === "client" || v === "disenador" || v === "interno" ? v : null;
  } catch {
    return null;
  }
}

export function guardarRolDemo(rol: DemoRol | null) {
  guardarSesion(CLAVE_ROL, rol);
}

// Ids fijos de las dos cuentas demo (existen en la base ficticia).
export const DEMO_ADMIN_ID = "d0000000-0000-4000-8000-000000000001";
export const DEMO_CLIENTE_ID = "d0000000-0000-4000-8000-000000000002";
export const DEMO_CLIENTE_EMPRESA = "c0000000-0000-4000-8000-000000000001";
/** Paco: diseño y cuenta directa con el cliente (rol creativo). */
export const DEMO_DISENADOR_ID = "d0000000-0000-4000-8000-000000000003";
/** Clientes que lleva Paco en la demo (Aurora es la cuenta de cliente de prueba). */
/** Laboratorios ficticios: los tres los lleva Paco. Cada uno tiene su cuenta de cliente demo. */
export const DEMO_LABORATORIOS = [
  { empresa: DEMO_CLIENTE_EMPRESA, perfil: DEMO_CLIENTE_ID, nombre: "Laboratorios Aurora" },
  { empresa: "c0000000-0000-4000-8000-000000000002", perfil: "e1000000-0000-4000-8000-000000000007", nombre: "BioNova Pharma" },
  { empresa: "c0000000-0000-4000-8000-000000000003", perfil: "e1000000-0000-4000-8000-000000000008", nombre: "Farmacéutica Delta" },
];
export const DEMO_CLIENTES_PACO = DEMO_LABORATORIOS.map((l) => l.empresa);

// Otros internos ficticios para probar roles y poderes (Bloque 1, 1 dic 2026):
// uno de cada rol y un administrador SIN poderes, para comprobar que el rol de
// trabajo no da acceso al panel ni al modo programador.
export const DEMO_COORDINACION_ID = "e1000000-0000-4000-8000-000000000009";
export const DEMO_INTERNOS = [
  { perfil: "e1000000-0000-4000-8000-000000000003", nombre: "Dra. Valeria Ríos", rol: "Médico" },
  { perfil: "e1000000-0000-4000-8000-000000000004", nombre: "Diego Montes", rol: "Diseño" },
  { perfil: "e1000000-0000-4000-8000-000000000006", nombre: "Iván Peña", rol: "Veeva" },
  { perfil: DEMO_COORDINACION_ID, nombre: "Coordinación demo", rol: "Administrador sin poderes" },
];
const CLAVE_PERFIL = "ssam-demo-perfil";
/** Perfil con el que entra el rol «interno» de la demo. */
export function perfilInternoDemo() {
  const id = VISTA?.rol === "interno" ? VISTA.id : leerSesion(CLAVE_PERFIL);
  return DEMO_INTERNOS.find((i) => i.perfil === id) ?? DEMO_INTERNOS[0];
}

const CLAVE_LAB = "ssam-demo-laboratorio";
/** Laboratorio con el que entra la cuenta de cliente demo. */
export function laboratorioDemo() {
  let id: string | null = null;
  id = VISTA?.rol === "client" ? VISTA.id : leerSesion(CLAVE_LAB);
  return DEMO_LABORATORIOS.find((l) => l.empresa === id) ?? DEMO_LABORATORIOS[0];
}

/** Entra con un rol y recarga la app en la pantalla que le toca. */
export function entrarDemo(rol: DemoRol, empresa?: string) {
  guardarRolDemo(rol);
  if (empresa && rol === "client") guardarSesion(CLAVE_LAB, empresa);
  if (empresa && rol === "interno") guardarSesion(CLAVE_PERFIL, empresa);
  const base = import.meta.env.BASE_URL || "/";
  window.location.assign(base + (rol === "client" ? "portal" : rol === "disenador" ? "mis-clientes" : ""));
  // (El rol «interno» entra al inicio; si su rol no tiene tablero, la app lo manda a su sección.)
}

/** Sale del rol y vuelve a la pantalla de elección. */
export function salirDemo() {
  guardarRolDemo(null);
  ponerVerComo(null);
  const base = import.meta.env.BASE_URL || "/";
  window.location.assign(base + "login");
}

// «Ver como» (Bloque 2): quien tiene poder de administrador ve la app como otra
// persona, en solo lectura. Va por pestaña; la demo lo aplica en la base ficticia
// (la persona ve solo lo que sus reglas le dejan ver y nada se puede guardar).
export type VerComo = { perfil: string; nombre: string; motivo: string; desde: string; actor: string; actorNombre: string; esCliente: boolean };
const CLAVE_VER = "ssam-ver-como";
export function verComoActivo(): VerComo | null {
  if (VISTA) return null;
  try {
    const t = sessionStorage.getItem(CLAVE_VER);
    return t ? (JSON.parse(t) as VerComo) : null;
  } catch {
    return null;
  }
}
export function ponerVerComo(v: VerComo | null) {
  if (VISTA) return;
  try {
    if (v) sessionStorage.setItem(CLAVE_VER, JSON.stringify(v));
    else sessionStorage.removeItem(CLAVE_VER);
  } catch {
    /* nada */
  }
}
