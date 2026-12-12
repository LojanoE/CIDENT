import { horaDe, type Cita } from "@cident/shared";
import { CheckCircle2, MessageCircleCheck } from "lucide-react";
import { cn } from "../../lib/cn";
import { ETIQUETA_ESTADO } from "./estados";

interface BloqueCitaProps {
  cita: Cita;
  top: number;
  height: number;
  carril: number;
  carriles: number;
  /** Color del profesional (franja izquierda). */
  color?: string;
  /** Muestra el nombre del profesional cuando el bloque es alto. */
  mostrarProfesional?: boolean;
  compacto?: boolean;
  onAbrir: (cita: Cita) => void;
}

/** Cita como bloque posicionado dentro de una columna de la cuadrícula. */
export function BloqueCita({
  cita,
  top,
  height,
  carril,
  carriles,
  color,
  mostrarProfesional,
  compacto,
  onAbrir,
}: BloqueCitaProps) {
  return (
    <button
      type="button"
      onClick={() => onAbrir(cita)}
      title={`${cita.pacienteNombre} · ${cita.profesionalNombre} · ${ETIQUETA_ESTADO[cita.estado]}`}
      className={cn(
        "absolute overflow-hidden rounded-md border border-l-4 text-left leading-tight transition-colors",
        compacto ? "p-1 text-xs" : "p-1.5 text-13",
        cita.estado === "atendida" && "border-ok/40 bg-ok/10 text-ok",
        cita.estado === "confirmada" && "border-accent/40 bg-accent-wash text-accent",
        cita.estado === "pendiente" && "border-warn/40 bg-warn/10 text-warn",
      )}
      style={{
        top,
        height,
        left: `calc(${(carril / carriles) * 100}% + 2px)`,
        width: `calc(${100 / carriles}% - 4px)`,
        borderLeftColor: color,
      }}
    >
      <span className="block font-mono">
        {horaDe(cita.inicio)}
        {!compacto && `–${horaDe(cita.fin)}`}
      </span>
      <span className="flex items-center gap-1 font-medium">
        <span className="truncate">{cita.pacienteNombre}</span>
        {cita.confirmadaPorPacienteAt && (
          <CheckCircle2 aria-label="Confirmada por el paciente" className="h-3.5 w-3.5 shrink-0" />
        )}
        {cita.recordatorioEnviadoAt && (
          <MessageCircleCheck aria-label="Recordatorio enviado" className="h-3.5 w-3.5 shrink-0" />
        )}
      </span>
      {height > 48 && mostrarProfesional && <span className="block truncate opacity-80">{cita.profesionalNombre}</span>}
      {height > 64 && cita.motivo && <span className="block truncate opacity-80">{cita.motivo}</span>}
    </button>
  );
}
