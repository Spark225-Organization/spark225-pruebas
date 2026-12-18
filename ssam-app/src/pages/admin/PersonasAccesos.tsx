// Panel de administrador › Personas y accesos (Bloque 2).
// Directorio de internos y contactos por laboratorio, pendientes y suspendidos.
// La ficha de cada persona concentra sus llaves: rol, poderes, trabajo, «ver como»
// y suspender. Toda acción pide motivo y queda en la bitácora; la base la hace cumplir.
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Search, UserPlus, ShieldCheck, Wand2, X, Eye, Ban, RotateCcw, ArrowRightLeft, Check, Clock, Mail, KeyRound, Copy, Link2 } from "lucide-react";
import { useAuth, ROLE_LABELS, type Role } from "@/lib/auth";
import { usePoderes } from "@/lib/poderes";
import { usePulso } from "@/lib/pulso";
import {
  cargarPersonas, cambiarPerfil, reasignar, crearEnlace, cancelarInvitacion, grupoDe, rolDe, esContacto, valorRol, activo,
  ROLES_INTERNOS, type Perfil, type Invitacion, type MaterialMin, type Grupo,
} from "@/lib/personas";
import { DialogoMotivo, Campo, campoClase } from "@/components/poderes/Dialogo";
import { AlcanceCliente } from "@/components/poderes/AlcanceCliente";
import { ALCANCE_TOTAL, alcanceDe, columnasAlcance, nivelDe, nombreNivel, resumenAlcance, tipoContactoDe, esAprobador, type Alcance } from "@/lib/alcanceCliente";
import { iniciarVerComo, verComoDisponible } from "@/components/poderes/VerComo";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Datos = Awaited<ReturnType<typeof cargarPersonas>>;
type Accion =
  | { tipo: "rol"; p: Perfil }
  | { tipo: "poderes"; p: Perfil }
  | { tipo: "reasignar"; p: Perfil }
  | { tipo: "ver"; p: Perfil }
  | { tipo: "suspender"; p: Perfil }
  | { tipo: "aprobar"; p: Perfil }
  | { tipo: "rechazar"; p: Perfil }
  | { tipo: "invitar" }
  | { tipo: "contrasena"; p: Perfil }
  | { tipo: "cancelar"; inv: Invitacion }
  | { tipo: "aplicarInv"; p: Perfil; inv: Invitacion };

const GRUPOS: { id: Grupo; nombre: string }[] = [
  { id: "internos", nombre: "Equipo" },
  { id: "clientes", nombre: "Clientes" },
  { id: "pendientes", nombre: "Pendientes" },
  { id: "suspendidos", nombre: "Suspendidos" },
];

const iniciales = (p: { nombre?: string | null; email?: string | null }) =>
  (p.nombre || p.email || "?").replace(/\(.*\)/, "").split(/[\s@]+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
const nombreSinLab = (n: string | null) => (n ?? "").replace(/\s*\(.*\)\s*$/, "");

export default function PersonasAccesos() {
  const { user } = useAuth();
  const { registrar } = usePoderes();
  const pulso = usePulso();
  const [d, setD] = useState<Datos | null>(null);
  const [grupo, setGrupo] = useState<Grupo>("internos");
  const [q, setQ] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
  const [accion, setAccion] = useState<Accion | null>(null);
  // Enlace recién creado: se muestra una sola vez para copiarlo.
  const [enlace, setEnlace] = useState<{ url: string; para: string; tipo: "alta" | "nueva_contrasena" } | null>(null);
  // Llegó desde «Registrar cliente» (?alta=1): abre el diálogo y limpia la dirección.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get("alta")) {
      setAccion({ tipo: "invitar" });
      params.delete("alta");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  useEffect(() => {
    let vivo = true;
    cargarPersonas().then((x) => vivo && setD(x));
    return () => { vivo = false; };
  }, [pulso]);

  const lab = useMemo(() => new Map((d?.clientes ?? []).map((c) => [c.id, c.nombre])), [d]);
  const cuenta = useMemo(() => {
    const c: Record<Grupo, number> = { internos: 0, clientes: 0, pendientes: 0, suspendidos: 0 };
    (d?.perfiles ?? []).forEach((p) => { const g = grupoDe(p); if (g) c[g]++; });
    c.pendientes += d?.invitaciones.length ?? 0;
    return c;
  }, [d]);
  const trabajo = useMemo(() => {
    const m = new Map<string, MaterialMin[]>();
    (d?.materiales ?? []).filter(activo).forEach((x) => x.responsable_principal_id && m.set(x.responsable_principal_id, [...(m.get(x.responsable_principal_id) ?? []), x]));
    return m;
  }, [d]);

  const filtro = (p: Perfil) => !q || `${p.nombre} ${p.email} ${lab.get(p.cliente_id ?? "") ?? ""}`.toLowerCase().includes(q.toLowerCase());
  const lista = (d?.perfiles ?? []).filter((p) => grupoDe(p) === grupo && filtro(p));
  const sel = d?.perfiles.find((p) => p.id === selId) ?? null;
  const reg = registrar;
  const hecho = (msg: string) => (e: string | null) => { if (!e) toast.success(msg); return e; };

  if (!d) return <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />)}</div>;

  return (
    <section aria-label="Personas y accesos">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Grupo" className="flex max-w-full overflow-x-auto rounded-xl bg-muted p-1">
          {GRUPOS.map((g) => (
            <button
              key={g.id}
              role="tab"
              aria-selected={grupo === g.id}
              onClick={() => setGrupo(g.id)}
              className={cn("flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors", grupo === g.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {g.nombre}
              <span className={cn("tabular-nums text-xs", g.id === "pendientes" && cuenta.pendientes ? "rounded-full bg-[#E37439] px-1.5 text-white" : "font-normal")}>{cuenta[g.id]}</span>
            </button>
          ))}
        </div>
        <label className="relative ml-auto">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar persona" className="h-9 w-44 rounded-lg border border-border bg-background pl-8 pr-2 text-sm outline-none focus:border-[#E37439] focus:ring-2 focus:ring-[#E37439]/20" />
        </label>
        <button type="button" onClick={() => setAccion({ tipo: "invitar" })} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#E37439] px-3 text-sm font-semibold text-white hover:bg-[#C45B24]">
          <UserPlus className="h-4 w-4" /> Crear enlace de alta
        </button>
      </div>

      {d.error && <p className="mb-3 rounded-xl bg-[#D64545]/10 px-4 py-3 text-sm text-[#B23A3A]">{d.error}</p>}

      {grupo === "clientes" ? (
        <div className="space-y-5">
          {d.clientes.map((c) => {
            const gente = lista.filter((p) => p.cliente_id === c.id);
            if (!gente.length) return null;
            return (
              <div key={c.id}>
                <h3 className="mb-1.5 flex items-baseline gap-2 px-1 text-xs font-bold uppercase tracking-wider text-[#4E5964] dark:text-white/60">
                  {c.nombre} <span className="font-normal normal-case tracking-normal text-muted-foreground">{gente.filter((p) => esAprobador(nivelDe(p))).length} aprueban · {gente.filter((p) => !esAprobador(nivelDe(p))).length} ven o comentan</span>
                </h3>
                <Filas personas={gente} sel={selId} onSel={setSelId} trabajo={trabajo} lab={lab} alcance={(p) => resumenAlcance(alcanceDe(p), d.unidades, d.productos)} />
              </div>
            );
          })}
          {!lista.length && <Vacio />}
        </div>
      ) : grupo === "pendientes" ? (
        <div className="space-y-5">
          {lista.length > 0 && (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {lista.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Avatar p={p} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{p.nombre ?? p.email}</p>
                    <p className="truncate text-xs text-muted-foreground">{p.email} · se registró y espera acceso</p>
                  </div>
                  {(() => {
                    // Si se registró con un correo invitado, su acceso ya está definido: un clic lo aplica.
                    const inv = d.invitaciones.find((x) => x.email.toLowerCase() === (p.email ?? "").toLowerCase());
                    return inv ? (
                      <button type="button" onClick={() => setAccion({ tipo: "aplicarInv", p, inv })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#E37439] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#C45B24]"><Mail className="h-4 w-4" /> Aplicar invitación</button>
                    ) : null;
                  })()}
                  <button type="button" onClick={() => setAccion({ tipo: "rechazar", p })} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted">Rechazar</button>
                  <button type="button" onClick={() => setAccion({ tipo: "aprobar", p })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E1E2A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#1B2D3C] dark:bg-white dark:text-[#0E1E2A]"><Check className="h-4 w-4" /> Dar acceso</button>
                </li>
              ))}
            </ul>
          )}
          {d.invitaciones.length > 0 && (
            <div>
              <h3 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wider text-[#4E5964] dark:text-white/60">Enlaces sin usar</h3>
              <ul className="divide-y divide-border rounded-xl border border-dashed border-border">
                {d.invitaciones.map((inv) => (
                  <li key={inv.id} className="flex items-center gap-3 px-4 py-2.5">
                    {inv.tipo === "nueva_contrasena" ? <KeyRound className="h-4 w-4 shrink-0 text-muted-foreground" /> : <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{inv.nombre || inv.email}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {inv.email} ·{" "}
                        {inv.tipo === "nueva_contrasena"
                          ? "Nueva contraseña"
                          : inv.cliente_id
                            ? `${lab.get(inv.cliente_id) ?? "Cliente"} · ${resumenAlcance(alcanceDe(inv), d.unidades, d.productos)} · ${nombreNivel(nivelDe(inv))}`
                            : ROLE_LABELS[(rolDe({ rol: inv.rol } as Perfil) ?? "veeva") as Role]}
                        {inv.expira_at && ` · caduca el ${new Date(inv.expira_at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}`}
                      </p>
                    </div>
                    <button type="button" onClick={() => setAccion({ tipo: "cancelar", inv })} className="rounded-lg px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted">Cancelar</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!lista.length && !d.invitaciones.length && <Vacio texto="Nadie espera acceso." />}
        </div>
      ) : (
        <>{lista.length ? <Filas personas={lista} sel={selId} onSel={setSelId} trabajo={trabajo} lab={lab} /> : <Vacio />}</>
      )}

      {sel && <Ficha p={sel} yo={user?.id ?? ""} lab={lab} alcance={resumenAlcance(alcanceDe(sel), d.unidades, d.productos)} trabajo={trabajo.get(sel.id) ?? []} onCerrar={() => setSelId(null)} onAccion={setAccion} />}

      {/* ── Diálogos ── */}
      {accion?.tipo === "rol" && (
        <DialogoRol p={accion.p} perfiles={d.perfiles} onCerrar={() => setAccion(null)} onGuardar={(c, motivo, nombre) => cambiarPerfil(accion.p, c, nombre, motivo, reg).then(hecho("Acceso actualizado"))} />
      )}
      {accion?.tipo === "poderes" && (
        <DialogoPoderes p={accion.p} yo={user?.id ?? ""} onCerrar={() => setAccion(null)} onGuardar={(poderes, motivo) => cambiarPerfil(accion.p, { poderes }, "cambiar_poderes", motivo, reg).then(hecho("Poderes actualizados"))} />
      )}
      {accion?.tipo === "reasignar" && (
        <DialogoReasignar p={accion.p} materiales={trabajo.get(accion.p.id) ?? []} perfiles={d.perfiles} onCerrar={() => setAccion(null)} onGuardar={(a, mats, motivo) => reasignar(accion.p, a, mats, motivo, reg).then(hecho("Trabajo reasignado"))} />
      )}
      {accion?.tipo === "ver" && (
        <DialogoMotivo
          titulo={`Ver como ${nombreSinLab(accion.p.nombre)}`}
          detalle="Solo lectura: verás lo que ve esa persona y nada se puede guardar. Sales con «Salir» en la franja."
          boton="Ver como"
          onCerrar={() => setAccion(null)}
          onConfirmar={(motivo) => iniciarVerComo(user!, accion.p, esContacto(accion.p), motivo)}
        />
      )}
      {accion?.tipo === "suspender" && (
        <DialogoMotivo
          titulo={accion.p.suspendido ? `Reactivar a ${nombreSinLab(accion.p.nombre)}` : `Suspender a ${nombreSinLab(accion.p.nombre)}`}
          detalle={
            accion.p.suspendido
              ? "Vuelve a entrar con el mismo rol y acceso que tenía."
              : (trabajo.get(accion.p.id)?.length ?? 0) > 0
                ? `Deja de ver y hacer todo en el SSAM. Tiene ${trabajo.get(accion.p.id)!.length} materiales activos: reasígnalos antes o después.`
                : "Deja de ver y hacer todo en el SSAM. No se borra nada; se puede reactivar."
          }
          boton={accion.p.suspendido ? "Reactivar" : "Suspender"}
          peligro={!accion.p.suspendido}
          onCerrar={() => setAccion(null)}
          onConfirmar={(motivo) =>
            cambiarPerfil(accion.p, { suspendido: !accion.p.suspendido }, accion.p.suspendido ? "reactivar" : "suspender", motivo, reg).then(hecho(accion.p.suspendido ? "Reactivado" : "Suspendido"))
          }
        />
      )}
      {accion?.tipo === "aprobar" && (
        <DialogoAcceso
          titulo={`Dar acceso a ${accion.p.nombre ?? accion.p.email}`}
          clientes={d.clientes}
          conCorreo={false}
          onCerrar={() => setAccion(null)}
          onGuardar={(x, motivo) =>
            cambiarPerfil(
              accion.p,
              x.cliente_id ? { rol: valorRol("client", d.perfiles), cliente_id: x.cliente_id, ...columnasAlcance(x.alcance ?? ALCANCE_TOTAL) } : { rol: valorRol(x.rol!, d.perfiles) },
              "aprobar_alta",
              motivo,
              reg,
            ).then(hecho("Acceso dado"))
          }
        />
      )}
      {accion?.tipo === "rechazar" && (
        <DialogoMotivo
          titulo={`Rechazar a ${accion.p.nombre ?? accion.p.email}`}
          detalle="No tendrá acceso. Su registro queda inactivo (no se borra)."
          boton="Rechazar"
          peligro
          onCerrar={() => setAccion(null)}
          onConfirmar={(motivo) => cambiarPerfil(accion.p, { estado: "inactivo" }, "rechazar_alta", motivo, reg).then(hecho("Alta rechazada"))}
        />
      )}
      {accion?.tipo === "invitar" && (
        <DialogoAcceso
          titulo="Crear enlace de alta"
          clientes={d.clientes}
          conCorreo
          onCerrar={() => setAccion(null)}
          onGuardar={async (x, motivo) => {
            const r = await crearEnlace(
              "alta",
              { email: x.email!, nombre: x.nombre || null, rol: x.cliente_id ? "cliente" : valorRol(x.rol!, d.perfiles), cliente_id: x.cliente_id ?? null, tipo_contacto: x.cliente_id ? tipoContactoDe((x.alcance ?? ALCANCE_TOTAL).nivel) : null, alcance: x.cliente_id ? x.alcance ?? ALCANCE_TOTAL : null, motivo },
              reg,
            );
            if (r.url) setEnlace({ url: r.url, para: x.email!.trim().toLowerCase(), tipo: "alta" });
            return r.url ? null : r.error;
          }}
        />
      )}
      {accion?.tipo === "contrasena" && (
        <DialogoMotivo
          titulo={`Enlace de nueva contraseña para ${nombreSinLab(accion.p.nombre) || accion.p.email}`}
          detalle="Sirve una sola vez, caduca en 7 días y solo funciona con su correo. Su contraseña actual sigue sirviendo hasta que use el enlace."
          boton="Crear enlace"
          motivoOpcional
          onCerrar={() => setAccion(null)}
          onConfirmar={async (motivo) => {
            const r = await crearEnlace("nueva_contrasena", { email: accion.p.email ?? "", nombre: accion.p.nombre, motivo: motivo || null }, reg);
            if (r.url) setEnlace({ url: r.url, para: (accion.p.email ?? "").toLowerCase(), tipo: "nueva_contrasena" });
            return r.url ? null : r.error;
          }}
        />
      )}
      {enlace && <DialogoEnlace {...enlace} onCerrar={() => setEnlace(null)} />}
      {accion?.tipo === "aplicarInv" && (
        <DialogoMotivo
          titulo={`Aplicar la invitación de ${accion.p.email}`}
          detalle={accion.inv.cliente_id ? `Contacto de ${lab.get(accion.inv.cliente_id) ?? "cliente"} · ${resumenAlcance(alcanceDe(accion.inv), d.unidades, d.productos)} · ${nombreNivel(nivelDe(accion.inv))}` : `Equipo · ${accion.inv.rol}`}
          boton="Dar acceso"
          motivoOpcional
          onCerrar={() => setAccion(null)}
          onConfirmar={async (motivo) => {
            const i = accion.inv;
            const e = await cambiarPerfil(accion.p, i.cliente_id ? { rol: valorRol("client", d.perfiles), cliente_id: i.cliente_id, ...columnasAlcance(alcanceDe(i)) } : { rol: i.rol }, "aprobar_alta", motivo || "Invitación", reg);
            if (e) return e;
            await (supabase.from("invitaciones") as any).update({ estado: "aceptada" }).eq("id", i.id);
            toast.success("Acceso dado con su invitación");
            return null;
          }}
        />
      )}
      {accion?.tipo === "cancelar" && (
        <DialogoMotivo
          titulo={`Cancelar la invitación de ${accion.inv.email}`}
          boton="Cancelar invitación"
          peligro
          onCerrar={() => setAccion(null)}
          onConfirmar={(motivo) => cancelarInvitacion(accion.inv, motivo, reg).then(hecho("Invitación cancelada"))}
        />
      )}
    </section>
  );
}

function Vacio({ texto = "Nadie con estos filtros." }: { texto?: string }) {
  return <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">{texto}</p>;
}

function Avatar({ p, chico }: { p: Perfil; chico?: boolean }) {
  const contacto = esContacto(p);
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full font-bold", chico ? "h-8 w-8 text-[11px]" : "h-9 w-9 text-xs", p.suspendido ? "bg-muted text-muted-foreground/60" : contacto ? "bg-[#4E5964]/10 text-[#4E5964] dark:bg-white/10 dark:text-white/80" : "bg-[#0E1E2A] text-white dark:bg-white/15")}>
      {iniciales(p)}
    </span>
  );
}

/** Llaves: lo que la persona puede hacer, en una tira corta. */
function Llaves({ p }: { p: Perfil }) {
  const r = rolDe(p);
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {esContacto(p) ? (
        <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-semibold", !esAprobador(nivelDe(p)) ? "bg-muted text-muted-foreground" : "bg-[#2E9E5B]/12 text-[#1E7D47] dark:text-[#6FD39B]")}>
          {nombreNivel(nivelDe(p))}
        </span>
      ) : r ? (
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-foreground/80">{ROLE_LABELS[r].split(" /")[0]}</span>
      ) : null}
      {p.poderes?.includes("administrador") && <ShieldCheck aria-label="Poder de administrador" className="h-4 w-4 text-[#E37439]" />}
      {p.poderes?.includes("programador") && <Wand2 aria-label="Poder de programador" className="h-4 w-4 text-[#C9961A]" />}
    </span>
  );
}

function Filas({ personas, sel, onSel, trabajo, lab, alcance }: { personas: Perfil[]; sel: string | null; onSel: (id: string) => void; trabajo: Map<string, MaterialMin[]>; lab: Map<string, string>; alcance?: (p: Perfil) => string }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {personas.map((p) => {
        const n = trabajo.get(p.id)?.length ?? 0;
        return (
          <li key={p.id}>
            <button type="button" onClick={() => onSel(p.id)} aria-current={sel === p.id ? "true" : undefined} className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/60", sel === p.id && "bg-[#E37439]/[0.07]")}>
              <Avatar p={p} chico />
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-sm font-semibold", p.suspendido && "text-muted-foreground")}>{nombreSinLab(p.nombre) || p.email}</span>
                <span className="block truncate text-xs text-muted-foreground">{p.email}{p.suspendido && p.cliente_id ? ` · ${lab.get(p.cliente_id) ?? ""}` : ""}{alcance && esContacto(p) ? ` · ${alcance(p)}` : ""}</span>
              </span>
              {!esContacto(p) && n > 0 && <span className="hidden shrink-0 text-xs tabular-nums text-muted-foreground sm:inline">{n} activos</span>}
              <Llaves p={p} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Ficha({ p, yo, lab, alcance, trabajo, onCerrar, onAccion }: { p: Perfil; yo: string; lab: Map<string, string>; alcance: string; trabajo: MaterialMin[]; onCerrar: () => void; onAccion: (a: Accion) => void }) {
  const contacto = esContacto(p);
  const soyYo = p.id === yo;
  const fila = "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-45";
  return (
    <Sheet open onOpenChange={(o) => !o && onCerrar()}>
      <SheetContent side="right" className="ssam-ficha flex w-full flex-col gap-0 overflow-y-auto border-border bg-card p-0 text-foreground sm:max-w-sm">
        <div className="flex items-start gap-3 border-b border-border px-5 py-5">
          <Avatar p={p} />
          <div className="min-w-0 flex-1 pr-8">
            <SheetTitle className="text-base font-bold leading-tight">{nombreSinLab(p.nombre) || p.email}</SheetTitle>
            <SheetDescription className="truncate text-xs text-muted-foreground">{p.email}</SheetDescription>
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {contacto && <span className="font-semibold text-foreground">{lab.get(p.cliente_id!) ?? "Cliente"} · {alcance}</span>}
              <Llaves p={p} />
              {p.suspendido && <span className="rounded-md bg-[#C43D3D]/12 px-1.5 py-0.5 text-[11px] font-semibold text-[#B23A3A]">Suspendido</span>}
            </p>
          </div>
        </div>

        <div className="flex-1 space-y-1 px-2 py-3">
          <button type="button" className={fila} onClick={() => onAccion({ tipo: "rol", p })} disabled={!!p.suspendido}>
            <ShieldCheck className="h-4 w-4 text-[#4E5964] dark:text-white/70" />
            <span className="flex-1">{contacto ? "Cambiar qué ve y qué puede hacer" : "Cambiar rol"}</span>
          </button>
          {!contacto && (
            <button type="button" className={fila} onClick={() => onAccion({ tipo: "poderes", p })} disabled={!!p.suspendido}>
              <Wand2 className="h-4 w-4 text-[#4E5964] dark:text-white/70" />
              <span className="flex-1">Poderes</span>
              <span className="text-xs text-muted-foreground">{p.poderes?.length ? p.poderes.join(" · ") : "ninguno"}</span>
            </button>
          )}
          {!contacto && (
            <button type="button" className={fila} onClick={() => onAccion({ tipo: "reasignar", p })} disabled={!trabajo.length}>
              <ArrowRightLeft className="h-4 w-4 text-[#4E5964] dark:text-white/70" />
              <span className="flex-1">Reasignar su trabajo</span>
              <span className="text-xs tabular-nums text-muted-foreground">{trabajo.length} activos</span>
            </button>
          )}
          <button type="button" className={fila} onClick={() => onAccion({ tipo: "contrasena", p })} disabled={!!p.suspendido || !p.email}>
            <KeyRound className="h-4 w-4 text-[#4E5964] dark:text-white/70" />
            <span className="flex-1">Enlace de nueva contraseña</span>
            <span className="text-xs text-muted-foreground">un solo uso</span>
          </button>
          <button
            type="button"
            className={fila}
            onClick={() => onAccion({ tipo: "ver", p })}
            disabled={soyYo || !!p.suspendido || !verComoDisponible}
            title={!verComoDisponible ? "En la base real se habilita con su prueba (Bloque 10)" : undefined}
          >
            <Eye className="h-4 w-4 text-[#4E5964] dark:text-white/70" />
            <span className="flex-1">Ver como {contacto ? "este contacto" : "esta persona"}</span>
            <span className="text-xs text-muted-foreground">solo lectura</span>
          </button>
          {trabajo.length > 0 && (
            <ul className="mx-3 mt-3 space-y-1 border-t border-border pt-3">
              {trabajo.slice(0, 6).map((m) => (
                <li key={m.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3 shrink-0" />
                  <span className="truncate">{m.folio ? `#${m.folio} · ` : ""}{m.titulo}</span>
                </li>
              ))}
              {trabajo.length > 6 && <li className="text-xs text-muted-foreground">y {trabajo.length - 6} más</li>}
            </ul>
          )}
        </div>

        <div className="border-t border-border px-2 py-3">
          <button type="button" className={cn(fila, p.suspendido ? "text-foreground" : "text-[#B23A3A] dark:text-[#F08A8A]")} onClick={() => onAccion({ tipo: "suspender", p })} disabled={soyYo}>
            {p.suspendido ? <RotateCcw className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
            <span className="flex-1">{p.suspendido ? "Reactivar" : "Suspender acceso"}</span>
            {soyYo && <span className="text-xs text-muted-foreground">no a ti</span>}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DialogoRol({ p, perfiles, onCerrar, onGuardar }: { p: Perfil; perfiles: Perfil[]; onCerrar: () => void; onGuardar: (c: Partial<Perfil>, motivo: string, accion: string) => Promise<string | null> }) {
  const contacto = esContacto(p);
  const [rol, setRol] = useState<Role>(rolDe(p) ?? "veeva");
  const inicial = alcanceDe(p);
  const [alc, setAlc] = useState<Alcance>(inicial);
  const cambio = contacto ? JSON.stringify(columnasAlcance(alc)) !== JSON.stringify(columnasAlcance(inicial)) : rol !== rolDe(p);
  return (
    <DialogoMotivo
      titulo={contacto ? "Qué ve y qué puede hacer" : "Cambiar rol"}
      amplio={contacto}
      detalle={nombreSinLab(p.nombre)}
      boton="Guardar"
      listo={cambio}
      onCerrar={onCerrar}
      onConfirmar={(motivo) => (contacto ? onGuardar(columnasAlcance(alc) as Partial<Perfil>, motivo, "cambiar_alcance") : onGuardar({ rol: valorRol(rol, perfiles) }, motivo, "cambiar_rol"))}
    >
      {contacto ? (
        <AlcanceCliente clienteId={p.cliente_id!} valor={alc} onCambio={setAlc} desde={1} />
      ) : (
        <Opciones valor={rol} onCambio={setRol} opciones={ROLES_INTERNOS.map((r) => [r, ROLE_LABELS[r], ""] as [Role, string, string])} />
      )}
    </DialogoMotivo>
  );
}

function Opciones<T extends string>({ valor, onCambio, opciones }: { valor: T; onCambio: (v: T) => void; opciones: [T, string, string][] }) {
  return (
    <div role="radiogroup" className="space-y-1.5">
      {opciones.map(([v, t, d]) => (
        <button key={v} type="button" role="radio" aria-checked={valor === v} onClick={() => onCambio(v)} className={cn("flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left", valor === v ? "border-[#E37439] bg-[#E37439]/[0.06]" : "border-border hover:border-foreground/30")}>
          <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", valor === v ? "border-[#E37439]" : "border-muted-foreground/40")}>{valor === v && <span className="h-2 w-2 rounded-full bg-[#E37439]" />}</span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{t}</span>
            {d && <span className="block text-xs text-muted-foreground">{d}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

function DialogoPoderes({ p, yo, onCerrar, onGuardar }: { p: Perfil; yo: string; onCerrar: () => void; onGuardar: (poderes: string[], motivo: string) => Promise<string | null> }) {
  const [pod, setPod] = useState<string[]>(p.poderes ?? []);
  const cambio = [...pod].sort().join() !== [...(p.poderes ?? [])].sort().join();
  // Nadie se quita a sí mismo el poder de administrador (se quedaría sin poder deshacerlo).
  const bloqueado = (x: string) => p.id === yo && x === "administrador" && (p.poderes ?? []).includes("administrador");
  return (
    <DialogoMotivo titulo="Poderes" detalle={`${nombreSinLab(p.nombre)} · aparte de su rol`} boton="Guardar" listo={cambio} onCerrar={onCerrar} onConfirmar={(m) => onGuardar(pod, m)}>
      <div className="space-y-1.5">
        {[["administrador", "Administrador", "Panel, personas, bitácora", ShieldCheck], ["programador", "Programador", "Editar el SSAM sin código", Wand2]].map(([v, t, d, I]: any) => (
          <label key={v} className={cn("flex items-center gap-3 rounded-xl border px-3 py-2.5", pod.includes(v) ? "border-[#E37439] bg-[#E37439]/[0.06]" : "border-border", bloqueado(v) && "opacity-60")}>
            <input type="checkbox" className="h-4 w-4 accent-[#E37439]" checked={pod.includes(v)} disabled={bloqueado(v)} onChange={(e) => setPod((x) => (e.target.checked ? [...x, v] : x.filter((y) => y !== v)))} />
            <I className="h-4 w-4 text-[#E37439]" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{t}</span>
              <span className="block text-xs text-muted-foreground">{bloqueado(v) ? "No puedes quitarte este poder" : d}</span>
            </span>
          </label>
        ))}
      </div>
    </DialogoMotivo>
  );
}

function DialogoReasignar({ p, materiales, perfiles, onCerrar, onGuardar }: { p: Perfil; materiales: MaterialMin[]; perfiles: Perfil[]; onCerrar: () => void; onGuardar: (a: Perfil, mats: MaterialMin[], motivo: string) => Promise<string | null> }) {
  const destinos = perfiles.filter((x) => x.id !== p.id && grupoDe(x) === "internos");
  const [a, setA] = useState("");
  const [elegidos, setElegidos] = useState<Set<string>>(new Set(materiales.map((m) => m.id)));
  const destino = destinos.find((x) => x.id === a);
  return (
    <DialogoMotivo
      titulo={`Reasignar el trabajo de ${nombreSinLab(p.nombre)}`}
      boton={`Reasignar ${elegidos.size}`}
      listo={!!destino && elegidos.size > 0}
      onCerrar={onCerrar}
      onConfirmar={(m) => onGuardar(destino!, materiales.filter((x) => elegidos.has(x.id)), m)}
    >
      <Campo etiqueta="Pasa a">
        <select value={a} onChange={(e) => setA(e.target.value)} className={campoClase}>
          <option value="">Elige a quién</option>
          {destinos.map((x) => <option key={x.id} value={x.id}>{nombreSinLab(x.nombre)} · {ROLE_LABELS[rolDe(x)!]?.split(" /")[0]}</option>)}
        </select>
      </Campo>
      <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
        {materiales.map((m) => (
          <li key={m.id}>
            <label className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
              <input type="checkbox" className="h-4 w-4 accent-[#E37439]" checked={elegidos.has(m.id)} onChange={(e) => setElegidos((s) => { const n = new Set(s); e.target.checked ? n.add(m.id) : n.delete(m.id); return n; })} />
              <span className="truncate">{m.folio ? `#${m.folio} · ` : ""}{m.titulo}</span>
            </label>
          </li>
        ))}
      </ul>
    </DialogoMotivo>
  );
}

type Acceso = { email?: string; nombre?: string; rol?: Role; cliente_id?: string; alcance?: Alcance };
function DialogoAcceso({ titulo, clientes, conCorreo, onCerrar, onGuardar }: { titulo: string; clientes: { id: string; nombre: string }[]; conCorreo: boolean; onCerrar: () => void; onGuardar: (x: Acceso, motivo: string) => Promise<string | null> }) {
  const [tipo, setTipo] = useState<"interno" | "cliente">("cliente");
  const [x, setX] = useState<Acceso>({ rol: "creative", alcance: ALCANCE_TOTAL });
  const correoOk = !conCorreo || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email ?? "");
  const listo = correoOk && (tipo === "interno" ? !!x.rol : !!x.cliente_id);
  return (
    <DialogoMotivo
      titulo={titulo}
      detalle={conCorreo ? "Se crea un enlace personal: sirve una sola vez, caduca en 7 días y solo funciona con este correo. Al usarlo, la persona elige su contraseña y entra con este acceso." : undefined}
      boton={conCorreo ? "Crear enlace" : "Dar acceso"}
      motivoOpcional={conCorreo}
      amplio
      listo={listo}
      onCerrar={onCerrar}
      onConfirmar={(m) => onGuardar(tipo === "interno" ? { email: x.email, nombre: x.nombre, rol: x.rol } : { email: x.email, nombre: x.nombre, cliente_id: x.cliente_id, alcance: x.alcance }, m)}
    >
      {conCorreo && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Correo"><input type="email" value={x.email ?? ""} onChange={(e) => setX({ ...x, email: e.target.value })} className={campoClase} autoFocus /></Campo>
          <Campo etiqueta="Nombre"><input value={x.nombre ?? ""} onChange={(e) => setX({ ...x, nombre: e.target.value })} className={campoClase} /></Campo>
        </div>
      )}
      <div className="flex rounded-xl bg-muted p-1">
        {(["cliente", "interno"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTipo(t)} className={cn("flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold", tipo === t ? "bg-card shadow-sm" : "text-muted-foreground")}>
            {t === "cliente" ? "Contacto de cliente" : "Equipo Spark225"}
          </button>
        ))}
      </div>
      {tipo === "cliente" ? (
        <>
          <Campo etiqueta="1 · Laboratorio">
            <select value={x.cliente_id ?? ""} onChange={(e) => setX({ ...x, cliente_id: e.target.value, alcance: { ...(x.alcance ?? ALCANCE_TOTAL), unidades: null, productos: null } })} className={campoClase}>
              <option value="">Elige el laboratorio</option>
              {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Campo>
          {x.cliente_id && <AlcanceCliente clienteId={x.cliente_id} valor={x.alcance ?? ALCANCE_TOTAL} onCambio={(a) => setX({ ...x, alcance: a })} />}
        </>
      ) : (
        <Campo etiqueta="Rol">
          <select value={x.rol} onChange={(e) => setX({ ...x, rol: e.target.value as Role })} className={campoClase}>
            {ROLES_INTERNOS.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </Campo>
      )}
    </DialogoMotivo>
  );
}

/** Muestra el enlace recién creado. No se vuelve a mostrar: la base solo guarda su huella. */
function DialogoEnlace({ url, para, tipo, onCerrar }: { url: string; para: string; tipo: "alta" | "nueva_contrasena"; onCerrar: () => void }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      toast.success("Enlace copiado");
    } catch {
      toast.error("No se pudo copiar; selecciónalo y cópialo a mano.");
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="ssam-ficha max-w-md gap-0 rounded-2xl border-border bg-card p-0 text-foreground">
        <div className="px-6 pb-2 pt-5 pr-12">
          <DialogTitle className="text-lg font-bold leading-tight">Enlace listo</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-muted-foreground">
            {tipo === "alta" ? "Para crear la cuenta de" : "Para la contraseña nueva de"} <span className="font-semibold text-foreground">{para}</span>. Mándaselo por correo o WhatsApp. Por seguridad no se vuelve a mostrar: si se pierde, crea otro.
          </DialogDescription>
        </div>
        <div className="space-y-3 px-6 py-3">
          <div className="flex gap-2">
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Enlace" className={cn(campoClase, "min-w-0 flex-1 font-mono text-xs")} />
            <button type="button" onClick={copiar} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#E37439] px-3 text-sm font-semibold text-white hover:bg-[#C45B24]">
              {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copiado ? "Copiado" : "Copiar"}
            </button>
          </div>
          <p className="text-xs text-muted-foreground">Sirve una sola vez, caduca en 7 días y solo funciona con ese correo.</p>
        </div>
        <div className="flex justify-end border-t border-border px-6 py-3">
          <button type="button" onClick={onCerrar} className="rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-muted">Listo</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
