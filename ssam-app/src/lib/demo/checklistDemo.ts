// Checklist de envío de ejemplo, con textos genéricos (tabla
// checklist_templates de la base real). Solo se usa en el modo demo.
export const CHECKLIST_DEMO = [
  {"tipo": "paquete_final", "orden": 10, "item": "Códigos del cliente insertados en el arte", "detalle": "Código de aprobación interna y aviso regulatorio colocados en el material.", "formatos": "todos"},
  {"tipo": "paquete_final", "orden": 20, "item": "PDF final", "detalle": "Versión final en PDF con códigos.", "formatos": "todos"},
  {"tipo": "paquete_final", "orden": 30, "item": "JPG", "detalle": "Versión en imagen JPG de cada pieza/cara.", "formatos": "todos"},
  {"tipo": "paquete_final", "orden": 40, "item": "Archivo editable", "detalle": "Editable fuente (AI, PPT o DOCX) con códigos.", "formatos": "todos"},
  {"tipo": "paquete_final", "orden": 50, "item": "Archivo en alta para impresión", "detalle": "Alta resolución lista para imprenta, con barniz UV a registro marcado en capa separada.", "formatos": "tarjet, folder, díptico, diptico, tríptico, triptico, infograf, banner, stand, roll, brochure, impreso"},
  {"tipo": "paquete_final", "orden": 60, "item": "Especificaciones de impresión para proveedor", "detalle": "Sustrato, gramaje, tamaño final, acabados, suaje y barniz UV a registro (por defecto).", "formatos": "tarjet, folder, díptico, diptico, tríptico, triptico, infograf, banner, stand, roll, brochure, impreso"},
  {"tipo": "paquete_final", "orden": 70, "item": "HTML listo para el sistema de aprobación", "detalle": "HTML del mailing según especificaciones del sistema del cliente (ej. Veeva).", "formatos": "mailing"},
  {"tipo": "paquete_final", "orden": 80, "item": "Paquete digital según especificaciones del sistema", "detalle": "Ayuda visual/CLM programada con las medidas y requisitos del sistema del cliente (ej. Veeva CLM).", "formatos": "ayuda vi, ayuda vu, clm"},
  {"tipo": "paquete_final", "orden": 90, "item": "Archivos cargados en la carpeta del cliente", "detalle": "Todo lo anterior subido a la carpeta compartida del cliente, con liga registrada.", "formatos": "todos"},
  {"tipo": "entrega_diseno", "orden": 10, "item": "Referencias correctas", "detalle": "Cada referencia del arte coincide con el contenido médico aprobado: número, cita y formato del laboratorio.", "formatos": "todos"},
  {"tipo": "entrega_diseno", "orden": 20, "item": "Colores correctos", "detalle": "Colores de marca y de la indicación según la guía del cliente; perfil de color correcto (CMYK o Pantone para impresión, RGB para digital).", "formatos": "todos"},
  {"tipo": "entrega_diseno", "orden": 30, "item": "Pautas para el impresor", "detalle": "Rebases, marcas de corte, zona segura, resolución de 300 dpi, tintas especiales y barniz indicados. Si el material es solo digital, marcar «No aplica».", "formatos": "todos"},
  {"tipo": "pre_envio_grafico", "orden": 10, "item": "Validación médica final del arte", "detalle": "El médico revisó el arte final contra el contenido aprobado.", "formatos": "todos"},
  {"tipo": "pre_envio_grafico", "orden": 20, "item": "Marca con ® en cada mención", "detalle": "El símbolo ® aparece en cada mención de la marca, no solo en la primera.", "formatos": "todos"},
  {"tipo": "pre_envio_grafico", "orden": 30, "item": "Logo y nombre comercial vigentes del país", "detalle": "Logo y nombre comercial locales correctos (el nombre del país, no el internacional); aplica también a materiales reg", "formatos": "todos"},
  {"tipo": "pre_envio_grafico", "orden": 40, "item": "Registro sanitario completo en una sola línea", "detalle": "Número de registro sanitario completo, sin cortes de línea.", "formatos": "todos"},
  {"tipo": "pre_envio_grafico", "orden": 50, "item": "Leyendas regulatorias completas", "detalle": "Leyendas regulatorias obligatorias del país y espacio reservado para código interno y aviso.", "formatos": "todos"},
  {"tipo": "pre_envio_grafico", "orden": 60, "item": "Identidad visual de la indicación", "detalle": "El material respeta la identidad visual de su indicación y se distingue de las otras indicaciones del mismo pr", "formatos": "todos"},
  {"tipo": "pre_envio_grafico", "orden": 70, "item": "Elementos en zona segura", "detalle": "Ningún texto queda tapado por pantallas, dobleces, suajes o zonas de corte.", "formatos": "todos"},
  {"tipo": "pre_envio_medico", "orden": 10, "item": "Validación médica interna completa", "detalle": "Todo material, incluidos stands, banners y promocionales, pasa por el área médica antes de ir al cliente.", "formatos": "todos"},
  {"tipo": "pre_envio_medico", "orden": 20, "item": "Referencias en el formato del laboratorio", "detalle": "Cuando la IPP se usa como referencia, citarla exactamente en el formato que pide el cliente (ej. «IPP-…»", "formatos": "todos"},
  {"tipo": "pre_envio_medico", "orden": 30, "item": "Indicación textual conforme a la IPP", "detalle": "La indicación va tal cual aparece en la IPP vigente, sin parafrasear.", "formatos": "todos"},
  {"tipo": "pre_envio_medico", "orden": 40, "item": "Terminología, siglas y escalas oficiales", "detalle": "Términos clínicos, siglas y nombres de escalas validados (ej. infusión vs perfusión, MAFLD vs MASLD, nombre of", "formatos": "todos"},
  {"tipo": "pre_envio_medico", "orden": 50, "item": "Datos y fuentes vigentes", "detalle": "Cifras epidemiológicas y de eficacia con la fuente más reciente aceptada por el cliente (ej. Globocan 2022), c", "formatos": "todos"},
  // Pases del SQL 23 (borrador a validar con Medical).
  {"tipo": "pre_envio_medico", "orden": 25, "item": "Cifras, dosis y signos iguales a la fuente", "detalle": "Cada cifra, dosis, signo, unidad, población y comparador coincide con la fuente y con el Word validado.", "formatos": "todos", "pase": "medico"},
  {"tipo": "entrega_diseno", "orden": 5, "item": "PDF exportado contra el Word validado", "detalle": "Se revisó el PDF exportado, no el archivo de trabajo: cifras, signos, flechas, ejes y orden.", "formatos": "todos", "pase": "produccion"},
  {"tipo": "entrega_diseno", "orden": 6, "item": "Correcciones también en imágenes y gráficas", "detalle": "Lo que se corrigió en el texto también se corrigió en imágenes, tablas y gráficas.", "formatos": "todos", "pase": "produccion"},
  {"tipo": "entrega_diseno", "orden": 70, "item": "Frente, vuelta y archivos separados", "detalle": "Frente y vuelta revisados; PDF de vista y archivo de imprenta separados; UV a registro en capa aparte.", "formatos": "tarjet, folder, díptico, diptico, tríptico, triptico, stand, banner, roll, impreso, brochure", "pase": "produccion"},
  {"tipo": "entrega_diseno", "orden": 70, "item": "Prueba en el destino del mailing", "detalle": "Prueba de lectura en el correo o Veeva; rutas Sí/No en orden; HTML según el sistema del cliente.", "formatos": "mailing", "pase": "produccion"},
  {"tipo": "pre_envio_grafico", "orden": 5, "item": "Segunda mirada al PDF exportado", "detalle": "Otra persona comparó el PDF exportado contra el Word validado.", "formatos": "todos", "pase": "produccion"},
  {"tipo": "paquete_final", "orden": 95, "item": "Cada archivo con su pieza y versión", "detalle": "Nombrado con su pieza y versión y cotejado contra la lista: sin duplicados ni cruzados.", "formatos": "todos", "pase": "paquete"},
];

/** Tipos de pieza de ejemplo (igual que el SQL 23). */
export const TIPOS_PIEZA_DEMO = [
  "Tarjetón", "Impreso (folder, díptico, stand, banner)", "Mailing", "Infografía / gráfico / algoritmo", "Ayuda visual / CLM",
  "Artículo / documento largo", "Adaptación / traducción", "Carga a plataforma", "Evento / invitación", "Logotipo / Branding", "Encuesta",
];
