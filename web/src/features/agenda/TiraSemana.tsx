import { diaDe, diasDeLaSemana, ocupaFranja, type Cita } from "@cident/shared";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { cn } from "../../lib/cn";
import { etiquetaDiaCorta } from "./fechas";

const INICIALES = ["L", "M", "X", "J", "V", "S", "D"];

interface TiraSemanaProps {
  /** Día seleccionado; la tira muestra su semana. */
  dia: string;
  hoy: string;
  /** Citas de la semana (ya filtradas por profesional). */
  citas: Cita[];
  onElegir: (dia: string) => void;
  /** -1 / +1 semana. */
  onSemana: (delta: -1 | 1) => void;
}

/** Siete días de la semana con puntos de ocupación, para moverse por la semana desde el móvil. */
export function TiraSemana({ dia, hoy, citas, onElegir, onSemana }: TiraSemanaProps) {
  const dias = useMemo(() => diasDeLaSemana(dia), [dia]);
  const conteo = useMemo(() => {
    const mapa = new Map<string, number>(dias.map((d) => [d, 0]));
    for (const c of citas) {
      const d = diaDe(c.inicio);
      if (ocupaFranja(c.estado) && mapa.has(d)) mapa.set(d, (mapa.get(d) ?? 0) + 1);
    }
    return mapa;
  }, [dias, citas]);

  return (
    <div className="flex items-center gap-1 rounded-2xl border border-line bg-surface p-1 shadow-card">
      <button
        type="button"
        aria-label="Semana anterior"
        onClick={() => onSemana(-1)}
        className="flex min-h-touch min-w-9 items-center justify-center rounded-full text-ink-soft hover:bg-accent-wash"
      >
        <ChevronLeft aria-hidden className="h-4 w-4" />
      </button>
      <ol className="grid flex-1 grid-cols-7 gap-0.5">
        {dias.map((d, i) => {
          const n = conteo.get(d) ?? 0;
          const elegido = d === dia;
          return (
            <li key={d}>
              <button
                type="button"
                onClick={() => onElegir(d)}
                aria-pressed={elegido}
                aria-current={d === hoy ? "date" : undefined}
                aria-label={`${etiquetaDiaCorta(d)}, ${n === 1 ? "1 cita" : `${n} citas`}`}
                className={cn(
                  "flex min-h-touch w-full flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition-colors",
                  elegido ? "bg-accent text-accent-ink" : "hover:bg-accent-wash",
                  !elegido && d === hoy && "text-accent",
                )}
              >
                <span className="text-[11px] font-medium opacity-80">{INICIALES[i]}</span>
                <span className="text-sm font-semibold">{Number(d.slice(8, 10))}</span>
                <span aria-hidden className="flex h-1.5 gap-0.5">
                  {Array.from({ length: Math.min(3, n) }, (_, k) => (
                    <span key={k} className={cn("h-1.5 w-1.5 rounded-full", elegido ? "bg-accent-ink" : "bg-accent")} />
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        aria-label="Semana siguiente"
        onClick={() => onSemana(1)}
        className="flex min-h-touch min-w-9 items-center justify-center rounded-full text-ink-soft hover:bg-accent-wash"
      >
        <ChevronRight aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}
