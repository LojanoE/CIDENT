import { HORARIO_POR_DEFECTO, diaDe, esDiaHabil, ocupaFranja, type Cita, type HorarioAtencion } from "@cident/shared";
import { useEffect, useMemo, useState } from "react";
import { cn } from "../../lib/cn";
import { BloqueCita } from "./BloqueCita";
import { PX_POR_MIN, aHora, geometriaCita, limitesRejilla, ocupacionDelDia, repartirEnCarriles } from "./rejilla";
import { TarjetaCita } from "./TarjetaCita";
import { etiquetaDiaCorta } from "./fechas";

interface VistaSemanaProps {
  /** Días a mostrar, en orden (7 para la semana, 3 en el móvil). */
  dias: string[];
  hoy: string;
  citas: Cita[];
  horario?: HorarioAtencion;
  colores: Map<string, string>;
  /** Indica de quién es cada cita cuando se ven varios profesionales a la vez. */
  mostrarProfesional: boolean;
  /** Versión angosta para el móvil. */
  compacta?: boolean;
  onNueva: (dia: string, hora: string) => void;
  onAbrir: (cita: Cita) => void;
  onIrADia: (dia: string) => void;
}

/** Hora actual en minutos, refrescada cada minuto (para la línea de «ahora»). */
function useAhoraEnMinutos(activo: boolean): number {
  const leer = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
  const [minutos, setMinutos] = useState(leer);
  useEffect(() => {
    if (!activo) return;
    const id = window.setInterval(() => setMinutos(leer()), 60_000);
    return () => window.clearInterval(id);
  }, [activo]);
  return minutos;
}

/** Cuadrícula horaria de varios días: eje de horas a la izquierda y todos los profesionales en cada columna. */
export function VistaSemana({
  dias,
  hoy,
  citas,
  horario = HORARIO_POR_DEFECTO,
  colores,
  mostrarProfesional,
  compacta = false,
  onNueva,
  onAbrir,
  onIrADia,
}: VistaSemanaProps) {
  const { desde, hasta } = useMemo(() => limitesRejilla(citas, horario), [citas, horario]);
  const franjaMin = horario.franjaMin;
  const franjas = useMemo(() => {
    const lista: number[] = [];
    for (let m = desde; m < hasta; m += franjaMin) lista.push(m);
    return lista;
  }, [desde, hasta, franjaMin]);

  const porDia = useMemo(() => {
    const mapa = new Map<string, Cita[]>(dias.map((d) => [d, []]));
    for (const c of citas) mapa.get(diaDe(c.inicio))?.push(c);
    return mapa;
  }, [dias, citas]);

  const liberadas = citas.filter((c) => !ocupaFranja(c.estado) && dias.includes(diaDe(c.inicio)));
  const alto = (hasta - desde) * PX_POR_MIN;
  const hayHoy = dias.includes(hoy);
  const ahora = useAhoraEnMinutos(hayHoy);
  const lineaAhora = hayHoy && ahora >= desde && ahora <= hasta ? (ahora - desde) * PX_POR_MIN : null;

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-suave">
        <div
          className="grid min-w-full"
          style={{
            gridTemplateColumns: `${compacta ? "2.75rem" : "4rem"} repeat(${dias.length}, minmax(${compacta ? "6.5rem" : "9rem"}, 1fr))`,
            minWidth: compacta ? undefined : "max-content",
          }}
        >
          <div className="sticky left-0 z-20 border-b border-line bg-surface" />
          {dias.map((d) => {
            const activas = (porDia.get(d) ?? []).filter((c) => ocupaFranja(c.estado));
            const ocupacion = ocupacionDelDia(activas, desde, hasta);
            return (
              <div key={d} className="border-b border-l border-line">
                <button
                  type="button"
                  onClick={() => onIrADia(d)}
                  aria-label={`Ver el ${etiquetaDiaCorta(d)}`}
                  className={cn(
                    "flex min-h-touch w-full flex-col justify-center px-2 py-1.5 text-left text-13 font-semibold hover:bg-accent-wash",
                    d === hoy && "text-accent",
                  )}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span className="truncate first-letter:uppercase">{etiquetaDiaCorta(d)}</span>
                    {activas.length > 0 && (
                      <span className="font-mono text-xs font-medium text-ink-soft">{activas.length}</span>
                    )}
                  </span>
                  <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-line">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.round(ocupacion * 100)}%` }} />
                  </span>
                </button>
              </div>
            );
          })}

          {/* Eje horario */}
          <div className="sticky left-0 z-10 bg-surface" style={{ height: alto }}>
            {franjas.map((m) => (
              <div
                key={m}
                className="border-t border-line pr-1.5 text-right font-mono text-xs text-ink-soft first:border-t-0"
                style={{ height: franjaMin * PX_POR_MIN }}
              >
                {m % 60 === 0 ? aHora(m) : ""}
              </div>
            ))}
          </div>

          {dias.map((d) => {
            const habil = esDiaHabil(d, horario);
            const activas = (porDia.get(d) ?? []).filter((c) => ocupaFranja(c.estado));
            return (
              <div
                key={d}
                className={cn("relative border-l border-line", d === hoy && "bg-accent-wash/30")}
                style={{ height: alto }}
              >
                {franjas.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-label={`Agendar el ${etiquetaDiaCorta(d)} a las ${aHora(m)}`}
                    onClick={() => onNueva(d, aHora(m))}
                    className={cn(
                      "block w-full border-t border-line hover:bg-accent-wash focus-visible:relative focus-visible:z-10",
                      !habil && "bg-bg",
                    )}
                    style={{ height: franjaMin * PX_POR_MIN }}
                  />
                ))}
                {repartirEnCarriles(activas).map(({ cita, carril, carriles }) => (
                  <BloqueCita
                    key={cita.appointmentId}
                    cita={cita}
                    carril={carril}
                    carriles={carriles}
                    color={colores.get(cita.profesionalUid)}
                    mostrarProfesional={mostrarProfesional}
                    compacto={compacta}
                    onAbrir={onAbrir}
                    {...geometriaCita(cita, desde)}
                  />
                ))}
                {d === hoy && lineaAhora !== null && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                    style={{ top: lineaAhora }}
                  >
                    <span className="-ml-1 h-2 w-2 rounded-full bg-danger" />
                    <span className="h-px flex-1 bg-danger" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {liberadas.length > 0 && (
        <section aria-label="Canceladas y ausentes">
          <h2 className="mb-2 text-13 font-medium text-ink-soft">Canceladas y ausentes ({liberadas.length})</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {liberadas.map((c) => (
              <li key={c.appointmentId}>
                <TarjetaCita cita={c} onClick={onAbrir} mostrarProfesional />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
