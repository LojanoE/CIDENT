import { LogOut, Monitor, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun } from "lucide-react";
import { NavLink } from "react-router-dom";
import type { Sesion } from "../../app/AuthProvider";
import { cn } from "../../lib/cn";
import { ETIQUETA_TEMA, useTema } from "../../lib/useTema";
import { etiquetaRol, itemsNavegacion } from "./navegacion";

interface SidebarNavProps {
  rol: Sesion["rol"] | undefined;
  nombreCentro: string | null;
  logoUrl: string;
  colapsado: boolean;
  onAlternar: () => void;
  onBuscar: () => void;
  onLogout: () => void;
}

/** Navegación lateral de escritorio (md+). Colapsable a solo iconos. */
export function SidebarNav({ rol, nombreCentro, logoUrl, colapsado, onAlternar, onBuscar, onLogout }: SidebarNavProps) {
  const items = itemsNavegacion(rol);
  const etiqueta = colapsado ? "sr-only" : "truncate";
  const { tema, ciclar } = useTema();
  const IconoTema = tema === "oscuro" ? Moon : tema === "claro" ? Sun : Monitor;

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-surface md:flex",
        colapsado ? "w-16" : "w-60",
      )}
    >
      <div className={cn("flex min-h-16 items-center gap-3 border-b border-line px-3", colapsado && "justify-center")}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-wash">
          <img src={logoUrl} alt="Logo del centro" className="h-7 w-7 object-contain" />
        </span>
        {!colapsado && (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight" title={nombreCentro ?? undefined}>
              {nombreCentro ?? " "}
            </p>
            <p className="truncate text-xs text-ink-soft">{etiquetaRol(rol)}</p>
          </div>
        )}
      </div>

      <div className="px-2 pt-2">
        <button
          type="button"
          onClick={onBuscar}
          title={colapsado ? "Buscar (Ctrl K)" : undefined}
          aria-label="Buscar"
          className={cn(
            "flex min-h-touch w-full items-center gap-3 rounded-full border border-line bg-bg px-4 text-sm text-ink-soft hover:border-input hover:text-ink",
            colapsado && "justify-center px-0",
          )}
        >
          <Search aria-hidden className="h-4 w-4 shrink-0" />
          {!colapsado && (
            <>
              <span className="flex-1 text-left">Buscar…</span>
              <kbd className="rounded-md border border-line bg-surface px-1.5 font-mono text-xs">Ctrl K</kbd>
            </>
          )}
        </button>
      </div>

      <nav aria-label="Principal" className="flex-1 overflow-y-auto p-2">
        <ul className="space-y-1">
          {items.map(({ to, label, icon: Icono, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                title={colapsado ? label : undefined}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-touch items-center gap-3 rounded-full px-4 text-sm font-semibold transition-colors",
                    colapsado && "justify-center px-0",
                    isActive ? "bg-accent-wash text-accent" : "text-ink-soft hover:bg-bg hover:text-ink",
                  )
                }
              >
                <Icono aria-hidden className="h-5 w-5 shrink-0" />
                <span className={etiqueta}>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-1 border-t border-line p-2">
        <button
          type="button"
          onClick={onLogout}
          title={colapsado ? "Cerrar sesión" : undefined}
          className={cn(
            "flex min-h-touch w-full items-center gap-3 rounded-md px-3 text-sm font-medium text-ink-soft hover:bg-bg hover:text-ink",
            colapsado && "justify-center px-0",
          )}
        >
          <LogOut aria-hidden className="h-5 w-5 shrink-0" />
          <span className={etiqueta}>Cerrar sesión</span>
        </button>
        <button
          type="button"
          onClick={ciclar}
          title={ETIQUETA_TEMA[tema]}
          className={cn(
            "flex min-h-touch w-full items-center gap-3 rounded-md px-3 text-sm font-medium text-ink-soft hover:bg-bg hover:text-ink",
            colapsado && "justify-center px-0",
          )}
        >
          <IconoTema aria-hidden className="h-5 w-5 shrink-0" />
          <span className={etiqueta}>{ETIQUETA_TEMA[tema]}</span>
        </button>
        <button
          type="button"
          onClick={onAlternar}
          aria-expanded={!colapsado}
          title={colapsado ? "Expandir menú" : undefined}
          className={cn(
            "flex min-h-touch w-full items-center gap-3 rounded-md px-3 text-sm text-ink-soft hover:bg-bg hover:text-ink",
            colapsado && "justify-center px-0",
          )}
        >
          {colapsado ? (
            <PanelLeftOpen aria-hidden className="h-5 w-5 shrink-0" />
          ) : (
            <PanelLeftClose aria-hidden className="h-5 w-5 shrink-0" />
          )}
          <span className={etiqueta}>{colapsado ? "Expandir menú" : "Contraer menú"}</span>
        </button>
        {!colapsado && (
          <p className="flex items-center gap-1.5 px-3 pb-1 pt-2 text-[11px] text-ink-soft">
            <img src="/luna-dental-logo.svg" alt="" aria-hidden className="h-3 w-3" />
            con Luna-Dental
          </p>
        )}
      </div>
    </aside>
  );
}
