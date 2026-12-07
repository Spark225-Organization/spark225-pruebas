import { useConfigActiva } from "@/lib/config";
import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Files,
  Briefcase,
  Tag,
  Microscope,
  Users,
  BarChart3,
  Shield,
  LogOut,
  ChevronRight,
  AlertTriangle,
  Columns3,
  KanbanSquare,
  CalendarRange,
  FolderOpen,
  FilePlus2,
  ListTodo,
  ExternalLink,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  useAuth,
  ROLE_LABELS,
  ROLE_COLORS,
  type RolePermissions,
} from "@/lib/auth";
import { Marca } from "@/components/Marca";
import { Interruptores } from "@/components/poderes/Poderes";
import { menuConfig, registrarMenuCodigo, tema, paginasPropias, type RolMenu } from "@/lib/configBase";

export interface NavItem {
  label: string;
  icon: React.ElementType;
  href: string;
  permission: keyof RolePermissions;
  /** Otras rutas que cuentan como esta sección (p. ej. Kanban dentro de Materiales). */
  tambien?: string[];
}

// Menú corto: cinco secciones de trabajo diario y dos grupos que se abren
// solo cuando hacen falta (catálogos y equipo).
export const PRINCIPAL: NavItem[] = [
  { label: "Inicio", icon: LayoutDashboard, href: "/", permission: "dashboard" },
  { label: "Por entregar", icon: ListTodo, href: "/por-entregar", permission: "materials" },
  { label: "Mis clientes", icon: FolderOpen, href: "/mis-clientes", permission: "misClientes" },
  { label: "Planeación", icon: CalendarRange, href: "/planeacion", permission: "planeacion" },
  { label: "Materiales", icon: Files, href: "/materials", permission: "materials", tambien: ["/kanban"] },
  { label: "En riesgo", icon: AlertTriangle, href: "/riesgo", permission: "risk" },
  { label: "Reportes", icon: BarChart3, href: "/reports", permission: "reports", tambien: ["/calidad"] },
  { label: "Mis Materiales", icon: Columns3, href: "/portal", permission: "clientPortal" },
];
export const GRUPOS: { titulo: string; icon: React.ElementType; items: NavItem[] }[] = [
  {
    titulo: "Catálogos",
    icon: Tag,
    items: [
      { label: "Clientes", icon: Briefcase, href: "/clients", permission: "clients" },
      { label: "Productos", icon: Tag, href: "/products", permission: "products" },
      { label: "Indicaciones", icon: Microscope, href: "/indications", permission: "indications" },
    ],
  },
  {
    titulo: "Equipo",
    icon: Users,
    items: [
      { label: "Personas", icon: Users, href: "/team", permission: "team" },
      { label: "Roles y accesos", icon: Shield, href: "/roles", permission: "roles" },
    ],
  },
];

// El modo programador (Bloque 8) puede ordenar, renombrar, ocultar por rol y
// agregar enlaces propios al menú principal. Los grupos (Catálogos, Equipo) no cambian.
registrarMenuCodigo(PRINCIPAL.map((i) => i.href));
export type Entrada = { tipo: "codigo"; item: NavItem; etiqueta: string } | { tipo: "enlace"; id: string; etiqueta: string; url: string } | { tipo: "pagina"; id: string; etiqueta: string; href: string };
export function menuPrincipal(can: (p: keyof RolePermissions) => boolean, rol: string | undefined): Entrada[] {
  const r = rol as RolMenu;
  const out: Entrada[] = [];
  for (const cfg of menuConfig()) {
    if (cfg.oculto) continue;
    if (cfg.roles?.length && !cfg.roles.includes(r)) continue;
    if (cfg.propio) {
      if (cfg.url) out.push({ tipo: "enlace", id: cfg.id, etiqueta: cfg.etiqueta || cfg.url, url: cfg.url });
      continue;
    }
    const item = PRINCIPAL.find((i) => i.href === cfg.id);
    if (item && can(item.permission)) out.push({ tipo: "codigo", item, etiqueta: cfg.etiqueta || item.label });
  }
  // Páginas del equipo hechas en el modo programador (Bloque 9) que van en el menú.
  for (const p of paginasPropias()) if (p.enMenu && p.audiencia === "equipo") out.push({ tipo: "pagina", id: p.slug, etiqueta: p.titulo, href: `/p/${p.slug}` });
  return out;
}

export const Sidebar = () => {
  useConfigActiva();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut, can } = useAuth();

  const entradas = menuPrincipal(can, user?.role);
  const t = tema();
  const activo = (item: NavItem) =>
    [item.href, ...(item.tambien ?? [])].some(
      (h) => location.pathname === h || (h !== "/" && location.pathname.startsWith(h)),
    );
  const grupos = GRUPOS.map((g) => ({ ...g, items: g.items.filter((i) => can(i.permission)) })).filter((g) => g.items.length);
  const [abiertos, setAbiertos] = React.useState<Record<string, boolean>>({});

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <aside
      data-tour="menu-interno"
      aria-label="Navegación principal"
      className="hidden h-screen w-64 flex-col md:flex text-white shrink-0 border-r border-white/10 select-none"
      style={{ backgroundColor: t.menuFondo }}
    >
      {/* Logo header: Navy background, official Spark225 white-text logo @ ~150px wide, 20px padding */}
      <div className="flex h-20 items-center px-5 border-b border-white/10">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-90"
        >
          {t.logo ? <img src={t.logo} alt={t.nombre || "Logo"} className="h-8 max-w-[120px] object-contain" /> : <Marca tono="claro" ancho={112} />}
          {t.nombre && <span className="truncate text-sm font-semibold text-white/80">{t.nombre}</span>}
        </Link>
      </div>

      {/* Navigation items: Navy background, white text, active state has left orange accent bar */}
      <ScrollArea className="flex-1 py-5 px-3">
        {/* Acción principal de Paco: crear material, siempre a la vista */}
        {can("misClientes") && (
          <Link
            to="/mis-clientes?nuevo=1"
            className="mb-4 flex items-center justify-center gap-2 rounded-xl bg-[#E37439] px-4 py-3 text-sm font-bold text-white shadow-[0_6px_18px_rgba(227,116,57,0.35)] transition-colors hover:bg-[#C45B24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <FilePlus2 className="h-4 w-4" /> Nuevo material
          </Link>
        )}
        <nav className="space-y-1">
          {entradas.map((en) => {
            if (en.tipo === "pagina") {
              const on = location.pathname === en.href;
              return (
                <Link key={en.id} to={en.href} className={cn("relative group flex items-center gap-3 rounded-[8px] px-3.5 py-2.5 text-sm font-medium transition-colors", on ? "bg-white/10 font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white")}>
                  {on && <span aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#E37439]" />}
                  <FileText className={cn("h-4 w-4 shrink-0", on ? "text-[#E37439]" : "text-white/50 group-hover:text-white")} />
                  <span className="flex-1 truncate">{en.etiqueta}</span>
                </Link>
              );
            }
            if (en.tipo === "enlace")
              return (
                <a key={en.id} href={en.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-[8px] px-3.5 py-2.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white">
                  <ExternalLink className="h-4 w-4 shrink-0 text-white/50 group-hover:text-white" />
                  <span className="flex-1 truncate">{en.etiqueta}</span>
                </a>
              );
            const item = en.item;
            const isActive = activo(item);
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "relative group flex items-center gap-3 rounded-[8px] px-3.5 py-2.5 text-sm font-medium transition-colors",
                  isActive ? "bg-white/10 text-white font-semibold" : "text-white/70 hover:bg-white/5 hover:text-white",
                )}
              >
                {isActive && <span aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#E37439]" />}
                <item.icon className={cn("h-4 w-4 shrink-0 transition-colors", isActive ? "text-[#E37439]" : "text-white/50 group-hover:text-white")} />
                <span className="flex-1 truncate">{en.etiqueta}</span>
                {isActive && <ChevronRight className="h-3.5 w-3.5 text-[#E37439]/80 shrink-0" />}
              </Link>
            );
          })}
          {grupos.map((g) => {
            const dentro = g.items.some(activo);
            const abierto = abiertos[g.titulo] ?? dentro;
            return (
              <div key={g.titulo} className="pt-3">
                <button
                  type="button"
                  onClick={() => setAbiertos((a) => ({ ...a, [g.titulo]: !abierto }))}
                  aria-expanded={abierto}
                  className="flex w-full items-center gap-3 rounded-[8px] px-3.5 py-2 text-xs font-semibold text-[#8894A0] hover:text-white"
                >
                  <g.icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 text-left">{g.titulo}</span>
                  <ChevronRight className={cn("h-3.5 w-3.5 transition-transform", abierto && "rotate-90")} />
                </button>
                {abierto && (
                  <div className="ssam-subir mt-0.5 space-y-0.5 border-l border-white/10 ml-5 pl-2">
                    {g.items.map((item) => {
                      const on = activo(item);
                      return (
                        <Link
                          key={item.href}
                          to={item.href}
                          className={cn(
                            "block rounded-[8px] px-3 py-1.5 text-[13px] transition-colors",
                            on ? "bg-white/10 font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
                          )}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </ScrollArea>

      {/* User profile section */}
      {user && (
        <div className="border-t border-white/10 p-3.5 bg-black/20">
          {/* Poderes (aparte del rol): solo aparecen si la persona los tiene */}
          <div className="mb-2 empty:hidden" data-tour="poderes"><Interruptores /></div>
          <div className="flex items-center gap-3 rounded-[8px] bg-white/5 p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E37439] font-bold text-white text-xs">
              {user.avatar}
            </div>
            <div className="flex-1 min-w-0">
              <p className="truncate text-xs font-semibold text-white leading-tight">
                {user.name}
              </p>
              <Badge
                className={cn(
                  "mt-1 text-[10px] font-semibold px-1.5 py-0 border-0 h-4 inline-flex items-center",
                  ROLE_COLORS[user.role],
                )}
              >
                {ROLE_LABELS[user.role]}
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              title="Cerrar sesión"
              className="h-8 w-8 shrink-0 text-[#8894A0] hover:text-white hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </aside>
  );
};
