import { HORARIO_POR_DEFECTO, esDiaHabil, ocupaFranja, type Cita, type HorarioAtencion, type Usuario } from "@cident/shared";
import { useMemo } from "react";
import { EmptyState } from "../../components/ui";
import { cn } from "../../lib/cn";
import { BloqueCita } from "./BloqueCita";
import { PX_POR_MIN, aHora, geometriaCita, limitesRejilla, repartirEnCarriles, type Posicionada } from "./rejilla";
import { TarjetaCita } from "./TarjetaCita";

interface VistaDiaProps {
  dia: string;
  citas: Cita[];
  profesionales: Usuario[];
  horario?: HorarioAtencion;
  colores: Map<string, string>;
  onNueva: (hora: string, profesionalUid: string) => void;
  onAbrir: (cita: Cita) => void;
}

/** Cuadrícula de escritorio: una columna por profesional, eje horario a la izquierda. */
export function VistaDia({ dia, citas, profesionales, horario = HORARIO_POR_DEFECTO, colores, onNueva, onAbrir }: VistaDiaProps) {
  const { desde, hasta } = useMemo(() => limitesRejilla(citas, horario), [citas, horario]);

  const franjaMin = horario.franjaMin;
  const franjas = useMemo(() => {
    const lista: number[] = [];
    for (let m = desde; m < hasta; m += franjaMin) lista.push(m);
    return lista;
  }, [desde, hasta, franjaMin]);

  const porProfesional = useMemo(() => {
    const mapa = new Map<string, Posicionada[]>();
    for (const p of profesionales) {
      mapa.set(
        p.uid,
        repartirEnCarriles(citas.filter((c) => c.profesionalUid === p.uid && ocupaFranja(c.estado))),
      );
    }
    return mapa;
  }, [citas, profesionales]);

  const liberadas = citas.filter((c) => !ocupaFranja(c.estado));
  const habil = esDiaHabil(dia, horario);
  const alto = (hasta - desde) * PX_POR_MIN;

  return (
    <div className="space-y-4">
      {!habil && (
        <p className="rounded-md border border-line bg-surface px-3 py-2 text-13 text-ink-soft">
          Este día no es laborable en el horario del centro. Aun así puedes agendar una cita.
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-line bg-surface shadow-card">
        <div
          className="grid min-w-max"
          style={{ gridTemplateColumns: `4rem repeat(${profesionales.length}, minmax(13rem, 1fr))` }}
        >
          <div className="sticky left-0 z-10 border-b border-line bg-surface" />
          {profesionales.map((p) => (
            <div key={p.uid} className="flex items-center gap-2 border-b border-l border-line px-3 py-2 text-sm font-medium">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colores.get(p.uid) }} />
              {p.nombreCompleto}
            </div>
          ))}

          {/* Eje horario */}
          <div className="sticky left-0 z-10 bg-surface" style={{ height: alto }}>
            {franjas.map((m) => (
              <div
                key={m}
                className="border-t border-line pr-2 text-right font-mono text-xs text-ink-soft first:border-t-0"
                style={{ height: franjaMin * PX_POR_MIN }}
              >
                {m % 60 === 0 ? aHora(m) : ""}
              </div>
            ))}
          </div>

          {profesionales.map((p) => (
            <div key={p.uid} className="relative border-l border-line" style={{ height: alto }}>
              {franjas.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-label={`Agendar con ${p.nombreCompleto} a las ${aHora(m)}`}
                  onClick={() => onNueva(aHora(m), p.uid)}
                  className={cn(
                    "block w-full border-t border-line hover:bg-accent-wash focus-visible:relative focus-visible:z-10",
                    !habil && "bg-bg",
                  )}
                  style={{ height: franjaMin * PX_POR_MIN }}
                />
              ))}
              {(porProfesional.get(p.uid) ?? []).map(({ cita, carril, carriles }) => (
                <BloqueCita
                  key={cita.appointmentId}
                  cita={cita}
                  carril={carril}
                  carriles={carriles}
                  color={colores.get(p.uid)}
                  onAbrir={onAbrir}
                  {...geometriaCita(cita, desde)}
                />
              ))}
            </div>
          ))}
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

interface ListaDiaProps {
  dia: string;
  citas: Cita[];
  /** Con más de un profesional visible se indica de quién es cada cita. */
  mostrarProfesional: boolean;
  onNueva: () => void;
  onAbrir: (cita: Cita) => void;
}

/** Línea de tiempo vertical para móvil: un día, citas ordenadas por hora. */
export function ListaDia({ dia, citas, mostrarProfesional, onNueva, onAbrir }: ListaDiaProps) {
  if (citas.length === 0) {
    return (
      <EmptyState
        title="Sin citas este día"
        description={`No hay nada agendado para el ${dia}.`}
        action={
          <button
            type="button"
            onClick={onNueva}
            className="min-h-touch rounded-md bg-accent px-4 text-sm font-medium text-accent-ink"
          >
            Agendar cita
          </button>
        }
      />
    );
  }
  return (
    <ol className="space-y-2">
      {citas.map((c) => (
        <li key={c.appointmentId}>
          <TarjetaCita cita={c} onClick={onAbrir} mostrarProfesional={mostrarProfesional} />
        </li>
      ))}
    </ol>
  );
}
