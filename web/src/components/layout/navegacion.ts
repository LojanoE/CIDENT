import { Building2, CalendarDays, Home, PenLine, ScrollText, Settings, ShieldCheck, Users, Wallet, type LucideIcon } from "lucide-react";
import type { Sesion } from "../../app/AuthProvider";

export interface ItemNavegacion {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Coincidencia exacta: evita que «Inicio» o «Administración» queden activos en sus rutas hijas. */
  end?: boolean;
  /** Fuera de la barra inferior móvil, que ya está llena; en móvil se llega desde la pantalla de administración. */
  soloEscritorio?: boolean;
}

/** Única fuente de la navegación: la consumen el sidebar de escritorio y la barra inferior móvil. */
export function itemsNavegacion(rol: Sesion["rol"] | undefined): ItemNavegacion[] {
  // Luna-Dental no atiende pacientes: gestiona centros y sus usuarios.
  if (rol === "plataforma") {
    return [
      { to: "/plataforma", label: "Centros", icon: Building2 },
      { to: "/admin", label: "Usuarios", icon: ShieldCheck, end: true },
      { to: "/pacientes", label: "Pacientes", icon: Users },
    ];
  }
  const base: ItemNavegacion[] = [
    { to: "/", label: "Inicio", icon: Home, end: true },
    { to: "/agenda", label: "Agenda", icon: CalendarDays },
    { to: "/pacientes", label: "Pacientes", icon: Users },
    { to: "/contabilidad", label: "Contabilidad", icon: Wallet },
    { to: "/mi-firma", label: "Mi firma", icon: PenLine },
    { to: "/configuracion", label: "Configuración", icon: Settings },
  ];
  if (rol === "admin") {
    base.push(
      { to: "/admin", label: "Administración", icon: ShieldCheck, end: true },
      { to: "/admin/auditoria", label: "Auditoría", icon: ScrollText, soloEscritorio: true },
    );
  }
  return base;
}

export function etiquetaRol(rol: Sesion["rol"] | undefined): string {
  if (rol === "plataforma") return "Luna-Dental";
  if (rol === "admin") return "Administrador";
  if (rol === "profesional") return "Profesional";
  return "";
}
