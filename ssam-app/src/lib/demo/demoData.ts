// Base ficticia del modo demo. Todo lo de aquí es inventado: laboratorios,
// productos, personas y materiales no corresponden a clientes reales.
// Las fechas se calculan respecto a hoy para que riesgos, pronósticos y
// tableros se vean vivos.

import { DEMO_ADMIN_ID, DEMO_CLIENTE_ID, DEMO_CLIENTE_EMPRESA, DEMO_DISENADOR_ID, DEMO_COORDINACION_ID } from "./demoState";
import { CHECKLIST_DEMO, TIPOS_PIEZA_DEMO } from "./checklistDemo";

export type Fila = Record<string, any>;
export type Base = Record<string, Fila[]>;

const ESTADOS = [
  "ideacion",
  "desarrollo_medico",
  "revision_direccion",
  "aprobacion_cliente_medico",
  "desarrollo_grafico",
  "revision_direccion_grafico",
  "validacion_medica_final",
  "aprobacion_cliente_grafico",
  "sometimiento_final",
  "crc",
  "aprobado",
  "produccion",
  "implementado",
  "archivado",
];
export const IDX: Record<string, number> = Object.fromEntries(ESTADOS.map((s, i) => [s, i]));
export const estadosOrden = ESTADOS;

// Generador pseudoaleatorio con semilla: los mismos datos en cada carga.
function azar(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let contador = 0;
export function nuevoId(prefijo = "e") {
  contador += 1;
  const r = Math.floor(Math.random() * 1e12).toString(16).padStart(12, "0");
  const n = contador.toString(16).padStart(4, "0");
  const p = (prefijo + "0000000").slice(0, 8);
  return `${p}-${n}-4000-8000-${r}`;
}

const DIA = 86400000;
export const hoy0 = () => {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  return d;
};
export const iso = (d: Date) => d.toISOString();
export const fecha = (d: Date) => d.toISOString().slice(0, 10);
const masDias = (d: Date, n: number) => new Date(d.getTime() + n * DIA);

export function crearBase(): Base {
  const r = azar(225);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const hoy = hoy0();

  // ── Clientes ficticios ──
  // Logotipos ficticios (iniciales sobre un color) para mostrar la identidad del cliente.
  const logo = (iniciales: string, color: string) =>
    "data:image/svg+xml," +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48"><rect width="48" height="48" rx="10" fill="${color}"/><text x="24" y="31" font-family="Arial,Helvetica,sans-serif" font-size="18" font-weight="700" fill="#fff" text-anchor="middle">${iniciales}</text><rect x="58" y="14" width="56" height="7" rx="3.5" fill="${color}" opacity=".85"/><rect x="58" y="27" width="38" height="7" rx="3.5" fill="${color}" opacity=".45"/></svg>`);
  const clientes: Fila[] = [
    { id: DEMO_CLIENTE_EMPRESA, nombre: "Laboratorios Aurora", email: "marketing@aurora-demo.mx", telefono: "55 0000 1001", estado: "activo", etiqueta_codigo_interno: "Código Aurora", etiqueta_codigo_regulatorio: "Aviso COFEPRIS", etiqueta_sistema_aprobacion: "ID en Veeva", especificaciones_impresion_default: "Couché 150 g, 4×4 tintas, barniz a registro", logo_url: logo("LA", "#2F6FB5") },
    { id: "c0000000-0000-4000-8000-000000000002", nombre: "BioNova Pharma", email: "brand@bionova-demo.mx", telefono: "55 0000 1002", estado: "activo", etiqueta_codigo_interno: "Código BioNova", etiqueta_codigo_regulatorio: "Aviso COFEPRIS", etiqueta_sistema_aprobacion: "ID PromoMats", especificaciones_impresion_default: "Bond 120 g, 4×0 tintas", logo_url: logo("BN", "#2E9E5B") },
    { id: "c0000000-0000-4000-8000-000000000003", nombre: "Farmacéutica Delta", email: "comunicacion@delta-demo.mx", telefono: "55 0000 1003", estado: "activo", etiqueta_codigo_interno: "Folio Delta", etiqueta_codigo_regulatorio: "Aviso COFEPRIS", etiqueta_sistema_aprobacion: "ID Zinc", especificaciones_impresion_default: null, logo_url: logo("FD", "#8A4FB0") },
  ].map((c) => ({ ...c, created_at: iso(masDias(hoy, -240)) }));

  const unidades: Fila[] = [
    { cliente: 0, nombre: "Cardiometabólico" },
    { cliente: 0, nombre: "Sistema nervioso central" },
    { cliente: 1, nombre: "Respiratorio" },
    { cliente: 2, nombre: "Salud de la mujer" },
  ].map((u, i) => ({ id: `b0000000-0000-4000-8000-00000000000${i + 1}`, cliente_id: clientes[u.cliente].id, nombre: u.nombre, estado: "activo", created_at: iso(masDias(hoy, -230)) }));

  const indicaciones: Fila[] = ["Hipertensión arterial", "Diabetes tipo 2", "Migraña", "Asma", "Osteoporosis", "Dislipidemia"].map((n, i) => ({
    id: `a0000000-0000-4000-8000-00000000000${i + 1}`, nombre: n, estado: "activo", created_at: iso(masDias(hoy, -230)),
  }));

  const productos: Fila[] = [
    { n: "Cardiolex 10 mg", c: 0, u: 0, ind: [0, 5] },
    { n: "Glucanova XR", c: 0, u: 0, ind: [1] },
    { n: "Neurafen", c: 0, u: 1, ind: [2] },
    { n: "Respiral Inhalador", c: 1, u: 2, ind: [3] },
    { n: "Bionasal", c: 1, u: 2, ind: [3] },
    { n: "Ossea D", c: 2, u: 3, ind: [4] },
    { n: "Lipiden 20 mg", c: 2, u: 3, ind: [5] },
  ].map((p, i) => ({ id: `90000000-0000-4000-8000-00000000000${i + 1}`, nombre: p.n, cliente_id: clientes[p.c].id, unidad_id: unidades[p.u].id, estado: "activo", created_at: iso(masDias(hoy, -220)), _ind: p.ind }));

  // ── Personas ficticias ──
  const perfiles: Fila[] = [
    { id: DEMO_ADMIN_ID, nombre: "Admin demo", email: "admin@demo.spark225.mx", rol: "admin", cliente_id: null },
    { id: DEMO_DISENADOR_ID, nombre: "Paco", email: "paco@demo.spark225.mx", rol: "creativo", cliente_id: null },
    { id: DEMO_CLIENTE_ID, nombre: "Ana Ruiz (Aurora)", email: "cliente@aurora-demo.mx", rol: "cliente", cliente_id: DEMO_CLIENTE_EMPRESA },
    { id: "e1000000-0000-4000-8000-000000000003", nombre: "Dra. Valeria Ríos", email: "medico@demo.spark225.mx", rol: "medical", cliente_id: null },
    { id: "e1000000-0000-4000-8000-000000000004", nombre: "Diego Montes", email: "diseno@demo.spark225.mx", rol: "creativo", cliente_id: null },
    { id: "e1000000-0000-4000-8000-000000000005", nombre: "Sofía Lara", email: "diseno2@demo.spark225.mx", rol: "creativo", cliente_id: null },
    { id: "e1000000-0000-4000-8000-000000000006", nombre: "Iván Peña", email: "veeva@demo.spark225.mx", rol: "veeva", cliente_id: null },
    { id: "e1000000-0000-4000-8000-000000000007", nombre: "Marta Gil (BioNova)", email: "marta@bionova-demo.mx", rol: "cliente", cliente_id: clientes[1].id },
    { id: "e1000000-0000-4000-8000-000000000008", nombre: "Luis Vega (Delta)", email: "luis@delta-demo.mx", rol: "cliente", cliente_id: clientes[2].id },
    // Bloque 1: un administrador SIN poderes y un segundo contacto por laboratorio.
    { id: DEMO_COORDINACION_ID, nombre: "Coordinación demo", email: "coordinacion@demo.spark225.mx", rol: "admin", cliente_id: null },
    { id: "e1000000-0000-4000-8000-000000000010", nombre: "Jorge Salas (Aurora)", email: "jorge@aurora-demo.mx", rol: "cliente", cliente_id: DEMO_CLIENTE_EMPRESA },
    { id: "e1000000-0000-4000-8000-000000000011", nombre: "Elena Cruz (BioNova)", email: "elena@bionova-demo.mx", rol: "cliente", cliente_id: clientes[1].id },
    { id: "e1000000-0000-4000-8000-000000000012", nombre: "Rosa Medina (Delta)", email: "rosa@delta-demo.mx", rol: "cliente", cliente_id: clientes[2].id },
    // Bloque 2: alguien que se registró y espera que le asignen rol o laboratorio.
    // Como en la base real (handle_new_user): entra con rol «cliente» y sin laboratorio.
    { id: "e1000000-0000-4000-8000-000000000013", nombre: "Laura Pineda", email: "laura.pineda@externo-demo.mx", rol: "cliente", cliente_id: null },
  ].map((p: Fila) => ({
    ...p,
    estado: "activo", // pendiente = sin rol ni laboratorio (como en la base real)
    // Contactos de cliente: el primero de cada laboratorio aprueba; el segundo solo ve.
    tipo_contacto: p.rol !== "cliente" || !p.cliente_id ? null : ["e1000000-0000-4000-8000-000000000010", "e1000000-0000-4000-8000-000000000011", "e1000000-0000-4000-8000-000000000012"].includes(p.id) ? "solo_ve" : "aprueba",
    // Poderes aparte del rol: en la demo solo «Admin demo» los tiene.
    poderes: p.id === DEMO_ADMIN_ID ? ["administrador", "programador"] : [],
    suspendido: false,
    created_at: iso(masDias(hoy, -200)),
  }));
  const internos = perfiles.filter((p) => p.rol && p.rol !== "cliente" && p.rol !== "admin" && p.id !== DEMO_DISENADOR_ID);
  const porId = (id: string) => perfiles.find((p) => p.id === id)!;
  const VALERIA = "e1000000-0000-4000-8000-000000000003", DIEGO = "e1000000-0000-4000-8000-000000000004", SOFIA = "e1000000-0000-4000-8000-000000000005";
  const paco = perfiles.find((p) => p.id === DEMO_DISENADOR_ID)!;
  // Contacto principal de cada laboratorio: firma sus comentarios y decisiones (nunca el de otro laboratorio).
  const contacto = (clienteId: string) => perfiles.find((p) => p.rol === "cliente" && p.cliente_id === clienteId)!;

  // ── Materiales ──
  const formatos = ["Ayuda visual", "Folleto para paciente", "Banner digital", "Email médico", "Video corto", "Infografía", "Presentación para congreso", "Post para redes"];
  const temas = ["lanzamiento", "beneficios clave", "posología", "estudio clínico", "adherencia", "mecanismo de acción", "preguntas frecuentes", "recordatorio de marca"];
  // Ejercicio con Paco (26 nov 2026): solo 3 materiales, uno por laboratorio
  // ficticio, todos de Paco y esperando la revisión del cliente. Sin historial
  // previo, para que el ciclo cliente → Paco se vea desde cero.
  // Bloque 1 (1 dic 2026): los 3 del ejercicio siguen igual (folios 1001–1003, sin
  // historial) y se suman 12 en todas las etapas, con historial y varios
  // responsables, para probar el panel de administrador.
  type Plan = { prod: number; etapa: number; formato: string; tema: string; resp?: string; hist?: boolean; tarde?: boolean; visible?: boolean };
  const EJERCICIO: Plan[] = [
    { prod: 0, etapa: 7, formato: "Ayuda visual", tema: "lanzamiento" },        // Aurora · diseño
    { prod: 3, etapa: 3, formato: "Folleto para paciente", tema: "técnica de inhalación" }, // BioNova · contenido médico
    { prod: 5, etapa: 7, formato: "Post para redes", tema: "recordatorio de marca" }, // Delta · diseño
    { prod: 1, etapa: 1, formato: "Folleto para paciente", tema: "adherencia", resp: VALERIA, hist: true },
    { prod: 2, etapa: 2, formato: "Email médico", tema: "mecanismo de acción", resp: VALERIA, hist: true },
    { prod: 0, etapa: 4, formato: "Banner digital", tema: "beneficios clave", resp: DIEGO, hist: true, tarde: true },
    { prod: 4, etapa: 5, formato: "Infografía", tema: "posología", resp: SOFIA, hist: true },
    { prod: 6, etapa: 6, formato: "Presentación para congreso", tema: "estudio clínico", resp: VALERIA, hist: true, tarde: true },
    { prod: 3, etapa: 8, formato: "Video corto", tema: "preguntas frecuentes", resp: DEMO_DISENADOR_ID, hist: true },
    { prod: 1, etapa: 9, formato: "Post para redes", tema: "lanzamiento", resp: DIEGO, hist: true },
    { prod: 5, etapa: 10, formato: "Folleto para paciente", tema: "beneficios clave", resp: SOFIA, hist: true },
    { prod: 2, etapa: 11, formato: "Ayuda visual", tema: "posología", resp: DEMO_DISENADOR_ID, hist: true },
    { prod: 0, etapa: 12, formato: "Email médico", tema: "recordatorio de marca", resp: DIEGO, hist: true },
    { prod: 6, etapa: 0, formato: "Infografía", tema: "adherencia", resp: DEMO_DISENADOR_ID },
    { prod: 4, etapa: 4, formato: "Banner digital", tema: "lanzamiento", resp: SOFIA, hist: true },
    // Revisión de Dirección (4 dic 2026): histórico de entregados y materiales en
    // planeación, para las secciones Entregados, En planeación y Reportes del cliente.
    { prod: 1, etapa: 12, formato: "Ayuda visual", tema: "estudio clínico", resp: DIEGO, hist: true },
    { prod: 2, etapa: 12, formato: "Video corto", tema: "lanzamiento", resp: DEMO_DISENADOR_ID, hist: true },
    { prod: 3, etapa: 12, formato: "Email médico", tema: "adherencia", resp: VALERIA, hist: true },
    { prod: 5, etapa: 12, formato: "Infografía", tema: "posología", resp: SOFIA, hist: true },
    { prod: 0, etapa: 0, formato: "Presentación para congreso", tema: "estudio clínico", resp: DEMO_DISENADOR_ID, visible: true },
    { prod: 4, etapa: 0, formato: "Post para redes", tema: "beneficios clave", resp: VALERIA, visible: true },
  ];
  const plan = EJERCICIO.map((e) => e.etapa);

  const materiales: Fila[] = [];
  const historial: Fila[] = [];
  const comentarios: Fila[] = [];
  const aprobaciones: Fila[] = [];
  const archivos: Fila[] = [];
  const versiones: Fila[] = [];
  const cambiosFecha: Fila[] = [];
  const paquete: Fila[] = [];
  const candados: Fila[] = [];

  // Conversaciones de ejemplo distintas por material (retro de Dirección, 8 dic 2026:
  // antes los cuatro mensajes del cliente decían lo mismo). Pregunta del cliente
  // y respuesta de Spark225, en pares.
  const CONVERSACIONES: [string, string][] = [
    ["¿Podemos destacar más el beneficio principal en la portada?", "Claro. Lo destacamos en la portada y le enviamos la nueva versión para su revisión."],
    ["La referencia 2 debe citar la IPP vigente, no la anterior.", "Gracias. Actualizamos la referencia 2 a la IPP vigente; ya está en la versión que le compartimos."],
    ["¿Es posible tener también una versión en formato horizontal?", "Sí. Preparamos la versión horizontal y la sumamos al paquete final; le confirmamos la fecha esta semana."],
    ["El color del logo se ve distinto al de la guía de marca.", "Tiene razón: corregimos el color con el código de la guía. Puede compararlo con la versión anterior en la ficha."],
    ["¿Podemos sumar la leyenda de farmacovigilancia al pie?", "Agregada al pie de cada lámina. El área médica de Spark225 ya la validó."],
    ["El tamaño de letra de las referencias es muy pequeño.", "Lo aumentamos a 7 puntos, el mínimo legible para impresión; ya puede verlo en la versión vigente."],
    ["¿Pueden enviarnos también el archivo para la app del congreso?", "Con gusto. Lo incluimos en el paquete final con las medidas que pide la app."],
    ["Favor de cambiar la fotografía de la portada por una con paciente adulto mayor.", "Cambiamos la fotografía por una de paciente adulto mayor con licencia vigente; quedamos atentos a su revisión."],
  ];
  // Contador por laboratorio: así ningún cliente ve dos veces el mismo mensaje.
  const convDe: Record<string, number> = {};

  plan.forEach((etapa, i) => {
    const prod = productos[EJERCICIO[i].prod];
    const cli = clientes.find((c) => c.id === prod.cliente_id)!;
    const ind = indicaciones[pick(prod._ind as number[])];
    // Paco lleva las cuentas de Aurora y BioNova; los demás, el resto.
    pick(internos); // conserva la secuencia de la semilla de los 3 originales
    const resp = EJERCICIO[i].resp ? porId(EJERCICIO[i].resp!) : paco;
    const CON_HISTORIAL = !!EJERCICIO[i].hist;
    const formato = EJERCICIO[i].formato;
    const id = `f0000000-0000-4000-8000-${(i + 1).toString().padStart(12, "0")}`;
    // Cuántos días lleva: más avanzado, más antiguo.
    const edad = Math.round(6 + etapa * 5 + r() * 12);
    const solicitado = masDias(hoy, -edad);
    const duraEtapa = 2 + Math.round(r() * 4);
    // Fechas de etapa: cada etapa dura unos días hasta la actual.
    let t = solicitado;
    for (let k = 0; k <= etapa; k++) {
      const fin = k < etapa ? masDias(t, 1 + Math.round(r() * 3)) : null;
      historial.push({ id: nuevoId("h"), material_id: id, status: ESTADOS[k], inicio: iso(t), fin: fin ? iso(fin) : null });
      if (fin) t = fin;
    }
    const restantes = Math.max(0, 10 - etapa);
    const comprometidaOriginal = masDias(solicitado, 30 + Math.round(r() * 10));
    // Algunos van tarde a propósito.
    const tarde = !!EJERCICIO[i].tarde;
    const comprometida = tarde ? masDias(hoy, -(2 + (i % 5))) : masDias(hoy, restantes * 3 + 4 + Math.round(r() * 6));
    const requerida = masDias(comprometida, (i % 4) - 1);
    const aprobadoAt = etapa >= 10 ? masDias(solicitado, edad - 3) : null;
    const conCodigos = etapa >= 9;
    const codigosAt = conCodigos ? masDias(t, -1) : null;
    const entregado = etapa >= 11 && i % 5 !== 0 ? masDias(codigosAt!, 1) : null;
    const visible = EJERCICIO[i].visible ?? (etapa >= 2 || i % 3 === 0);

    materiales.push({
      id,
      folio: 1000 + i + 1,
      titulo: `${formato} · ${prod.nombre} · ${EJERCICIO[i].tema}`,
      cliente_id: cli.id,
      producto_id: prod.id,
      indicacion_id: ind.id,
      unidad_id: prod.unidad_id,
      status: ESTADOS[etapa],
      prioridad: pick(["alta", "media", "media", "baja"]),
      formato_material: formato,
      responsable_principal_id: resp.id,
      fecha_solicitud: fecha(solicitado),
      fecha_comprometida: fecha(comprometida),
      fecha_comprometida_original: fecha(comprometidaOriginal),
      fecha_requerida_cliente: fecha(requerida),
      motivo_fecha_requerida: null,
      visible_para_cliente: visible,
      version: `v${1 + (etapa > 4 ? 1 : 0) + (etapa > 7 ? 1 : 0)}`,
      codigo_aprobacion_interna: conCodigos ? `AUR-${2026}-${(300 + i).toString()}` : null,
      codigo_regulatorio: conCodigos ? `${(253300 + i * 7).toString()}P${(i % 9) + 1}` : null,
      id_sistema_aprobacion: conCodigos ? `VV-${(88000 + i * 13).toString()}` : null,
      codigos_registrados_at: codigosAt ? iso(codigosAt) : null,
      paquete_final_entregado_at: entregado ? iso(entregado) : null,
      aprobado_at: aprobadoAt ? iso(aprobadoAt) : null,
      created_at: iso(solicitado),
      updated_at: iso(masDias(hoy, -Math.round(r() * 3))),
      _duraEtapa: duraEtapa,
    });

    if (tarde && etapa > 0) {
      cambiosFecha.push({ id: nuevoId("d"), material_id: id, fecha_anterior: fecha(comprometidaOriginal), fecha_nueva: fecha(comprometida), motivo: "El cliente pidió ajustar el mensaje principal.", categoria: "cliente", changed_by: resp.id, changed_by_name: resp.nombre, changed_at: iso(masDias(hoy, -6)) });
    }

    // Archivos: a partir del desarrollo hay al menos una pieza.
    if (etapa >= 1) {
      const fileId = nuevoId("a");
      const nVers = etapa >= 3 ? 2 : 1;
      const NOTAS = ["", "Se corrigió la cita del estudio en la lámina 3, a pedido del médico."];
      archivos.push({ id: fileId, material_id: id, nombre: `${formato.replace(/ /g, "_")}_${prod.nombre.split(" ")[0]}.pdf`, tipo: "application/pdf", created_by: resp.id, created_at: iso(masDias(solicitado, 2)) });
      for (let v = 1; v <= nVers; v++) {
        versiones.push({ id: nuevoId("b"), file_id: fileId, version_number: v, storage_path: `demo/${id}/${fileId}/v${v}.pdf`, tamano_bytes: 480000 + v * 91000, visibilidad: "visible_para_cliente", es_final: v === nVers, subido_por: resp.id, fecha_carga: iso(masDias(solicitado, 2 + v * 4)), nota: NOTAS[v - 1] || null });
      }
      if (etapa >= 4) {
        const imgId = nuevoId("a");
        archivos.push({ id: imgId, material_id: id, nombre: `Arte_${prod.nombre.split(" ")[0]}.png`, tipo: "image/png", created_by: resp.id, created_at: iso(masDias(solicitado, 8)) });
        versiones.push({ id: nuevoId("b"), file_id: imgId, version_number: 1, storage_path: `demo/${id}/${imgId}/v1.png`, tamano_bytes: 820000, visibilidad: "visible_para_cliente", es_final: true, subido_por: resp.id, fecha_carga: iso(masDias(solicitado, 9)) });
      }
    }

    // Conversación: notas internas y comentarios con el cliente.
    if (CON_HISTORIAL && etapa >= 2) {
      comentarios.push({ id: nuevoId("c"), material_id: id, texto: "Referencias revisadas; falta validar la cita del estudio en la lámina 3.", autor_id: internos[0].id, visibilidad: "interno", parent_id: null, version_id: null, requiere_cambio: false, estado: "resuelto", created_at: iso(masDias(solicitado, 5)) });
    }
    // Dudas de contenido (retro del área médica, 17 dic 2026): resuelta en los que ya avanzaron,
    // abierta en algunos que siguen en diseño.
    if (CON_HISTORIAL && etapa >= 1) {
      const medico = internos.find((p) => p.rol === "medical") ?? internos[0];
      const abierta = etapa <= 3 && i % 2 === 0;
      const duda = { id: nuevoId("c"), material_id: id, tipo: "duda", dirigido_a: medico.id, texto: abierta ? "¿La dosis de la lámina 2 va con la indicación nueva o con la anterior?" : "¿El estudio pivotal se cita con el año de publicación o con el de la IPP?", autor_id: resp.id, visibilidad: "interno", parent_id: null, version_id: null, requiere_cambio: false, estado: abierta ? "abierto" : "resuelto", resuelto_por: abierta ? null : medico.id, resuelto_at: abierta ? null : iso(masDias(solicitado, 4)), created_at: iso(masDias(solicitado, 3)) };
      comentarios.push(duda);
      if (!abierta) comentarios.push({ id: nuevoId("c"), material_id: id, tipo: "duda", texto: "Con el año de publicación, y la IPP en la referencia aparte.", autor_id: medico.id, visibilidad: "interno", parent_id: duda.id, version_id: null, requiere_cambio: false, estado: "resuelto", created_at: iso(masDias(solicitado, 4)) });
    }
    if (CON_HISTORIAL && etapa >= 3) {
      const par = CONVERSACIONES[(convDe[cli.id] = (convDe[cli.id] ?? -1) + 1) % CONVERSACIONES.length];
      const cc = { id: nuevoId("c"), material_id: id, texto: par[0], autor_id: contacto(cli.id).id, visibilidad: "visible_para_cliente", parent_id: null, version_id: null, requiere_cambio: false, estado: "resuelto", created_at: iso(masDias(solicitado, 9)) };
      comentarios.push(cc);
      comentarios.push({ id: nuevoId("c"), material_id: id, texto: par[1], autor_id: resp.id, visibilidad: "visible_para_cliente", parent_id: cc.id, version_id: null, requiere_cambio: false, estado: "resuelto", created_at: iso(masDias(solicitado, 10)) });
    }
    if (CON_HISTORIAL && etapa >= 4) {
      aprobaciones.push({ id: nuevoId("p"), material_id: id, stage: "aprobacion_cliente_medico", decision: i % 4 === 0 ? "cambios" : "aprobado", motivo: i % 4 === 0 ? ["referencias_incorrectas", "ortografia_redaccion", "solicitud_fuera_plan", "otro"][(i / 4) % 4] : null, approver_id: contacto(cli.id).id, comentario: i % 4 === 0 ? "Ajustar el claim de eficacia." : "Contenido médico aprobado.", version_id: null, created_at: iso(masDias(solicitado, 12)) });
    }
    if (CON_HISTORIAL && etapa >= 8 && i % 3 === 1) {
      aprobaciones.push({ id: nuevoId("p"), material_id: id, stage: "aprobacion_cliente_grafico", decision: "cambios", motivo: i % 2 ? "error_diseno" : "ortografia_redaccion", approver_id: contacto(cli.id).id, comentario: "Ajustar el diseño de la portada.", version_id: null, created_at: iso(masDias(solicitado, 18)) });
    }
    if (CON_HISTORIAL && etapa >= 8) {
      aprobaciones.push({ id: nuevoId("p"), material_id: id, stage: "aprobacion_cliente_grafico", decision: "aprobado", approver_id: contacto(cli.id).id, comentario: "Diseño aprobado.", version_id: null, created_at: iso(masDias(solicitado, 22)) });
    }
    if (etapa >= 10) {
      ["PDF final para impresión", "Archivos abiertos (AI/INDD)", "Versión digital optimizada"].forEach((n, k) => {
        const ok = !!entregado || k === 0;
        paquete.push({ id: nuevoId("q"), material_id: id, item_name: n, detalle: null, entregado: ok, entregado_by: ok ? resp.id : null, entregado_by_name: ok ? resp.nombre : null, entregado_at: ok ? iso(entregado ?? masDias(hoy, -1)) : null });
      });
    }
    if (CON_HISTORIAL && i % 9 === 4) {
      candados.push({ id: nuevoId("k"), material_id: id, status_desde: ESTADOS[etapa], status_hacia: ESTADOS[Math.min(etapa + 1, 13)], status_destino: ESTADOS[Math.min(etapa + 1, 13)], mensaje: "Candado: falta la aprobación del cliente antes de avanzar.", usuario: resp.id, created_at: iso(masDias(hoy, -3)) });
    }
  });

  // ── «Mi proyecto» (SQL 24). Todo es ficticio: Aurora con cifras y Delta con los datos aún pendientes. ──
  const mes = (n: number) => { const d = new Date(hoy.getFullYear(), hoy.getMonth() + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; };
  const finMes = (n: number) => { const d = new Date(hoy.getFullYear(), hoy.getMonth() + n + 1, 0); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const proy = (cliente: number, unidad: number) => ({ cliente_id: clientes[cliente].id, unidad_id: unidades[unidad].id });
  const idP = (tipo: number, i: number) => `f${tipo}000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
  const proyectoResultados: Fila[] = [
    { ...proy(0, 0), periodo: mes(-1), citas: 48, ventas: 126000, origenes: [["Facebook e Instagram", 21], ["Google", 14], ["Sitio web", 6], ["Recomendación", 4]], nota: "Los anuncios nuevos trajeron más citas que los anteriores.", actualizado_al: finMes(-1), publicado: true },
    { ...proy(0, 0), periodo: mes(-2), citas: 39, ventas: 101500, origenes: [["Facebook e Instagram", 16], ["Google", 13], ["Sitio web", 5], ["Recomendación", 5]], nota: null, actualizado_al: finMes(-2), publicado: true },
    { ...proy(0, 0), periodo: mes(-3), citas: 31, ventas: null, origenes: [["Facebook e Instagram", 14], ["Google", 11], ["Sitio web", 6]], nota: null, actualizado_al: finMes(-3), publicado: true },
  ].map((x, i) => ({ ...x, id: idP(1, i), origenes: (x.origenes as [string, number][]).map(([origen, citas]) => ({ origen, citas })) }));
  const proyectoTrabajos: Fila[] = [
    { ...proy(0, 0), estado: "en_curso", titulo: "Anuncios nuevos para el mes", detalle: "Tres mensajes distintos para saber cuál trae más citas.", fecha: fecha(masDias(hoy, 6)), necesitamos: null },
    { ...proy(0, 0), estado: "en_curso", titulo: "Página para agendar más rápido", detalle: "Menos pasos para que las personas aparten su cita.", fecha: fecha(masDias(hoy, 12)), necesitamos: "confirmar los horarios disponibles de atención." },
    { ...proy(0, 0), estado: "sigue", titulo: "Recordatorios de cita por WhatsApp", detalle: "Para que menos personas falten a su cita.", fecha: fecha(masDias(hoy, 25)), necesitamos: null },
    { ...proy(0, 0), estado: "listo", titulo: "Campaña en Google en marcha", detalle: "Ya aparece cuando alguien busca su especialidad.", fecha: fecha(masDias(hoy, -9)), necesitamos: null },
    { ...proy(0, 0), estado: "en_curso", titulo: "Borrador que el cliente no ve", detalle: "Sirve para probar que lo no publicado no le aparece.", fecha: null, necesitamos: null, publicado: false },
    { ...proy(2, 3), estado: "en_curso", titulo: "Estrategia de lanzamiento", detalle: "A quién hablarle, con qué mensaje y en qué canales.", fecha: fecha(masDias(hoy, 14)), necesitamos: "elegir a la persona que aprobará la estrategia." },
    { ...proy(2, 3), estado: "sigue", titulo: "Medición de citas y ventas", detalle: "Con esto se llenarán los resultados de esta página.", fecha: fecha(masDias(hoy, 30)), necesitamos: null },
  ].map((x, i) => ({ publicado: true, created_at: iso(masDias(hoy, -i)), ...x, id: idP(2, i) }));

  return {
    proyecto_accesos: [{ id: idP(4, 0), perfil_id: DEMO_CLIENTE_ID }, { id: idP(4, 1), perfil_id: "e1000000-0000-4000-8000-000000000008" }],
    proyecto_resultados: proyectoResultados,
    proyecto_trabajos: proyectoTrabajos,
    proyecto_comentarios: [
      { ...proy(0, 0), id: idP(3, 0), autor_id: DEMO_CLIENTE_ID, sobre: "Resultados", texto: "¿Por qué subieron las citas que llegaron de Facebook e Instagram?", created_at: iso(masDias(hoy, -3)) },
      { ...proy(0, 0), id: idP(3, 1), autor_id: DEMO_ADMIN_ID, sobre: "Resultados", texto: "Porque los anuncios nuevos explican mejor cómo agendar. Este mes probaremos dos más.", created_at: iso(masDias(hoy, -2)) },
    ],
    clients: clientes,
    business_units: unidades,
    products: productos.map(({ _ind, ...p }) => p),
    indications: indicaciones,
    profiles: perfiles,
    materials: materiales.map(({ _duraEtapa, ...m }) => m),
    status_history: historial,
    comments: comentarios,
    approvals: aprobaciones,
    files: archivos,
    file_versions: versiones,
    commitment_date_changes: cambiosFecha,
    final_package_items: paquete,
    candado_events: candados,
    material_assignees: [],
    regulatory_reviews: [],
    checklist_templates: CHECKLIST_DEMO.map((c, i) => ({
      id: `c1000000-0000-4000-8000-${(i + 1).toString().padStart(12, "0")}`,
      cliente_id: null,
      tipo: c.tipo,
      item: c.item,
      detalle: c.detalle,
      formatos: c.formatos === "todos" ? null : String(c.formatos).split(", "),
      pase: (c as any).pase ?? (c.tipo === "pre_envio_medico" ? "medico" : c.tipo === "paquete_final" ? "paquete" : "produccion"),
      orden: c.orden,
      activo: true,
      created_at: iso(masDias(hoy, -60)),
    })),
    pre_send_items: [],
    // Bitácora de acciones con poderes (SQL 09). La llena la app; nadie la edita ni la borra.
    auditoria: [],
    // Invitaciones pendientes (SQL 10). Al entrar por primera vez, la persona recibe su rol o laboratorio.
    // Una persona del equipo con enlace pendiente, para probar la asignación previa.
    invitaciones: [{ id: "i0000000-0000-4000-8000-000000000001", at: iso(masDias(hoy, -2)), email: "nuevo.creativo@ejemplo.com", nombre: "Creativo nuevo (demo)", rol: "creative", cliente_id: null, tipo_contacto: null, estado: "pendiente", tipo: "alta", motivo: "Demo", expira_at: iso(masDias(hoy, 5)) }],
    // Bloque 3 (SQL 11): solicitudes de los clientes, anuncios, mantenimiento y correcciones de decisiones.
    solicitudes: [
      { cli: 0, por: DEMO_CLIENTE_ID, prod: 1, ind: 1, tipo: "Folleto para paciente", titulo: "Folleto de inicio de tratamiento", brief: "Pieza para entregar en consulta: cómo tomar el medicamento la primera semana y qué esperar. Tono cercano, lenguaje sencillo.", dias: 21, hace: 1, estado: "nueva" },
      { cli: 1, por: "e1000000-0000-4000-8000-000000000007", prod: 4, ind: 3, tipo: "Banner digital", titulo: "Banner para congreso de neumología", brief: "Tres tamaños para la app del congreso. Mensaje principal: alivio en la temporada de alergias.", dias: 10, hace: 3, estado: "nueva" },
      { cli: 2, por: "e1000000-0000-4000-8000-000000000008", prod: 6, ind: 5, tipo: "Infografía", titulo: "Infografía de metas de colesterol", brief: "Para redes del laboratorio. Falta confirmar si la usaremos también impresa.", dias: 30, hace: 6, estado: "necesita_info", respuesta: "¿Se usará impresa? Si sí, ¿en qué tamaño?" },
    ].map((x, i) => ({
      id: `5a000000-0000-4000-8000-${(i + 1).toString().padStart(12, "0")}`,
      at: iso(masDias(hoy, -x.hace)),
      created_at: iso(masDias(hoy, -x.hace)),
      cliente_id: clientes[x.cli].id,
      solicitado_por: x.por,
      tipo_pieza: x.tipo,
      titulo: x.titulo,
      brief: x.brief,
      producto_id: productos[x.prod].id,
      indicacion_id: indicaciones[x.ind].id,
      fecha_deseada: fecha(masDias(hoy, x.dias)),
      referencias: [],
      estado: x.estado,
      respuesta: x.respuesta ?? null,
      material_id: null,
    })),
    anuncios: [],
    ssam_estado: [{ id: "general", mantenimiento: false, mensaje: null }],
    decision_correcciones: [],
    // Bloque 4 (SQL 12): calificaciones del cliente, detalle de su decisión y constancia de aperturas.
    // Dos calificaciones de ejemplo sobre materiales ya aprobados, para los reportes.
    calificaciones: materiales
      .filter((m) => IDX[m.status] >= 10 && IDX[m.status] <= 12)
      .slice(0, 2)
      .map((m, i) => ({
        id: `ca000000-0000-4000-8000-00000000000${i + 1}`,
        material_id: m.id,
        cliente_id: m.cliente_id,
        por: contacto(m.cliente_id).id,
        general: i ? 4 : 5,
        calidad: i ? 4 : 5,
        tiempo: i ? 3 : 5,
        brief: 5,
        comentario: i ? "Muy bien, aunque tardó un poco más de lo planeado." : null,
        at: iso(masDias(hoy, -5 - i)),
      })),
    decision_detalle: [],
    aperturas_version: [],
    // Bloque 6 (SQL 13): tipos de pieza con su flujo. Vacía: la app usa los de siempre hasta que el administrador los guarde.
    // Catálogo de tipos de pieza (igual que el SQL 23).
    tipos_pieza: TIPOS_PIEZA_DEMO.map((nombre, i) => ({ id: `7a000000-0000-4000-8000-${(i + 1).toString().padStart(12, "0")}`, nombre, orden: (i + 1) * 10, activo: true, etapas: [], revisores: {} })),
    // Checklist del cliente antes de aprobar (tabla propia, SQL 13). Vacía: se usan los 4 puntos de siempre.
    checklist_cliente: [],
    // Bloque 7 (SQL 14): textos y reglas del modo programador (borrador, publicado y versiones).
    ssam_config: [],
  };
}

// ── Vistas calculadas a partir de las tablas (siempre al día) ──────────────

const ACTIVOS_HASTA = IDX["crc"]; // de ideación a CRC = en curso
const diasEntre = (a?: string | null, b?: string | null) =>
  a && b ? Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / DIA)) : null;

function depende(status: string) {
  if (status === "aprobacion_cliente_medico" || status === "aprobacion_cliente_grafico") return "cliente";
  if (status === "sometimiento_final" || status === "crc") return "cliente_regulatorio";
  return "spark225";
}

function etapaCliente(status: string) {
  const i = IDX[status] ?? 0;
  if (i === 0) return "Planeado";
  if (status === "aprobacion_cliente_medico" || status === "aprobacion_cliente_grafico") return "En revisión cliente";
  if (i >= 8 && i <= 9) return "En aprobación regulatoria";
  if (i >= 10) return "Aprobado";
  return "En desarrollo";
}

export function calcularVista(nombre: string, db: Base): Fila[] | null {
  const hoy = hoy0();
  const porId = <T extends Fila>(t: T[]) => new Map(t.map((x) => [x.id, x]));
  const cli = porId(db.clients);
  const prod = porId(db.products);
  const ind = porId(db.indications);
  const uni = porId(db.business_units);
  const per = porId(db.profiles);
  const nombreDe = (m: Fila) => ({
    cliente: cli.get(m.cliente_id)?.nombre ?? null,
    producto: prod.get(m.producto_id)?.nombre ?? null,
    indicacion: ind.get(m.indicacion_id)?.nombre ?? null,
    unidad: uni.get(m.unidad_id)?.nombre ?? null,
    responsable: per.get(m.responsable_principal_id)?.nombre ?? null,
  });
  const hist = (id: string) => db.status_history.filter((h) => h.material_id === id).sort((a, b) => a.inicio.localeCompare(b.inicio));

  switch (nombre) {
    case "v_material_hierarchy":
      return db.materials.map((m) => ({ material_id: m.id, folio: m.folio, ...nombreDe(m) }));

    case "v_material_metrics":
      return db.materials.map((m) => {
        const n = nombreDe(m);
        const h = hist(m.id);
        const dias = (f: (s: string) => boolean) =>
          h.filter((x) => f(x.status)).reduce((s, x) => s + (diasEntre(x.inicio, x.fin ?? iso(hoy)) ?? 0), 0);
        const cambios = db.approvals.filter((a) => a.material_id === m.id && a.decision === "cambios").length;
        const rondas = db.approvals.filter((a) => a.material_id === m.id).length;
        const fin = m.aprobado_at ?? null;
        const aTiempo = fin ? fin.slice(0, 10) <= m.fecha_comprometida : m.fecha_comprometida >= fecha(hoy);
        const cambiosFecha = db.commitment_date_changes.filter((c) => c.material_id === m.id);
        return {
          material_id: m.id, folio: m.folio, name: m.titulo,
          client_id: m.cliente_id, client_name: n.cliente,
          product_id: m.producto_id, product_name: n.producto,
          indication_id: m.indicacion_id, indication_name: n.indicacion,
          responsible_id: m.responsable_principal_id, responsible_name: n.responsable,
          status: m.status,
          fecha_comprometida: m.fecha_comprometida,
          fecha_comprometida_original: m.fecha_comprometida_original,
          fecha_requerida_cliente: m.fecha_requerida_cliente,
          a_tiempo: aTiempo, a_tiempo_vs_actual: aTiempo,
          a_tiempo_vs_original: fin ? fin.slice(0, 10) <= m.fecha_comprometida_original : m.fecha_comprometida_original >= fecha(hoy),
          a_tiempo_vs_requerida: fin ? fin.slice(0, 10) <= m.fecha_requerida_cliente : m.fecha_requerida_cliente >= fecha(hoy),
          ciclo_dias: diasEntre(m.fecha_solicitud, fin ?? iso(hoy)),
          rondas_con_cliente: rondas,
          aprobado_primera_ronda: rondas > 0 && cambios === 0,
          rechazos: cambios,
          dias_spark225: dias((s) => depende(s) === "spark225"),
          dias_cliente: dias((s) => depende(s) === "cliente"),
          dias_regulatorio: dias((s) => depende(s) === "cliente_regulatorio"),
          dias_en_cola: Math.round((m.folio % 3) * 0.7),
          horas_paquete: m.paquete_final_entregado_at && m.codigos_registrados_at ? Math.round((new Date(m.paquete_final_entregado_at).getTime() - new Date(m.codigos_registrados_at).getTime()) / 3600000) : null,
          cambios_fecha: cambiosFecha.length,
          cambios_fecha_spark225: cambiosFecha.filter((c) => c.categoria === "spark225").length,
          errores_spark: m.folio % 7 === 0 ? 1 : 0,
          cambios_pedidos_cliente: cambios,
          aprobado_sin_error_spark: m.folio % 7 !== 0,
          dias_respuesta_cliente: 1 + (m.folio % 4),
          revisiones_crc: IDX[m.status] >= IDX["crc"] ? 1 + (m.folio % 2) : 0,
          crc_primera: m.folio % 2 === 1,
          bloqueos: db.candado_events.filter((c) => c.material_id === m.id).length,
          comentarios_abiertos: db.comments.filter((c) => c.material_id === m.id && c.estado === "abierto").length,
          dependencia: depende(m.status),
          created_at: m.created_at, updated_at: m.updated_at,
          aprobado_at: m.aprobado_at, fecha_solicitud: m.fecha_solicitud,
          paquete_final_entregado_at: m.paquete_final_entregado_at,
          codigo_aprobacion_interna: m.codigo_aprobacion_interna,
        };
      });

    case "v_stage_durations":
      return db.status_history.map((h) => {
        const m = db.materials.find((x) => x.id === h.material_id);
        const d = diasEntre(h.inicio, h.fin ?? iso(hoy)) ?? 0;
        return {
          material_id: h.material_id, material_name: m?.titulo ?? "", client_name: m ? cli.get(m.cliente_id)?.nombre ?? null : null,
          status: h.status, fecha_inicio: h.inicio, fecha_fin: h.fin, dias: d,
          dias_en_cola: Math.min(1, d), dias_trabajo: Math.max(0, d - 1), en_curso: !h.fin, depende_de: depende(h.status),
        };
      });

    case "v_material_timeline":
      return db.materials.flatMap((m) => {
        const h = hist(m.id);
        const filas: Fila[] = h.map((x, k) => ({ material_id: m.id, orden: k + 1, status: x.status, etapa_cliente: etapaCliente(x.status), depende_de: depende(x.status), inicio: x.inicio, fin: x.fin, tipo: x.fin ? "hecho" : "en_curso" }));
        let t = h.length ? new Date(h[h.length - 1].fin ?? iso(hoy)) : hoy;
        for (let k = IDX[m.status] + 1; k <= IDX["aprobado"]; k++) {
          const fin = masDias(t, 3);
          filas.push({ material_id: m.id, orden: filas.length + 1, status: ESTADOS[k], etapa_cliente: etapaCliente(ESTADOS[k]), depende_de: depende(ESTADOS[k]), inicio: iso(t), fin: iso(fin), tipo: "estimado" });
          t = fin;
        }
        return filas;
      });

    case "v_monthly_trend": {
      const filas: Fila[] = [];
      for (let k = 5; k >= 0; k--) {
        const d = new Date(hoy.getFullYear(), hoy.getMonth() - k, 1);
        const mes = d.toISOString().slice(0, 7);
        filas.push({
          mes: `${mes}-01`,
          solicitados: db.materials.filter((m) => (m.fecha_solicitud ?? "").startsWith(mes)).length + (k > 1 ? 3 + k : 0),
          aprobados: db.materials.filter((m) => (m.aprobado_at ?? "").startsWith(mes)).length + (k > 1 ? 2 + k : 0),
        });
      }
      return filas;
    }

    case "v_workload":
      return db.profiles
        .filter((p) => p.rol !== "cliente")
        .map((p) => {
          const suyos = db.materials.filter((m) => m.responsable_principal_id === p.id && IDX[m.status] <= ACTIVOS_HASTA);
          return { responsible_id: p.id, responsible_name: p.nombre, activos: suyos.length, en_desarrollo: suyos.filter((m) => m.status.startsWith("desarrollo")).length };
        })
        .filter((w) => w.activos > 0);

    case "materiales_en_riesgo":
      return db.materials.flatMap((m) => {
        const out: Fila[] = [];
        const i = IDX[m.status];
        if (i < IDX["aprobado"] && m.fecha_comprometida < fecha(hoy)) {
          out.push({ material_id: m.id, titulo: m.titulo, cliente_id: m.cliente_id, status: m.status, responsable_principal_id: m.responsable_principal_id, responsable: depende(m.status) === "spark225" ? "Spark225" : "Cliente", riesgo: "fecha_vencida", dias: diasEntre(m.fecha_comprometida, iso(hoy)) });
        }
        if (m.codigos_registrados_at && !m.paquete_final_entregado_at && (diasEntre(m.codigos_registrados_at, iso(hoy)) ?? 0) >= 1) {
          out.push({ material_id: m.id, titulo: m.titulo, cliente_id: m.cliente_id, status: m.status, responsable_principal_id: m.responsable_principal_id, responsable: "Spark225", riesgo: "paquete_atrasado", dias: diasEntre(m.codigos_registrados_at, iso(hoy)) });
        }
        return out;
      });

    case "v_material_forecast":
      return db.materials
        .filter((m) => IDX[m.status] < IDX["aprobado"])
        .map((m) => {
          const faltan = IDX["aprobado"] - IDX[m.status];
          const est = masDias(hoy, faltan * 3);
          const max = masDias(hoy, faltan * 4 + 2);
          const margen = diasEntre(fecha(est), m.fecha_comprometida);
          const margenReal = new Date(m.fecha_comprometida).getTime() >= est.getTime() ? margen : -(diasEntre(m.fecha_comprometida, fecha(est)) ?? 0);
          const h = hist(m.id);
          const ult = h[h.length - 1];
          return {
            material_id: m.id, titulo: m.titulo, client_id: m.cliente_id, status: m.status, depende_de: depende(m.status),
            dias_en_etapa: ult ? diasEntre(ult.inicio, iso(hoy)) : 0,
            entrega_estimada: fecha(est), entrega_estimada_max: fecha(max),
            fecha_comprometida: m.fecha_comprometida, fecha_requerida_cliente: m.fecha_requerida_cliente,
            margen_dias: margenReal,
            estado_pronostico: margenReal == null ? "sin_fecha" : margenReal < 0 ? "tarde" : margenReal <= 3 ? "justo" : "a_tiempo",
          };
        });

    case "client_materials":
      return db.materials.map((m) => {
        const n = nombreDe(m);
        const c = cli.get(m.cliente_id);
        return {
          id: m.id, titulo: m.titulo, name: m.titulo, cliente_id: m.cliente_id, cliente: n.cliente,
          producto_id: m.producto_id, producto: n.producto, product_name: n.producto,
          indicacion_id: m.indicacion_id, indicacion: n.indicacion, formato_material: m.formato_material,
          prioridad: m.prioridad, etapa: etapaCliente(m.status), status: m.status, depende_de: depende(m.status),
          fecha_solicitud: m.fecha_solicitud, fecha_comprometida: m.fecha_comprometida,
          fecha_entrega_final: m.paquete_final_entregado_at?.slice(0, 10) ?? null,
          etiqueta_codigo_interno: c?.etiqueta_codigo_interno ?? null, codigo_aprobacion_interna: m.codigo_aprobacion_interna,
          etiqueta_codigo_regulatorio: c?.etiqueta_codigo_regulatorio ?? null, codigo_regulatorio: m.codigo_regulatorio,
          etiqueta_sistema_aprobacion: c?.etiqueta_sistema_aprobacion ?? null, id_sistema_aprobacion: m.id_sistema_aprobacion,
          paquete_final_entregado_at: m.paquete_final_entregado_at, updated_at: m.updated_at,
          visible_para_cliente: m.visible_para_cliente,
        };
      });

    case "paquetes_pendientes":
      return db.materials
        .filter((m) => m.codigos_registrados_at && !m.paquete_final_entregado_at)
        .map((m) => ({ id: m.id, name: m.titulo, titulo: m.titulo, cliente_id: m.cliente_id, client_name: cli.get(m.cliente_id)?.nombre ?? null, codigos_registrados_at: m.codigos_registrados_at }));

    case "v_client_kpis": {
      const ms = db.materials;
      const aprob = ms.filter((m) => IDX[m.status] >= IDX["aprobado"]);
      const aTiempo = aprob.filter((m) => (m.aprobado_at ?? "").slice(0, 10) <= m.fecha_comprometida);
      const ciclos = aprob.map((m) => diasEntre(m.fecha_solicitud, m.aprobado_at) ?? 0).sort((a, b) => a - b);
      const conPaquete = ms.filter((m) => m.paquete_final_entregado_at && m.codigos_registrados_at);
      const en24 = conPaquete.filter((m) => new Date(m.paquete_final_entregado_at).getTime() - new Date(m.codigos_registrados_at).getTime() <= 24 * 3600000);
      return [{
        total: ms.length,
        en_curso: ms.filter((m) => IDX[m.status] <= ACTIVOS_HASTA).length,
        aprobados: aprob.length,
        a_tiempo: aTiempo.length,
        a_tiempo_pct: aprob.length ? Math.round((aTiempo.length / aprob.length) * 100) : null,
        ciclo_dias_mediana: ciclos.length ? ciclos[Math.floor(ciclos.length / 2)] : null,
        paquete_24h_pct: conPaquete.length ? Math.round((en24.length / conPaquete.length) * 100) : null,
        en_cancha_cliente: ms.filter((m) => depende(m.status) !== "spark225" && IDX[m.status] <= ACTIVOS_HASTA).length,
      }];
    }

    case "v_client_timeline":
      return db.status_history.map((h) => {
        const m = db.materials.find((x) => x.id === h.material_id);
        return {
          material_id: h.material_id, cliente_id: m?.cliente_id, name: m?.titulo ?? "", product_name: m ? prod.get(m.producto_id)?.nombre ?? null : null,
          etapa: etapaCliente(h.status), fecha_inicio: h.inicio?.slice(0, 10) ?? null, fecha_fin: h.fin?.slice(0, 10) ?? null,
          dias: diasEntre(h.inicio, h.fin ?? iso(hoy)), fecha_comprometida: m?.fecha_comprometida ?? null,
        };
      });
  }
  return null;
}
