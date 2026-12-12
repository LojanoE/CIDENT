import type { Usuario } from "@cident/shared";

/**
 * Tonos de croma moderado para distinguir a los profesionales. Solo se usan en
 * una franja y en un punto (nunca como relleno), así no compiten con el estado
 * de la cita ni con la paleta clínica del odontograma.
 */
const TONOS = [
  "hsl(178 54% 30%)",
  "hsl(215 55% 45%)",
  "hsl(262 40% 50%)",
  "hsl(330 45% 46%)",
  "hsl(24 65% 42%)",
  "hsl(45 70% 36%)",
  "hsl(95 40% 34%)",
  "hsl(200 20% 38%)",
];

/** uid → color. El orden de `profesionales` (por nombre) es estable, así que el color también. */
export function mapaColores(profesionales: Usuario[] | null): Map<string, string> {
  return new Map((profesionales ?? []).map((p, i) => [p.uid, TONOS[i % TONOS.length]!]));
}
