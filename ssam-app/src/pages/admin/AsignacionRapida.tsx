// Asignación rápida (dic 2026): un cuestionario para que Dirección deje listo el SSAM.
//  1. Productos que faltan, por laboratorio y sector (uno por renglón).
//  2. Material por material: quién lo lleva, quién apoya y qué tipo de pieza es.
// Se puede asignar a personas con enlace de alta pendiente: queda en asignacion_previa
// y la base la aplica sola cuando la persona entra (SQL 23).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, Loader2, Package, UserRoundCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { invalidateOperacion } from "@/data/operacion";
import { cn } from "@/lib/utils";

type Persona = { clave: string; nombre: string; detalle: string; id?: string; email: string; pendiente: boolean };
type Mat = { id: string; folio: number | null; titulo: string; formato_material: string | null; status: string; cliente_id: string; producto_id: string | null; responsable_principal_id: string | null };
type Cliente = { id: string; nombre: string };
type Unidad = { id: string; nombre: string; cliente_id: string };

/** Catálogo de respaldo si la base aún no tiene tipos de pieza (mismo que el SQL 23). */
const TIPOS_RESPALDO = [
  "Tarjetón", "Impreso (folder, díptico, stand, banner)", "Mailing", "Infografía / gráfico / algoritmo", "Ayuda visual / CLM",
  "Artículo / documento largo", "Adaptación / traducción", "Carga a plataforma", "Evento / invitación", "Logotipo / Branding", "Encuesta",
];
const ETAPA: Record<string, string> = {
  ideacion: "Ideación", desarrollo_medico: "Desarrollo médico", revision_direccion: "Revisión de dirección", aprobacion_cliente_medico: "Con el cliente (médico)",
  desarrollo_grafico: "Desarrollo gráfico", revision_direccion_grafico: "Revisión de dirección gráfica", validacion_medica_final: "Validación médica final",
  aprobacion_cliente_grafico: "Con el cliente (gráfico)", sometimiento_final: "Sometimiento final", crc: "CRC", aprobado: "Aprobado", produccion: "Producción",
};
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Tipo del catálogo que corresponde al formato escrito a mano. */
const tipoDe = (formato: string | null, tipos: string[]) => {
  const f = norm(formato ?? "");
  if (!f) return "";
  return tipos.find((t) => norm(t) === f) ?? tipos.find((t) => norm(t).split(/[\s/(),]+/).some((w) => w.length > 3 && f.includes(w))) ?? "";
};

function Opcion({ activo, onClick, children, sub }: { activo: boolean; onClick: () => void; children: ReactNode; sub?: string }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick}
      className={cn("flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors active:scale-[0.98]",
        activo ? "border-[#E37439] bg-[#E37439]/[0.08]" : "border-border bg-background hover:border-foreground/30")}>
      <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", activo ? "border-[#E37439] bg-[#E37439] text-white" : "border-border")}>
        {activo && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{children}</span>
        {sub && <span className="block truncate text-[11px] text-muted-foreground">{sub}</span>}
      </span>
    </button>
  );
}

function Pregunta({ n, titulo, nota, children }: { n: number; titulo: string; nota?: string; children: ReactNode }) {
  return (
    <section>
      <p className="mb-2 text-sm font-semibold">
        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0E1E2A] text-[11px] font-bold text-white dark:bg-white dark:text-[#0E1E2A]">{n}</span>
        {titulo} {nota && <span className="font-normal text-muted-foreground">· {nota}</span>}
      </p>
      {children}
    </section>
  );
}

export default function AsignacionRapida() {
  const [cargando, setCargando] = useState(true);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [mats, setMats] = useState<Mat[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [unidades, setUnidades] = useState<Unidad[]>([]);
  const [conProductos, setConProductos] = useState<Set<string>>(new Set());
  const [productos, setProductos] = useState<Map<string, string>>(new Map());
  const [tipos, setTipos] = useState<string[]>(TIPOS_RESPALDO);
  const [previas, setPrevias] = useState<{ material_id: string; email: string; papel: string }[]>([]);
  const [apoyos, setApoyos] = useState<{ material_id: string; user_id: string }[]>([]);
  const [paso, setPaso] = useState<"productos" | number | "fin">("productos");
  const [n, setN] = useState(0);

  useEffect(() => {
    (async () => {
      const [p, inv, m, c, u, pr, t, ap, ma] = await Promise.all([
        supabase.from("profiles").select("*"),
        (supabase.from("invitaciones") as any).select("*"),
        (supabase.from("materials") as any).select("*"),
        supabase.from("clients").select("id, nombre"),
        supabase.from("business_units").select("id, nombre, cliente_id"),
        supabase.from("products").select("id, nombre, cliente_id"),
        (supabase.from("tipos_pieza") as any).select("*"),
        (supabase.from("asignacion_previa") as any).select("*"),
        (supabase.from("material_assignees") as any).select("*"),
      ]);
      const activos = ((p.data ?? []) as any[]).filter((x) => x.rol !== "cliente" && x.rol !== "client" && !x.cliente_id && !x.suspendido && (x.estado ?? "activo") === "activo");
      const yaTienen = new Set(activos.map((x) => String(x.email).toLowerCase()));
      const pendientes = ((inv.data ?? []) as any[]).filter(
        (i) => i.estado === "pendiente" && (i.tipo ?? "alta") === "alta" && !i.cliente_id && (!i.expira_at || new Date(i.expira_at) > new Date()) && !yaTienen.has(String(i.email).toLowerCase()),
      );
      setPersonas([
        ...activos.map((x) => ({ clave: x.id, id: x.id, email: x.email, nombre: x.nombre, detalle: x.area || x.rol, pendiente: false })),
        ...pendientes.map((i) => ({ clave: "e:" + i.email, email: i.email, nombre: i.nombre || i.email, detalle: `${i.rol ?? "equipo"} · enlace pendiente`, pendiente: true })),
      ].sort((a, b) => Number(a.pendiente) - Number(b.pendiente) || a.nombre.localeCompare(b.nombre, "es")));
      setMats(((m.data ?? []) as any[]).filter((x) => !x.eliminado_at && !["archivado", "implementado"].includes(x.status)).sort((a, b) => (a.folio ?? 0) - (b.folio ?? 0)));
      setClientes((c.data ?? []) as Cliente[]);
      setUnidades((u.data ?? []) as Unidad[]);
      setConProductos(new Set(((pr.data ?? []) as any[]).map((x) => x.cliente_id)));
      setProductos(new Map(((pr.data ?? []) as any[]).map((x) => [x.id, x.nombre])));
      const ts = ((t.error ? [] : t.data ?? []) as any[]).filter((x) => x.activo !== false).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)).map((x) => x.nombre);
      if (ts.length) setTipos(ts);
      setPrevias(ap.error ? [] : ap.data ?? []);
      setApoyos(ma.data ?? []);
      setCargando(false);
    })();
  }, [n]);

  const sinProductos = useMemo(() => clientes.filter((c) => !conProductos.has(c.id)), [clientes, conProductos]);
  const nombreCliente = useMemo(() => new Map(clientes.map((c) => [c.id, c.nombre])), [clientes]);

  if (cargando) return <div className="h-64 animate-pulse rounded-2xl bg-muted" />;

  const totalPasos = mats.length + 1;
  const actual = paso === "productos" ? 0 : paso === "fin" ? totalPasos : paso + 1;
  const pct = Math.round((actual / totalPasos) * 100);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Asignación rápida</h2>
        <p className="text-sm text-muted-foreground">Unas preguntas por material para dejar el SSAM listo. Se guarda en cada paso; puedes salir y seguir después.</p>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-[#E37439] transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs font-semibold tabular-nums text-muted-foreground">{actual} de {totalPasos}</span>
        </div>
      </div>

      {paso === "productos" && (
        <PasoProductos clientes={sinProductos} unidades={unidades} onListo={() => { setN((x) => x + 1); setPaso(mats.length ? 0 : "fin"); }} />
      )}
      {typeof paso === "number" && mats[paso] && (
        <PasoMaterial
          key={mats[paso].id}
          m={mats[paso]}
          cliente={nombreCliente.get(mats[paso].cliente_id) ?? ""}
          producto={mats[paso].producto_id ? productos.get(mats[paso].producto_id!) ?? "" : ""}
          personas={personas}
          tipos={tipos}
          previas={previas.filter((x) => x.material_id === mats[paso].id)}
          apoyos={apoyos.filter((x) => x.material_id === mats[paso].id).map((x) => x.user_id)}
          onAtras={() => setPaso(paso === 0 ? "productos" : paso - 1)}
          onSiguiente={(cambios) => {
            if (cambios) {
              setPrevias((xs) => [...xs.filter((x) => x.material_id !== mats[paso].id), ...cambios.previas]);
              setApoyos((xs) => [...xs.filter((x) => x.material_id !== mats[paso].id), ...cambios.apoyos.map((u) => ({ material_id: mats[paso].id, user_id: u }))]);
              setMats((xs) => xs.map((x) => (x.id === mats[paso].id ? { ...x, ...cambios.material } : x)));
            }
            setPaso(paso + 1 < mats.length ? paso + 1 : "fin");
          }}
        />
      )}
      {paso === "fin" && (
        <div className="rounded-2xl border border-[#2E9E5B]/30 bg-[#F2FBF6] p-6 text-center">
          <UserRoundCheck className="mx-auto h-8 w-8 text-[#2E9E5B]" />
          <p className="mt-2 text-lg font-bold">Listo</p>
          <p className="text-sm text-muted-foreground">
            {mats.length} materiales revisados.{previas.length ? ` ${previas.length} asignaciones esperan a que la persona entre con su enlace; se aplican solas.` : ""}
          </p>
          <button type="button" onClick={() => setPaso(0)} className="mt-4 rounded-lg px-3 py-1.5 text-sm font-semibold text-[#E37439] hover:bg-[#E37439]/10">Revisar de nuevo</button>
        </div>
      )}
    </div>
  );
}

function PasoProductos({ clientes, unidades, onListo }: { clientes: Cliente[]; unidades: Unidad[]; onListo: () => void }) {
  const [texto, setTexto] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const bloques = clientes.flatMap((c) => {
    const us = unidades.filter((u) => u.cliente_id === c.id);
    return us.length ? us.map((u) => ({ clave: u.id, cliente: c, unidad: u as Unidad | null })) : [{ clave: c.id, cliente: c, unidad: null as Unidad | null }];
  });
  const filas = bloques.flatMap((b) =>
    (texto[b.clave] ?? "").split("\n").map((x) => x.trim()).filter(Boolean).map((nombre) => ({ cliente_id: b.cliente.id, unidad_id: b.unidad?.id ?? null, nombre })),
  );
  const guardar = async () => {
    if (!filas.length) return onListo();
    setGuardando(true);
    const { error } = await (supabase.from("products") as any).insert(filas);
    setGuardando(false);
    if (error) return toast.error("No se guardaron los productos: " + error.message);
    toast.success(`${filas.length} producto${filas.length === 1 ? "" : "s"} dados de alta.`);
    await invalidateOperacion();
    onListo();
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="flex items-center gap-2 text-base font-bold"><Package className="h-4 w-4 text-[#E37439]" /> Productos que faltan</p>
      <p className="mb-4 text-sm text-muted-foreground">
        {bloques.length ? "Escribe los productos de cada laboratorio, uno por renglón. Lo que no sepas, déjalo vacío." : "Todos los laboratorios ya tienen productos."}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {bloques.map((b) => (
          <label key={b.clave} className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">{b.cliente.nombre}{b.unidad ? ` · ${b.unidad.nombre}` : ""}</span>
            <textarea rows={3} value={texto[b.clave] ?? ""} onChange={(e) => setTexto({ ...texto, [b.clave]: e.target.value })} placeholder="Un producto por renglón"
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
          </label>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onListo} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted">Saltar</button>
        <button type="button" onClick={guardar} disabled={guardando} className="inline-flex items-center gap-1.5 rounded-xl bg-[#E37439] px-4 py-2 text-sm font-semibold text-white hover:bg-[#C45B24] disabled:opacity-50">
          {guardando && <Loader2 className="h-4 w-4 animate-spin" />} {filas.length ? `Guardar ${filas.length} y seguir` : "Seguir"} <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

type Cambios = { material: Partial<Mat>; previas: { material_id: string; email: string; papel: string }[]; apoyos: string[] };

function PasoMaterial({ m, cliente, producto, personas, tipos, previas, apoyos, onAtras, onSiguiente }: {
  m: Mat; cliente: string; producto: string; personas: Persona[]; tipos: string[];
  previas: { email: string; papel: string }[]; apoyos: string[];
  onAtras: () => void; onSiguiente: (c: Cambios | null) => void;
}) {
  const claveEmail = (e: string) => personas.find((p) => p.email.toLowerCase() === e.toLowerCase())?.clave ?? "e:" + e;
  const principalPrevio = previas.find((x) => x.papel === "principal");
  const [lleva, setLleva] = useState<string>(principalPrevio ? claveEmail(principalPrevio.email) : m.responsable_principal_id ?? "");
  const [apoyan, setApoyan] = useState<string[]>([...apoyos, ...previas.filter((x) => x.papel === "apoyo").map((x) => claveEmail(x.email))]);
  const [tipo, setTipo] = useState<string>(tipoDe(m.formato_material, tipos));
  const [guardando, setGuardando] = useState(false);
  const p = (clave: string) => personas.find((x) => x.clave === clave);

  const guardar = async () => {
    setGuardando(true);
    const errores: string[] = [];
    const material: Partial<Mat> = {};
    const persona = p(lleva);
    if (persona && !persona.pendiente && persona.id !== m.responsable_principal_id) material.responsable_principal_id = persona.id!;
    if (tipo && tipo !== m.formato_material) material.formato_material = tipo;
    if (Object.keys(material).length) {
      const { error } = await (supabase.from("materials") as any).update(material).eq("id", m.id);
      if (error) errores.push(error.message);
    }
    // Personas con enlace pendiente: quedan en espera y la base las aplica al entrar.
    const nuevasPrevias = [
      ...(persona?.pendiente ? [{ material_id: m.id, email: persona.email, papel: "principal" }] : []),
      ...apoyan.map(p).filter((x): x is Persona => !!x && x.pendiente && x.clave !== lleva).map((x) => ({ material_id: m.id, email: x.email, papel: "apoyo" })),
    ];
    const del = await (supabase.from("asignacion_previa") as any).delete().eq("material_id", m.id);
    if (nuevasPrevias.length) {
      const { error } = await (supabase.from("asignacion_previa") as any).insert(nuevasPrevias);
      if (error) errores.push(/asignacion_previa/.test(error.message) || del.error ? "Falta activar la asignación a personas con enlace pendiente (SQL 23)." : error.message);
    }
    // Apoyos con cuenta: material_assignees.
    const apoyosConCuenta = apoyan.map(p).filter((x): x is Persona => !!x && !x.pendiente && x.id !== material.responsable_principal_id).map((x) => x.id!);
    const quitar = apoyos.filter((u) => !apoyosConCuenta.includes(u));
    const poner = apoyosConCuenta.filter((u) => !apoyos.includes(u));
    for (const u of quitar) await (supabase.from("material_assignees") as any).delete().eq("material_id", m.id).eq("user_id", u);
    if (poner.length) {
      const { error } = await (supabase.from("material_assignees") as any).insert(poner.map((u) => ({ material_id: m.id, user_id: u })));
      if (error) errores.push(error.message);
    }
    setGuardando(false);
    if (errores.length) return toast.error(errores[0]);
    if (Object.keys(material).length) await invalidateOperacion();
    onSiguiente({ material, previas: nuevasPrevias, apoyos: apoyosConCuenta });
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="text-xs font-semibold text-muted-foreground">{[cliente, producto, ETAPA[m.status] ?? m.status].filter(Boolean).join(" · ")}</p>
      <p className="mt-0.5 text-lg font-bold leading-tight">{m.folio ? <span className="mr-1.5 font-mono text-sm text-muted-foreground">#{m.folio}</span> : null}{m.titulo}</p>

      <div className="mt-5 space-y-5">
        <Pregunta n={1} titulo="¿Quién lo lleva?">
          <div className="grid gap-1.5 sm:grid-cols-2">
            {personas.map((x) => (
              <Opcion key={x.clave} activo={lleva === x.clave} onClick={() => { setLleva(x.clave); setApoyan((a) => a.filter((y) => y !== x.clave)); }} sub={x.detalle}>{x.nombre}</Opcion>
            ))}
          </div>
        </Pregunta>
        <Pregunta n={2} titulo="¿Quién apoya?" nota="opcional, uno o varios">
          <div className="flex flex-wrap gap-1.5">
            {personas.filter((x) => x.clave !== lleva).map((x) => {
              const on = apoyan.includes(x.clave);
              return (
                <button key={x.clave} type="button" aria-pressed={on} onClick={() => setApoyan(on ? apoyan.filter((y) => y !== x.clave) : [...apoyan, x.clave])}
                  className={cn("h-8 rounded-full border px-3 text-xs font-semibold transition-colors", on ? "border-[#E37439] bg-[#E37439] text-white" : "border-border hover:border-foreground/30")}>
                  {x.nombre}{x.pendiente ? " · pendiente" : ""}
                </button>
              );
            })}
          </div>
        </Pregunta>
        <Pregunta n={3} titulo="¿Qué tipo de pieza es?" nota={m.formato_material && !tipo ? `hoy dice «${m.formato_material}»` : "define su checklist"}>
          <div className="flex flex-wrap gap-1.5">
            {tipos.map((t) => (
              <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)}
                className={cn("h-8 rounded-full border px-3 text-xs font-semibold transition-colors", tipo === t ? "border-[#E37439] bg-[#E37439] text-white" : "border-border hover:border-foreground/30")}>
                {t}
              </button>
            ))}
          </div>
        </Pregunta>
      </div>

      <div className="mt-6 flex items-center justify-between gap-2 border-t border-border pt-4">
        <button type="button" onClick={onAtras} className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"><ArrowLeft className="h-4 w-4" /> Atrás</button>
        <div className="flex gap-2">
          <button type="button" onClick={() => onSiguiente(null)} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted">Saltar</button>
          <button type="button" onClick={guardar} disabled={guardando || !lleva} className="inline-flex items-center gap-1.5 rounded-xl bg-[#E37439] px-4 py-2 text-sm font-semibold text-white hover:bg-[#C45B24] disabled:opacity-50">
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />} Guardar y seguir <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
