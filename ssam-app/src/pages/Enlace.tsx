// Página del enlace de un solo uso (SQL 18 · 14 dic 2026).
// Un administrador de Spark225 crea el enlace desde el Panel. Quien lo abre escribe su correo
// dos veces y su contraseña dos veces; el servidor (función canjear-enlace) crea la cuenta con
// el rol o laboratorio del enlace, o le pone la contraseña nueva. El enlace sirve una sola vez.
import React, { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Link2Off, Loader2, Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SparkLogo } from "@/components/SparkLogo";
import { supabase } from "@/lib/supabase";
import { DEMO } from "@/lib/demo/demoState";
import { cn } from "@/lib/utils";

type Estado = "cargando" | "vigente" | "usado" | "caducado" | "cancelado" | "invalido" | "listo";

const leerClave = () => {
  try {
    return new URLSearchParams(window.location.hash.replace(/^#/, "")).get("k") ?? "";
  } catch {
    return "";
  }
};

const MENSAJES: Record<Exclude<Estado, "cargando" | "vigente" | "listo">, string> = {
  usado: "Este enlace ya se usó. Si necesitas entrar, usa tu correo y contraseña o pide ayuda a soporte de Spark225.",
  caducado: "Este enlace caducó. Pide uno nuevo a soporte de Spark225.",
  cancelado: "Este enlace se canceló. Pide uno nuevo a soporte de Spark225.",
  invalido: "Este enlace no es válido. Revisa que lo copiaste completo o pide uno nuevo a soporte de Spark225.",
};

const campo = "pl-9 h-10 border-[#DBDBDB] bg-white text-sm text-[#1F2124] rounded-[8px] focus-visible:ring-[#E37439]";

export default function Enlace() {
  const [clave] = useState(leerClave);
  const [estado, setEstado] = useState<Estado>("cargando");
  const [tipo, setTipo] = useState<"alta" | "nueva_contrasena">("alta");
  const [nombre, setNombre] = useState<string | null>(null);
  const [f, setF] = useState({ email: "", email2: "", password: "", password2: "" });
  const [ver, setVer] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // La clave no debe quedarse en la barra de direcciones ni en el historial.
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    if (!/^[0-9a-f]{64}$/.test(clave)) {
      setEstado("invalido");
      return;
    }
    (supabase as any).rpc("ver_enlace", { p_token: clave }).then(({ data, error }: { data: any; error: any }) => {
      const fila = Array.isArray(data) ? data[0] : data;
      if (error || !fila) return setEstado("invalido");
      setTipo(fila.tipo === "nueva_contrasena" ? "nueva_contrasena" : "alta");
      setNombre(fila.nombre ?? null);
      setEstado(fila.situacion === "vigente" ? "vigente" : (fila.situacion as Estado));
    });
  }, [clave]);

  const correoOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim());
  const correosIguales = f.email.trim().toLowerCase() === f.email2.trim().toLowerCase();
  const claveOk = f.password.length >= 8;
  const clavesIguales = f.password === f.password2;
  const puede = correoOk && correosIguales && claveOk && clavesIguales && !enviando;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puede) return;
    setEnviando(true);
    setError(null);
    if (DEMO) {
      setEnviando(false);
      setError("En el sitio de demostración no se crean cuentas. Prueba el enlace en la versión con acceso real.");
      return;
    }
    const email = f.email.trim().toLowerCase();
    const { data, error: eFn } = await supabase.functions.invoke("canjear-enlace", {
      body: { token: clave, email, email2: f.email2.trim().toLowerCase(), password: f.password, password2: f.password2 },
    });
    if (eFn || !data?.ok) {
      let mensaje = "No se pudo completar. Intenta de nuevo.";
      try {
        const cuerpo = await (eFn as any)?.context?.json?.();
        if (cuerpo?.error) mensaje = cuerpo.error;
      } catch {
        /* sin cuerpo */
      }
      if (data?.error) mensaje = data.error;
      setEnviando(false);
      setError(mensaje);
      return;
    }
    // Entra de una vez con lo que acaba de escribir.
    const { error: eEntrar } = await supabase.auth.signInWithPassword({ email, password: f.password });
    setEnviando(false);
    setEstado("listo");
    window.setTimeout(() => window.location.replace(`${window.location.origin}${import.meta.env.BASE_URL}${eEntrar ? "login" : ""}`), 1500);
  };

  const titulo = tipo === "alta" ? "Crea tu cuenta" : "Define tu contraseña nueva";
  const sub =
    tipo === "alta"
      ? `${nombre ? `${nombre}, te` : "Te"} damos la bienvenida al Sistema de Aprobación de Materiales de Spark225.`
      : "Escribe el correo de tu cuenta y tu contraseña nueva.";

  return (
    <div className="relative flex min-h-screen flex-col bg-[#F8F9FA] font-sans text-[#1F2124]">
      <div className="h-1 w-full shrink-0 bg-gradient-spark-brand" aria-hidden="true" />
      <div className="flex flex-1 items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-md overflow-hidden rounded-[10px] border border-[#DBDBDB] bg-white shadow-card">
          <div className="bg-[#0E1E2A] px-8 py-8 text-center">
            <div className="flex justify-center">
              <SparkLogo variant="white" size="md" alt="Spark225" />
            </div>
            <h1 className="mt-5 text-lg font-bold text-white">{estado === "vigente" || estado === "listo" ? titulo : "Enlace de acceso"}</h1>
            {estado === "vigente" && <p className="mt-1 text-xs text-[#B4BAC2]">{sub}</p>}
          </div>

          <div className="p-8">
            {estado === "cargando" && (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-[#E37439]" aria-label="Revisando el enlace" />
              </div>
            )}

            {(estado === "usado" || estado === "caducado" || estado === "cancelado" || estado === "invalido") && (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <Link2Off className="h-9 w-9 text-[#4E5964]" />
                <p className="text-sm text-[#4E5964]">{MENSAJES[estado]}</p>
                <a href={`${import.meta.env.BASE_URL}login`} className="text-xs font-semibold text-[#E37439] hover:underline">
                  Ir a iniciar sesión
                </a>
              </div>
            )}

            {estado === "listo" && (
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <CheckCircle2 className="h-10 w-10 text-[#2E9E5B]" />
                <p className="font-semibold text-[#0E1E2A]">{tipo === "alta" ? "Tu cuenta está lista" : "Contraseña actualizada"}</p>
                <p className="text-xs text-[#4E5964]">Te llevamos a la plataforma…</p>
              </div>
            )}

            {estado === "vigente" && (
              <form onSubmit={enviar} className="space-y-4" noValidate>
                <Doble
                  etiqueta="Correo electrónico"
                  icono={<Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5964]" />}
                  tipo="email"
                  auto="email"
                  valor={f.email}
                  valor2={f.email2}
                  onValor={(v) => setF({ ...f, email: v })}
                  onValor2={(v) => setF({ ...f, email2: v })}
                  aviso={f.email && !correoOk ? "Escribe un correo válido." : f.email2 && !correosIguales ? "Los dos correos no coinciden." : null}
                  ayuda={tipo === "alta" ? "El mismo correo al que te mandaron el enlace." : "El correo con el que entras a la plataforma."}
                />
                <Doble
                  etiqueta="Contraseña"
                  icono={<Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5964]" />}
                  tipo={ver ? "text" : "password"}
                  auto="new-password"
                  valor={f.password}
                  valor2={f.password2}
                  onValor={(v) => setF({ ...f, password: v })}
                  onValor2={(v) => setF({ ...f, password2: v })}
                  aviso={f.password && !claveOk ? "Al menos 8 caracteres." : f.password2 && !clavesIguales ? "Las dos contraseñas no coinciden." : null}
                  ayuda="Al menos 8 caracteres. Solo tú la conoces."
                  extra={
                    <button
                      type="button"
                      onClick={() => setVer((v) => !v)}
                      aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#4E5964] hover:text-[#0E1E2A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E37439]"
                    >
                      {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                />

                {error && <p role="alert" className="rounded-[8px] bg-[#D64545]/10 px-3 py-2 text-xs text-[#B23A3A]">{error}</p>}

                <Button
                  type="submit"
                  disabled={!puede}
                  className="h-11 w-full gap-2 rounded-[8px] bg-[#E37439] font-semibold text-white shadow-soft transition-colors hover:bg-[#C45B24]"
                >
                  {enviando ? "Guardando…" : tipo === "alta" ? "Crear mi cuenta" : "Guardar contraseña"}
                  {!enviando && <ArrowRight className="h-4 w-4" />}
                </Button>
                <p className="text-center text-[11px] text-[#4E5964]">Este enlace es personal y sirve una sola vez.</p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Doble({
  etiqueta, icono, tipo, auto, valor, valor2, onValor, onValor2, aviso, ayuda, extra,
}: {
  etiqueta: string;
  icono: React.ReactNode;
  tipo: string;
  auto: string;
  valor: string;
  valor2: string;
  onValor: (v: string) => void;
  onValor2: (v: string) => void;
  aviso: string | null;
  ayuda: string;
  extra?: React.ReactNode;
}) {
  const id = etiqueta.toLowerCase().replace(/\s+/g, "-");
  return (
    <fieldset className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-semibold text-[#0E1E2A]">{etiqueta}</Label>
      <div className="relative">
        {icono}
        <Input id={id} type={tipo} autoComplete={auto} value={valor} onChange={(e) => onValor(e.target.value)} className={cn(campo, extra && "pr-10")} />
        {extra}
      </div>
      <div className="relative">
        {icono}
        <Input
          id={`${id}-2`}
          type={tipo}
          autoComplete={auto}
          value={valor2}
          onChange={(e) => onValor2(e.target.value)}
          onPaste={(e) => e.preventDefault()}
          placeholder="Escríbelo otra vez"
          aria-label={`${etiqueta} (otra vez)`}
          className={campo}
        />
      </div>
      <p className={cn("text-[11px]", aviso ? "text-[#B23A3A]" : "text-[#4E5964]")} aria-live="polite">{aviso ?? ayuda}</p>
    </fieldset>
  );
}
