import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { queryClient } from "@/data/operacion";
import Login from "./pages/Login";
import SelectorDemo from "./pages/SelectorDemo";
import DemoBanner from "./components/DemoBanner";
import { DEMO } from "./lib/demo/demoState";
import ResetPassword from "./pages/ResetPassword";
import Enlace from "./pages/Enlace";
import NotFound from "./pages/NotFound";
import { AppLayout } from "./components/AppLayout";
import { AuthProvider, useAuth, type RolePermissions } from "./lib/auth";
import { lazy, Suspense, useEffect, useRef } from "react";
import { PoderesProvider, usePoderes, type Poder } from "./lib/poderes";
import { ConfigProvider } from "./lib/config";
import { TemaAplicado } from "./components/TemaAplicado";
import { SinPoder } from "./components/poderes/Poderes";
import { useAvisos, PantallaMantenimiento } from "./components/poderes/Avisos";

// Cada sección se descarga al abrirla: el cliente no baja los tableros internos.
const Index = lazy(() => import("./pages/Index"));
const Materials = lazy(() => import("./pages/Materials"));
const MaterialDetail = lazy(() => import("./pages/MaterialDetail"));
const Clients = lazy(() => import("./pages/Clients"));
const Products = lazy(() => import("./pages/Products"));
const Indications = lazy(() => import("./pages/Indications"));
const Team = lazy(() => import("./pages/Team"));
const Reports = lazy(() => import("./pages/Reports"));
const RoleManagement = lazy(() => import("./pages/RoleManagement"));
const Kanban = lazy(() => import("./pages/Kanban"));
const Riesgo = lazy(() => import("./pages/Riesgo"));
const Planeacion = lazy(() => import("./pages/Planeacion"));
const ClientPortal = lazy(() => import("./pages/ClientPortal"));
const ProyectoCliente = lazy(() => import("./pages/ProyectoCliente"));
const ReportesCliente = lazy(() => import("./pages/ReportesCliente"));
const Calidad = lazy(() => import("./pages/Calidad"));
const MisClientes = lazy(() => import("./pages/MisClientes"));
const PorEntregar = lazy(() => import("./pages/PorEntregar"));
const PaginaPropia = lazy(() => import("./pages/PaginaPropia"));
const PanelAdmin = lazy(() => import("./pages/admin/PanelAdmin"));
const Expediente = lazy(() => import("./pages/admin/Expediente"));
const PanelProgramador = lazy(() => import("./pages/admin/PanelProgramador"));

// /admin y /programador: solo con el poder. Quien entra por la dirección sin él
// ve un aviso (la base tampoco le entrega nada). Con el poder, entrar aquí
// activa el modo y queda en la bitácora.
const RutaPoder = ({ poder, children }: { poder: Poder; children: React.ReactNode }) => {
  const { user } = useAuth();
  const { tiene, modo, activar } = usePoderes();
  const ok = tiene(poder);
  // Recuerda para qué poder ya se activó: React reutiliza este componente al pasar
  // de /admin a /programador, así que no basta con «ya se activó una vez».
  const yaActivo = useRef<Poder | null>(null);
  useEffect(() => {
    // Solo al llegar a la ruta: si después se sale del modo, no se reactiva solo.
    if (ok && yaActivo.current !== poder) {
      yaActivo.current = poder;
      if (modo !== poder) activar(poder);
    }
  }, [ok, modo, poder, activar]);
  if (!user) return <Navigate to="/login" replace />;
  return <AppLayout>{ok ? children : <SinPoder poder={poder} />}</AppLayout>;
};

const PendingActivation = ({ suspendido }: { suspendido?: boolean }) => suspendido ? (
  <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8F9FA] p-6 text-center">
    <div className="rounded-full bg-[#4E5964]/10 p-6">
      <span className="text-3xl">🔒</span>
    </div>
    <h1 className="text-2xl font-bold text-[#0E1E2A]">Tu acceso está suspendido</h1>
    <p className="max-w-sm text-sm text-[#4E5964]">Si crees que es un error, escribe a quien administra el SSAM en Spark225.</p>
  </div>
) : (
  <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8F9FA] p-6 text-center">
    <div className="rounded-full bg-[#F5C245]/15 p-6">
      <span className="text-3xl">⏳</span>
    </div>
    <h1 className="text-2xl font-bold text-[#0E1E2A]">
      Cuenta pendiente de activación
    </h1>
    <p className="max-w-sm text-sm text-[#4E5964]">
      Tu cuenta está pendiente de activación por un administrador. Cuando se te
      asigne un rol o un cliente, podrás acceder a la plataforma.
    </p>
  </div>
);

const ProtectedRoute = ({
  children,
  permission,
}: {
  children: React.ReactNode;
  permission?: keyof RolePermissions;
}) => {
  const { user, can } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (permission && !can(permission)) {
    // Un cliente externo que intenta abrir una ruta interna va a su portal.
    if (can("clientPortal")) return <Navigate to="/portal" replace />;
    // Paco (diseño y cuentas) empieza en sus clientes, sin tableros internos.
    if (can("misClientes")) return <Navigate to="/mis-clientes" replace />;
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
          <div className="rounded-full bg-destructive/10 p-6">
            <span className="text-4xl">🔒</span>
          </div>
          <h2 className="text-2xl font-bold">Acceso restringido</h2>
          <p className="text-muted-foreground max-w-sm">
            No tiene permisos para ver esta sección. Solicite acceso a quien
            administra el SSAM.
          </p>
        </div>
      </AppLayout>
    );
  }
  return <AppLayout>{children}</AppLayout>;
};

const AppRoutes = () => {
  const { user, loading, pendingActivation, suspendido, can } = useAuth();
  const avisos = useAvisos();
  const homePath = can("clientPortal") ? "/portal" : !can("dashboard") && can("misClientes") ? "/mis-clientes" : "/";

  // El enlace de alta o de nueva contraseña se abre sin sesión y antes de cualquier otra pantalla.
  if (window.location.pathname.replace(/\/+$/, "") === `${import.meta.env.BASE_URL}enlace`) return <Enlace />;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#E37439] border-t-transparent" />
      </div>
    );
  }

  if (pendingActivation) return <PendingActivation suspendido={suspendido} />;
  // Modo mantenimiento: quien no tiene poderes ve un aviso (Bloque 3).
  if (user && avisos?.estado.mantenimiento && !user.poderes.length) return <PantallaMantenimiento mensaje={avisos.estado.mensaje} />;

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to={homePath} replace /> : DEMO ? <SelectorDemo /> : <Login />}
      />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
        path="/"
        element={
          <ProtectedRoute permission="dashboard">
            <Index />
          </ProtectedRoute>
        }
      />
      <Route
        path="/planeacion"
        element={
          <ProtectedRoute permission="planeacion">
            <Planeacion />
          </ProtectedRoute>
        }
      />
      <Route
        path="/materials"
        element={
          <ProtectedRoute permission="materials">
            <Materials />
          </ProtectedRoute>
        }
      />
      <Route
        path="/materials/:id"
        element={
          <ProtectedRoute permission="materials">
            <MaterialDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clients"
        element={
          <ProtectedRoute permission="clients">
            <Clients />
          </ProtectedRoute>
        }
      />
      <Route
        path="/products"
        element={
          <ProtectedRoute permission="products">
            <Products />
          </ProtectedRoute>
        }
      />
      <Route
        path="/indications"
        element={
          <ProtectedRoute permission="indications">
            <Indications />
          </ProtectedRoute>
        }
      />
      <Route
        path="/team"
        element={
          <ProtectedRoute permission="team">
            <Team />
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute permission="reports">
            <Reports />
          </ProtectedRoute>
        }
      />
      <Route
        path="/roles"
        element={
          <ProtectedRoute permission="roles">
            <RoleManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kanban"
        element={
          <ProtectedRoute permission="advanceStage">
            <Kanban />
          </ProtectedRoute>
        }
      />
      <Route
        path="/riesgo"
        element={
          <ProtectedRoute permission="risk">
            <Riesgo />
          </ProtectedRoute>
        }
      />
      <Route
        path="/calidad"
        element={
          <ProtectedRoute permission="roles">
            <Calidad />
          </ProtectedRoute>
        }
      />
      <Route
        path="/portal"
        element={
          <ProtectedRoute permission="clientPortal">
            <ClientPortal />
          </ProtectedRoute>
        }
      />
      <Route
        path="/portal/reportes"
        element={
          <ProtectedRoute permission="clientPortal">
            <ReportesCliente />
          </ProtectedRoute>
        }
      />
      <Route
        path="/portal/proyecto"
        element={
          <ProtectedRoute permission="clientPortal">
            <ProyectoCliente />
          </ProtectedRoute>
        }
      />
      <Route
        path="/portal/:seccion"
        element={
          <ProtectedRoute permission="clientPortal">
            <ClientPortal />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mis-clientes"
        element={
          <ProtectedRoute permission="misClientes">
            <MisClientes />
          </ProtectedRoute>
        }
      />
      <Route
        path="/por-entregar"
        element={
          <ProtectedRoute permission="materials">
            <PorEntregar />
          </ProtectedRoute>
        }
      />
      <Route
        path="/p/:slug"
        element={
          <ProtectedRoute>
            <PaginaPropia />
          </ProtectedRoute>
        }
      />
      <Route path="/admin" element={<RutaPoder poder="administrador"><PanelAdmin /></RutaPoder>} />
      <Route path="/admin/expediente/:id" element={<RutaPoder poder="administrador"><Expediente /></RutaPoder>} />
      <Route path="/programador" element={<RutaPoder poder="programador"><PanelProgramador /></RutaPoder>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

// El portal del cliente está diseñado solo en claro y no tiene selector de
// tema; si en ese navegador alguien dejó el modo oscuro del admin, se mezclaban
// los dos. Para un cliente el tema queda fijo en claro.
const TemaSegunRol = ({ children }: { children: React.ReactNode }) => {
  const { user, can } = useAuth();
  const cliente = !!user && can("clientPortal") && !can("dashboard");
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} forcedTheme={cliente ? "light" : undefined}>
      {children}
    </ThemeProvider>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <PoderesProvider>
      <ConfigProvider>
      <TemaAplicado />
      <TemaSegunRol>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Suspense
              fallback={
                <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA]">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#E37439] border-t-transparent" />
                </div>
              }
            >
              <AppRoutes />
            </Suspense>
            <DemoBanner />
          </BrowserRouter>
        </TooltipProvider>
      </TemaSegunRol>
      </ConfigProvider>
      </PoderesProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
