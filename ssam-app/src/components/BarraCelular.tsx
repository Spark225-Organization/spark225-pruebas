// Menú de abajo en el celular para internos (Bloque 1, 1 dic 2026). Las 4
// primeras secciones del menú van en la barra; el resto, los poderes y la
// sesión, en «Más». Sigue las mismas reglas de permisos que el menú lateral.
import { useConfigActiva } from "@/lib/config";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { MoreHorizontal, LogOut, FilePlus2, X, ExternalLink, FileText } from "lucide-react";
import { GRUPOS, menuPrincipal, type NavItem } from "@/components/Sidebar";
import { tema } from "@/lib/configBase";
import { Interruptores } from "@/components/poderes/Poderes";
import { useAuth, ROLE_LABELS } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function BarraCelular() {
  useConfigActiva();
  const { user, can, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mas, setMas] = useState(false);
  if (!user) return null;

  // Sigue el menú del modo programador (Bloque 8): orden, nombres, roles y enlaces propios.
  const entradas = menuPrincipal(can, user.role);
  const todos = [...entradas.flatMap((e) => (e.tipo === "codigo" ? [{ ...e.item, label: e.etiqueta }] : [])), ...GRUPOS.flatMap((g) => g.items).filter((i) => can(i.permission))];
  const enlaces = entradas.flatMap((e) => (e.tipo === "enlace" ? [e] : []));
  const paginas = entradas.flatMap((e) => (e.tipo === "pagina" ? [e] : []));
  const barra = todos.slice(0, 4);
  const resto = todos.slice(4);
  const activo = (i: NavItem) => [i.href, ...(i.tambien ?? [])].some((h) => pathname === h || (h !== "/" && pathname.startsWith(h)));
  const masActivo = resto.some(activo) || pathname.startsWith("/admin") || pathname.startsWith("/programador");

  return (
    <>
      <nav aria-label="Navegación" style={{ backgroundColor: tema().menuFondo }} className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/10 pb-[env(safe-area-inset-bottom)] md:hidden">
        {barra.map((i) => {
          const on = activo(i);
          return (
            <Link key={i.href} to={i.href} className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold", on ? "text-white" : "text-[#8894A0]")}>
              <i.icon className={cn("h-5 w-5", on && "text-[#E37439]")} />
              <span className="max-w-full truncate px-1">{i.label}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setMas(true)} aria-expanded={mas} className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold", masActivo ? "text-white" : "text-[#8894A0]")}>
          <MoreHorizontal className={cn("h-5 w-5", masActivo && "text-[#E37439]")} />
          Más
        </button>
      </nav>

      {mas && (
        <div className="fixed inset-0 z-50 flex items-end bg-[#0E1E2A]/45 md:hidden" onClick={() => setMas(false)}>
          <div role="dialog" aria-label="Más opciones" onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white pb-[calc(env(safe-area-inset-bottom)+12px)] text-[#0E1E2A] shadow-2xl">
            <div className="flex items-center gap-3 border-b border-[#E3E6EA] px-5 py-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E37439] text-xs font-bold text-white">{user.avatar}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{user.name}</p>
                <p className="text-[11px] text-[#7A8590]">{ROLE_LABELS[user.role]}</p>
              </div>
              <button type="button" onClick={() => setMas(false)} aria-label="Cerrar" className="rounded-full p-2 text-[#4E5964] hover:bg-[#F3F4F6]"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-4 px-3 py-3">
              {can("misClientes") && (
                <Link to="/mis-clientes?nuevo=1" onClick={() => setMas(false)} className="flex items-center justify-center gap-2 rounded-xl bg-[#E37439] px-4 py-3 text-sm font-bold text-white">
                  <FilePlus2 className="h-4 w-4" /> Nuevo material
                </Link>
              )}
              {resto.length > 0 && (
                <ul>
                  {resto.map((i) => (
                    <li key={i.href}>
                      <Link to={i.href} onClick={() => setMas(false)} className={cn("flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-sm font-medium", activo(i) ? "bg-[#F3F4F6] font-semibold" : "hover:bg-[#F8F9FA]")}>
                        <i.icon className={cn("h-4 w-4", activo(i) ? "text-[#E37439]" : "text-[#4E5964]")} /> {i.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {paginas.length > 0 && (
                <ul className="border-t border-[#E3E6EA] pt-3">
                  {paginas.map((e) => (
                    <li key={e.id}>
                      <Link to={e.href} onClick={() => setMas(false)} className="flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-sm font-medium hover:bg-[#F8F9FA]">
                        <FileText className="h-4 w-4 text-[#4E5964]" /> {e.etiqueta}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {enlaces.length > 0 && (
                <ul className="border-t border-[#E3E6EA] pt-3">
                  {enlaces.map((e) => (
                    <li key={e.id}>
                      <a href={e.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-sm font-medium hover:bg-[#F8F9FA]">
                        <ExternalLink className="h-4 w-4 text-[#4E5964]" /> {e.etiqueta}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <div className="empty:hidden border-t border-[#E3E6EA] pt-3"><Interruptores tono="claro" alElegir={() => setMas(false)} /></div>
              <button
                type="button"
                onClick={async () => { setMas(false); await signOut(); navigate("/login"); }}
                className="flex w-full items-center gap-3 rounded-[8px] border-t border-[#E3E6EA] px-3 py-3 text-sm font-medium text-[#4E5964]"
              >
                <LogOut className="h-4 w-4" /> Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
