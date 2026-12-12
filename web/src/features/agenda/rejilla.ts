import { HORARIO_POR_DEFECTO, diaDe, horaDe, type Cita, type HorarioAtencion } from "@cident/shared";

/** Alto, en px, de un minuto de agenda en las cuadrículas de día y de semana. */
export const PX_POR_MIN = 1.2;
export const ALTO_MIN_CITA = 22;

export function aMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function aHora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export interface Posicionada {
  cita: Cita;
  carril: number;
  carriles: number;
}

/**
 * Reparte en carriles las citas de una columna que se pisan entre sí (el
 * solapamiento se advierte pero se permite), para que ninguna quede tapada.
 */
export function repartirEnCarriles(citas: Cita[]): Posicionada[] {
  const ordenadas = [...citas].sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0));
  const resultado: Posicionada[] = [];
  let grupo: Posicionada[] = [];
  let finGrupo = "";
  let finPorCarril: string[] = [];

  const cerrarGrupo = () => {
    for (const p of grupo) p.carriles = finPorCarril.length;
    resultado.push(...grupo);
    grupo = [];
    finPorCarril = [];
    finGrupo = "";
  };

  for (const cita of ordenadas) {
    if (grupo.length > 0 && cita.inicio >= finGrupo) cerrarGrupo();
    let carril = finPorCarril.findIndex((fin) => fin <= cita.inicio);
    if (carril === -1) carril = finPorCarril.length;
    finPorCarril[carril] = cita.fin;
    if (cita.fin > finGrupo) finGrupo = cita.fin;
    grupo.push({ cita, carril, carriles: 1 });
  }
  cerrarGrupo();
  return resultado;
}

/** Minuto (del día de su inicio) en que termina la cita; si cruza medianoche, el final del día. */
export function finEnMinutos(cita: Cita): number {
  return diaDe(cita.fin) === diaDe(cita.inicio) ? aMinutos(horaDe(cita.fin)) : 24 * 60;
}

/**
 * Tramo vertical de la cuadrícula: el horario del centro, ampliado a la hora
 * entera para que una cita fuera de horario se vea igual.
 */
export function limitesRejilla(
  citas: Cita[],
  horario: HorarioAtencion = HORARIO_POR_DEFECTO,
): { desde: number; hasta: number } {
  let desde = aMinutos(horario.horaApertura);
  let hasta = aMinutos(horario.horaCierre);
  for (const c of citas) {
    desde = Math.min(desde, aMinutos(horaDe(c.inicio)));
    hasta = Math.max(hasta, finEnMinutos(c));
  }
  return { desde: Math.floor(desde / 60) * 60, hasta: Math.min(24 * 60, Math.ceil(hasta / 60) * 60) };
}

/** Posición y alto, en px, de una cita dentro de la columna de su día. */
export function geometriaCita(cita: Cita, desde: number): { top: number; height: number } {
  const inicio = aMinutos(horaDe(cita.inicio));
  return {
    top: (inicio - desde) * PX_POR_MIN,
    height: Math.max(ALTO_MIN_CITA, (finEnMinutos(cita) - inicio) * PX_POR_MIN),
  };
}

/** Fracción (0–1) de la jornada que ocupan las citas dadas, todas de un mismo día. */
export function ocupacionDelDia(citas: Cita[], desde: number, hasta: number): number {
  const total = hasta - desde;
  if (total <= 0) return 0;
  const ocupado = citas.reduce((suma, c) => suma + Math.max(0, finEnMinutos(c) - aMinutos(horaDe(c.inicio))), 0);
  return Math.min(1, ocupado / total);
}
