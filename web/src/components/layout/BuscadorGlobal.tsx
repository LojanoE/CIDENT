import type { Paciente } from "@cident/shared";
import { CalendarPlus, Search, UserPlus, type LucideIcon } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import type { Sesion } from "../../app/AuthProvider";
import { buscarPacientes } from "../../features/pacientes/buscarPacientes";
import { cn } from "../../lib/cn";
import { useSuperposicion } from "../ui/useSuperposicion";
import { itemsNavegacion } from "./navegacion";

interface Opcion {
  id: string;
  grupo: "Pacientes" | "Acciones" | "Ir a";
  titulo: string;
  detalle?: string;
  to: string;
  icon?: LucideIcon;
}

interface BuscadorGlobalProps {
  open: boolean;
  onClose: () => void;
  /** `null` mientras no se haya abierto nunca: la lista de pacientes se carga recién entonces. */
  pacientes: Paciente[] | null;
  rol: Sesion["rol"] | undefined;
}

const ACCIONES: Opcion[] = [
  { id: "a-cita", grupo: "Acciones", titulo: "Nueva cita", to: "/agenda", icon: CalendarPlus },
  { id: "a-paciente", grupo: "Acciones", titulo: "Nuevo paciente", to: "/pacientes/nuevo", icon: UserPlus },
];

/** Paleta de comandos (Ctrl/Cmd+K): salta a un paciente, a una acción rápida o a una sección. */
export function BuscadorGlobal({ open, onClose, pacientes, rol }: BuscadorGlobalProps) {
  const navigate = useNavigate();
  const panel = useRef<HTMLDivElement>(null);
  const idLista = useId();
  const [texto, setTexto] = useState("");
  const [activa, setActiva] = useState(0);
  const onKeyDownPanel = useSuperposicion(open, onClose, panel);

  useEffect(() => {
    if (open) {
      setTexto("");
      setActiva(0);
    }
  }, [open]);

  const opciones = useMemo<Opcion[]>(() => {
    const q = texto.trim().toLowerCase();
    const secciones: Opcion[] = itemsNavegacion(rol).map((i) => ({
      id: `n-${i.to}`,
      grupo: "Ir a",
      titulo: i.label,
      to: i.to,
      icon: i.icon,
    }));
    const coincide = (o: Opcion) => !q || o.titulo.toLowerCase().includes(q);
    const delPaciente: Opcion[] = buscarPacientes(pacientes ?? [], texto).map((p) => ({
      id: `p-${p.patientId}`,
      grupo: "Pacientes",
      titulo: `${p.apellidos} ${p.nombres}`,
      detalle: p.cedula,
      to: `/pacientes/${p.patientId}`,
    }));
    return [...delPaciente, ...ACCIONES.filter(coincide), ...secciones.filter(coincide)];
  }, [texto, pacientes, rol]);

  const indice = Math.min(activa, Math.max(0, opciones.length - 1));

  useEffect(() => {
    document.getElementById(`${idLista}-${indice}`)?.scrollIntoView({ block: "nearest" });
  }, [indice, idLista]);

  if (!open) return null;

  const ir = (o: Opcion | undefined) => {
    if (!o) return;
    onClose();
    navigate(o.to);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiva((indice + 1) % Math.max(1, opciones.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiva((indice - 1 + opciones.length) % Math.max(1, opciones.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      ir(opciones[indice]);
    }
  };

  const cargando = pacientes === null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-3 pt-[10vh] md:pt-[15vh]">
      <div aria-hidden className="absolute inset-0 bg-scrim/40" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Búsqueda"
        tabIndex={-1}
        onKeyDown={onKeyDownPanel}
        className="relative flex max-h-[70vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sheet outline-none"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search aria-hidden className="h-5 w-5 shrink-0 text-ink-soft" />
          <input
            data-autofocus
            role="combobox"
            aria-expanded
            aria-controls={idLista}
            aria-activedescendant={opciones.length > 0 ? `${idLista}-${indice}` : undefined}
            aria-label="Buscar paciente, acción o sección"
            autoComplete="off"
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setActiva(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Buscar paciente por nombre o cédula…"
            className="min-h-14 w-full bg-transparent text-base text-ink outline-none placeholder:text-ink-soft"
          />
          <kbd className="hidden rounded-md border border-line px-1.5 py-0.5 font-mono text-xs text-ink-soft md:block">Esc</kbd>
        </div>

        <ul id={idLista} role="listbox" aria-label="Resultados" className="overflow-y-auto p-2">
          {opciones.map((o, i) => {
            const Icono = o.icon;
            const nuevoGrupo = i === 0 || opciones[i - 1]!.grupo !== o.grupo;
            return (
              <li key={o.id} role="presentation">
                {nuevoGrupo && <p className="px-3 pb-1 pt-2 text-xs font-semibold text-ink-soft">{o.grupo}</p>}
                <div
                  id={`${idLista}-${i}`}
                  role="option"
                  aria-selected={i === indice}
                  onMouseMove={() => setActiva(i)}
                  onClick={() => ir(o)}
                  className={cn(
                    "flex min-h-touch cursor-pointer items-center gap-3 rounded-xl px-3 text-sm",
                    i === indice ? "bg-accent-wash text-accent" : "text-ink",
                  )}
                >
                  {Icono ? (
                    <Icono aria-hidden className="h-4 w-4 shrink-0" />
                  ) : (
                    <span
                      aria-hidden
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-wash text-xs font-semibold text-accent"
                    >
                      {o.titulo.slice(0, 1)}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate font-medium">{o.titulo}</span>
                  {o.detalle && <span className="shrink-0 font-mono text-13 text-ink-soft">{o.detalle}</span>}
                </div>
              </li>
            );
          })}
          {opciones.length === 0 && (
            <li role="presentation" className="px-3 py-6 text-center text-sm text-ink-soft">
              {cargando && texto.trim() ? "Cargando pacientes…" : "Sin resultados."}
            </li>
          )}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
