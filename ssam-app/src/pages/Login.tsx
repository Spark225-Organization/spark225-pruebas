import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Shield,
  Lock,
  Mail,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SparkLogo } from "@/components/SparkLogo";
import { Marca } from "@/components/Marca";
import { useAuth } from "@/lib/auth";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase";
import { toast } from "sonner";

// El botón de Google solo aparece cuando el proveedor está activo en Supabase.
function useGoogleActivo() {
  const [activo, setActivo] = useState(false);
  useEffect(() => {
    let vivo = true;
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => vivo && setActivo(!!j?.external?.google))
      .catch(() => undefined);
    return () => { vivo = false; };
  }, []);
  return activo;
}

const LogoGoogle = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
    <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
    <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z" />
  </svg>
);

function translateAuthError(message: string): string {
  if (!message) return "Ocurrió un error. Intenta de nuevo.";
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "Correo o contraseña incorrectos.";
  if (m.includes("failed to fetch") || m.includes("fetch"))
    return "No hay conexión con el servidor. Revisa tu internet o desactiva bloqueadores (AdBlock/VPN) e intenta de nuevo.";
  if (m.includes("email not confirmed"))
    return "Tu correo aún no está confirmado.";
  return message;
}

const Login = () => {
  const navigate = useNavigate();
  const { signInWithPassword, signInWithGoogle } = useAuth();
  const google = useGoogleActivo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const normalizeEmail = (value: string) => value.trim().toLowerCase();

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !password.trim()) {
      toast.error("Ingresa correo y contraseña.");
      return;
    }
    setLoading(true);
    const { error } = await signInWithPassword(cleanEmail, password);
    setLoading(false);
    if (error) {
      toast.error(translateAuthError(error));
      return;
    }
    // onAuthStateChange will load the profile; navigate to home
    navigate("/");
  };

  const handleGoogle = async () => {
    setLoading(true);
    const { error } = await signInWithGoogle();
    setLoading(false);
    if (error) toast.error(translateAuthError(error));
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[#F8F9FA] font-sans text-[#1F2124]">
      <div
        className="h-1 w-full bg-gradient-spark-brand shrink-0"
        aria-hidden="true"
      />

      <div className="flex flex-1 items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="grid w-full max-w-5xl overflow-hidden rounded-[10px] border border-[#DBDBDB] bg-white shadow-card lg:grid-cols-2">
          {/* Panel Izquierdo: Navy */}
          <div className="flex flex-col justify-between bg-[#0E1E2A] p-8 text-white sm:p-10 lg:p-12">
            <div>
              <div className="mb-8">
                <SparkLogo variant="white" size="lg" alt="Spark225" />
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Sistema de Aprobación <br />
                de Materiales{" "}
                <span className="text-[#E37439] font-extrabold">(SSAM)</span>
              </h1>

              <p className="mt-4 text-sm font-medium text-[#B4BAC2] leading-relaxed">
                Visibilidad total de cada material, de la solicitud a la
                implementación.
              </p>

              <div className="mt-8 space-y-3">
                {[
                  "Trazabilidad completa por etapa y responsable",
                  "Integración con el sistema de aprobación de cada laboratorio",
                  "Aprobación colaborativa médico-gráfica",
                  "Auditoría histórica con control de versiones",
                ].map((feat, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2.5 text-xs text-[#E1E5E9]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E37439]" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 border-t border-[#1F3345] pt-6">
              <p className="text-xs font-semibold text-[#8894A0] tracking-wide">
                Spark225 · Consultoría y Marketing Digital en Salud
              </p>
            </div>
          </div>

          {/* Panel Derecho: Blanco */}
          <div className="flex flex-col justify-between bg-white p-8 sm:p-10 lg:p-12">
            <div>
              <div className="mb-6 lg:hidden">
                <Marca tono="oscuro" ancho={120} />
              </div>

              <div className="space-y-1">
                <h2 className="text-xl font-bold text-[#0E1E2A] sm:text-2xl">
                  Acceso a la Plataforma
                </h2>
                <p className="text-xs text-[#4E5964]">
                  Ingresa con tu correo y contraseña.
                </p>
              </div>

              <form onSubmit={handlePassword} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="email"
                    className="text-xs font-semibold text-[#0E1E2A]"
                  >
                    Correo Electrónico
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5964]" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nombre@empresa.com"
                      className="pl-9 h-10 border-[#DBDBDB] bg-white text-xs text-[#1F2124] rounded-[8px] focus-visible:ring-[#E37439]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="password"
                    className="text-xs font-semibold text-[#0E1E2A]"
                  >
                    Contraseña
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5964]" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pl-9 pr-10 h-10 border-[#DBDBDB] bg-white text-xs rounded-[8px] focus-visible:ring-[#E37439]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#4E5964] hover:text-[#0E1E2A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E37439]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 gap-2 rounded-[8px] bg-[#E37439] text-white font-semibold hover:bg-[#C45B24] transition-colors shadow-soft"
                >
                  {loading ? "Autenticando..." : "Ingresar"}
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </Button>
              </form>

              {google && (
                <>
                  <div className="relative my-5">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-[#DBDBDB]" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-3 text-[10px] font-semibold uppercase tracking-wider text-[#4E5964]">
                        Equipo Spark225
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    onClick={handleGoogle}
                    disabled={loading}
                    variant="outline"
                    className="w-full h-11 gap-2 rounded-[8px] border-[#DBDBDB] text-[#0E1E2A] hover:bg-[#F8F9FA]"
                  >
                    <LogoGoogle />
                    Entrar con Google
                  </Button>
                  <p className="mt-2 text-center text-[11px] text-[#4E5964]">
                    Solo cuentas @spark225.com
                  </p>
                </>
              )}

              <div className="mt-6 rounded-[8px] bg-[#F8F9FA] px-4 py-3 text-xs leading-relaxed text-[#4E5964]">
                <p className="font-semibold text-[#0E1E2A]">
                  ¿No tienes cuenta u olvidaste tu contraseña?
                </p>
                <p className="mt-0.5">
                  Contacta a soporte de Spark225: te enviaremos un enlace
                  personal para crear tu cuenta o definir una contraseña nueva.
                </p>
              </div>
            </div>

            <div className="mt-8 border-t border-[#DBDBDB] pt-4 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#4E5964]">
                <Shield className="h-3.5 w-3.5 text-[#2E9E5B]" />
                <span>Acceso Corporativo Seguro · Cifrado TLS 1.3</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
