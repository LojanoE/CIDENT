import { ocupaFranja, type Cita } from "@cident/shared";

/**
 * Cita que toca atender: la primera de hoy, vigente y sin atender, que todavía no
 * terminó (así la que está en curso también cuenta). `ahora` es 'YYYY-MM-DDTHH:MM' local.
 */
export function proximaCita(citasDeHoy: Cita[], ahora: string): Cita | null {
  const candidatas = citasDeHoy
    .filter((c) => ocupaFranja(c.estado) && c.estado !== "atendida" && c.fin > ahora)
    .sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0));
  return candidatas[0] ?? null;
}
