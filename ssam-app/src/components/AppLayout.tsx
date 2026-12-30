import { useConfigActiva } from "@/lib/config";
import React, { Suspense } from "react";
import { Sidebar } from "./Sidebar";
import { Bell, Search, LogOut, UserPlus } from "lucide-react";
import { usePoderes } from "@/lib/poderes";
import { Marca } from "./Marca";
import { BuscadorGlobal } from "./BuscadorGlobal";
import { ContactoFlotante } from "./portal/ContactoFlotante";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAuth, ROLE_LABELS, ROLE_COLORS } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";
import { CalidadDatosBanner } from "./CalidadDatosBanner";
import { RealtimeIndicator } from "./RealtimeIndicator";
import { startRealtime } from "@/data/operacion";
import { FranjaModo } from "./poderes/Poderes";
import { FranjaVerComo } from "./poderes/VerComo";
import { FranjaAnuncio } from "./poderes/Avisos";
import { enlacesCliente, marcaDe, paginasPropias, tema } from "@/lib/configBase";
import { Link, NavLink, useLocation, useSearchParams } from "react-router-dom";
import { useVeProyecto } from "@/lib/proyectoCliente";
import { ClienteMarca } from "./ClienteMarca";
import { Tour, BotonRecorrido } from "./Tour";
import { AvisoCliente } from "./avisos/AvisoCliente";
import { Campana } from "./avisos/Campana";
import { useOperacion } from "@/data/operacion";
import { materialesDelCliente, seccionCliente } from "@/lib/portalModelo";
import { LayoutDashboard, FolderOpen, Columns3, CalendarRange, PackageCheck, BarChart3, ExternalLink, FileText, MessageSquare } from "lucide-react";
import { BarraCelular } from "./BarraCelular";

// Mientras se descarga una sección, el menú y la barra se quedan en su lugar.
const Cargando = () => (
  <div className="flex min-h-[40vh] items-center justify-center">
    <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E37439] border-t-transparent" />
  </div>
);

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  useConfigActiva();
  const { user, signOut } = useAuth();
  // Vistas internas filtradas por cliente (?cliente=…): su logotipo y nombre van en el encabezado.
  const [params] = useSearchParams();
  const clienteActivo = params.get("cliente");
  // Switch del cliente: sus materiales o su proyecto, con el mismo usuario.
  const enProyecto = useLocation().pathname.replace(/\/+$/, "") === "/portal/proyecto";
  const veProyecto = useVeProyecto();

  // Arranca la suscripción Realtime única (viva mientras hay sesión).
  React.useEffect(() => {
    startRealtime();
  }, []);

  // El cliente solo tiene una sección: sin barra lateral ni buscador global,
  // una barra superior limpia y el contenido centrado.
  if (user?.role === "client") {
    const paginas = paginasPropias().filter((p) => p.enMenu && p.audiencia === "clientes");
    const enlaces = enlacesCliente();
    return (
      <div className="flex h-screen overflow-hidden bg-[#F8F9FA] text-[#1F2124] font-sans antialiased">
        <MenuCliente paginas={paginas} enlaces={enlaces} enProyecto={enProyecto} />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <FranjaVerComo />
          <FranjaAnuncio />
          {/* Mismo encabezado que los perfiles internos: blanco, borde #DBDBDB. */}
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#DBDBDB] bg-white px-4 md:gap-4 md:px-6">
            {/* Identidad: el laboratorio activo (logotipo y nombre), en todas las pantallas del portal. */}
            <div className="flex min-w-0 items-center gap-3" data-tour="cliente-marca">
              <span className="md:hidden"><Marca tono="oscuro" ancho={88} /></span>
              <span className="h-8 w-px shrink-0 bg-[#E3E6EA] md:hidden" aria-hidden="true" />
              <ClienteMarca clientId={user.clientId} />
            </div>
            {veProyecto && <SwitchPortal className="hidden xl:flex" />}
            <div className="flex shrink-0 items-center gap-3">
              <Campana />
              {!enProyecto && <BotonRecorrido />}
              <div className="h-6 w-px bg-[#DBDBDB]" />
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E37439] text-xs font-bold text-white">{user.avatar}</div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-bold leading-tight text-[#0E1E2A]">{user.name.replace(/\s*\(.*\)$/, "")}</p>
                  <p className="text-[10px] text-[#7A8590]">{enProyecto ? "Mi proyecto" : "Portal de materiales"}</p>
                </div>
              </div>
              <button type="button" onClick={() => signOut()} className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#4E5964] hover:bg-[#F3F4F6] md:hidden" aria-label="Cerrar sesión">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </header>
          {/* En celular, las secciones van en una fila debajo del encabezado. */}
          {veProyecto && <div className="shrink-0 border-b border-[#E3E6EA] bg-white px-4 py-2 sm:px-6 xl:hidden"><SwitchPortal className="flex w-full max-w-md" /></div>}
          {!enProyecto && <nav aria-label="Secciones del portal" className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#E3E6EA] bg-white px-4 py-2 md:hidden">
            {SECCIONES_CLIENTE.map((x) => (
              <NavLink key={x.href} to={x.href} end={x.href === "/portal"} className={({ isActive }) => cn("shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium", isActive ? "bg-[#0E1E2A] text-white" : "text-[#4E5964]")}>
                {x.nombre}
              </NavLink>
            ))}
            {paginas.map((p) => (
              <NavLink key={p.slug} to={`/p/${p.slug}`} className={({ isActive }) => cn("shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium", isActive ? "bg-[#0E1E2A] text-white" : "text-[#4E5964]")}>{p.titulo}</NavLink>
            ))}
            {enlaces.map((e) => (
              <a key={e.id} href={e.url} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-[#4E5964]">{e.etiqueta}</a>
            ))}
          </nav>}
          {/* Contenido a todo lo ancho, como en los perfiles internos. */}
          <main className="flex-1 overflow-y-auto bg-[#F8F9FA] p-4 pb-24 md:p-6 lg:p-8">
            <Suspense fallback={<Cargando />}>{children}</Suspense>
          </main>
        </div>
        <ContactoFlotante />
        <Tour />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8F9FA] text-[#1F2124] font-sans antialiased">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <FranjaVerComo />
        <FranjaModo />
        <FranjaAnuncio />
        {/* Top Header: Clean white background, 1px border #DBDBDB */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#DBDBDB] bg-white px-4 gap-3 md:px-6 md:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <div className="w-full max-w-md" data-tour="buscador">
              <BuscadorGlobal />
            </div>
            {clienteActivo && <ClienteMarca clientId={clienteActivo} className="hidden border-l border-[#DBDBDB] pl-4 lg:flex" />}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <BotonRegistrarCliente />
            {/* Tag SSAM oficial */}
            <div className="hidden items-center gap-2 rounded-full border border-[#DBDBDB] bg-[#F8F9FA] px-3 py-1 md:flex">
              <span className="h-2 w-2 rounded-full bg-[#E37439]" />
              <span className="text-[11px] font-bold text-[#0E1E2A] tracking-wider uppercase">
                SSAM
              </span>
            </div>

            <div className="hidden md:block">
              <RealtimeIndicator />
            </div>

            <Campana />
            <BotonRecorrido />

            <ThemeToggle />

            <div className="h-6 w-px bg-[#DBDBDB]" />

            {user && (
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E37439] font-bold text-white text-xs">
                  {user.avatar}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-bold text-[#0E1E2A] leading-tight">
                    {user.name}
                  </p>
                  <Badge
                    className={cn(
                      "mt-0.5 text-[9px] font-semibold px-1.5 py-0 h-4 border-0 inline-flex items-center",
                      ROLE_COLORS[user.role],
                    )}
                  >
                    {ROLE_LABELS[user.role]}
                  </Badge>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Content Area: #F8F9FA, ample white space */}
        <main className="flex-1 overflow-y-auto bg-[#F8F9FA] p-4 pb-24 md:p-6 lg:p-8">
          <CalidadDatosBanner />
          <Suspense fallback={<Cargando />}>{children}</Suspense>
        </main>
      </div>
      <BarraCelular />
      <Tour />
      <AvisoCliente />
    </div>
  );
};

// Menú del portal del cliente (revisión de Dirección, 4 dic 2026): el mismo
// recorrido que el administrador, acotado a su laboratorio: panel, producto e
// indicación, vigentes (presente), en planeación (futuro), entregados (pasado)
// y reportes.
export const SECCIONES_CLIENTE = [
  { href: "/portal", nombre: "Panel de control", Ico: LayoutDashboard, cuenta: null },
  { href: "/portal/productos", nombre: "Producto e indicación", Ico: FolderOpen, cuenta: null },
  { href: "/portal/vigentes", nombre: "Vigentes", Ico: Columns3, cuenta: "vigente" },
  { href: "/portal/planeacion", nombre: "En planeación", Ico: CalendarRange, cuenta: "planeacion" },
  { href: "/portal/entregados", nombre: "Entregados", Ico: PackageCheck, cuenta: "entregado" },
  { href: "/portal/reportes", nombre: "Reportes", Ico: BarChart3, cuenta: null },
] as const;

const SECCIONES_PROYECTO = [
  { id: "resultados", nombre: "Sus resultados", Ico: BarChart3 },
  { id: "avances", nombre: "En qué trabajamos", Ico: Columns3 },
  { id: "comentarios", nombre: "Comentarios", Ico: MessageSquare },
];

/** Cambia entre las dos mitades del portal del cliente. */
function SwitchPortal({ className }: { className?: string }) {
  return (
    <nav data-tour="switch-portal" aria-label="Cambiar de vista" className={cn("rounded-xl bg-[#EEF0F2] p-1", className)}>
      {[["/portal", "Materiales"], ["/portal/proyecto", "Mi proyecto"]].map(([href, nombre]) => (
        <SwitchOpcion key={href} href={href} nombre={nombre} />
      ))}
    </nav>
  );
}
function SwitchOpcion({ href, nombre }: { href: string; nombre: string }) {
  const enProyecto = useLocation().pathname.replace(/\/+$/, "") === "/portal/proyecto";
  const on = enProyecto === (href === "/portal/proyecto");
  return (
    <Link to={href} aria-current={on ? "page" : undefined} className={cn("flex-1 whitespace-nowrap rounded-lg px-4 py-2 text-center text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E37439]", on ? "bg-[#0E1E2A] text-white shadow-sm" : "text-[#4E5964] hover:text-[#0E1E2A]")}>
      {nombre}
    </Link>
  );
}

function MenuCliente({ paginas, enlaces, enProyecto }: { paginas: { slug: string; titulo: string }[]; enlaces: { id: string; etiqueta: string; url: string }[]; enProyecto: boolean }) {
  const { user, signOut } = useAuth();
  const data = useOperacion();
  const t = tema();
  const cuentas: Record<string, number> = { vigente: 0, planeacion: 0, entregado: 0 };
  for (const m of materialesDelCliente(data.materials, data.demoIds, user?.clientId)) cuentas[seccionCliente(m)] += 1;
  const clase = ({ isActive }: { isActive: boolean }) =>
    cn(
      "group relative flex items-center gap-3 rounded-[8px] px-3.5 py-2.5 text-sm font-medium transition-colors",
      isActive ? "bg-white/10 font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
    );
  return (
    <aside data-tour="menu-cliente" aria-label="Navegación del portal" className="hidden h-screen w-64 shrink-0 select-none flex-col border-r border-white/10 text-white md:flex" style={{ backgroundColor: t.menuFondo }}>
      <div className="flex h-20 shrink-0 items-center border-b border-white/10 px-5">
        <Link to="/portal" className="transition-opacity hover:opacity-90"><Marca tono="claro" ancho={112} /></Link>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-5">
      <nav className="space-y-1">
        {enProyecto && SECCIONES_PROYECTO.map((x) => (
          <button key={x.id} type="button" onClick={() => document.getElementById(x.id)?.scrollIntoView({ behavior: "smooth", block: "start" })} className={cn(clase({ isActive: false }), "w-full text-left")}>
            <x.Ico className="h-4 w-4 shrink-0 text-white/50 group-hover:text-white" /> <span className="flex-1 truncate">{x.nombre}</span>
          </button>
        ))}
        {!enProyecto && SECCIONES_CLIENTE.map((x) => (
          <NavLink key={x.href} to={x.href} end={x.href === "/portal"} className={clase}>
            {({ isActive }) => (
              <>
                {isActive && <span aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#E37439]" />}
                <x.Ico className={cn("h-4 w-4 shrink-0", isActive ? "text-[#E37439]" : "text-white/50 group-hover:text-white")} />
                <span className="flex-1 truncate">{x.nombre}</span>
                {x.cuenta && <span className={cn("text-xs tabular-nums", isActive ? "text-white/80" : "text-white/40")}>{cuentas[x.cuenta]}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      {(paginas.length > 0 || enlaces.length > 0) && (
        <nav aria-label="Páginas y enlaces" className="mt-5 space-y-1 border-t border-white/10 pt-4">
          {paginas.map((p) => (
            <NavLink key={p.slug} to={`/p/${p.slug}`} className={clase}>
              <FileText className="h-4 w-4 shrink-0 text-white/50" />
              <span className="flex-1 truncate">{p.titulo}</span>
            </NavLink>
          ))}
          {enlaces.map((e) => (
            <a key={e.id} href={e.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-[8px] px-3.5 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white">
              <ExternalLink className="h-4 w-4 shrink-0 text-white/50" />
              <span className="flex-1 truncate">{e.etiqueta}</span>
            </a>
          ))}
        </nav>
      )}
      </div>
      {user && (
        <div className="border-t border-white/10 bg-black/20 p-3.5">
          <div className="flex items-center gap-3 rounded-[8px] bg-white/5 p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E37439] text-xs font-bold text-white">{user.avatar}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold leading-tight text-white">{user.name.replace(/\s*\(.*\)$/, "")}</p>
              <p className="mt-0.5 text-[10px] text-white/50">Cliente</p>
            </div>
            <button type="button" onClick={() => signOut()} title="Cerrar sesión" aria-label="Cerrar sesión" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8894A0] hover:bg-white/10 hover:text-white">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

// Atajo del equipo Spark: crear el enlace de registro de un cliente desde
// cualquier pantalla. Solo con el poder de administrador; la base además exige
// cuenta @spark225.com para crear el enlace.
function BotonRegistrarCliente() {
  const { tiene } = usePoderes();
  if (!tiene("administrador")) return null;
  return (
    <Link
      to="/admin?alta=1"
      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#E37439] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#C45B24] active:scale-[0.97]"
      title="Crear un enlace para que un cliente cree su cuenta"
    >
      <UserPlus className="h-4 w-4" />
      <span className="hidden lg:inline">Registrar cliente</span>
    </Link>
  );
}
