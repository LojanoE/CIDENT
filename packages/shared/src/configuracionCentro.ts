import { z } from "zod";
import { actualizarCentroSchema } from "./schemas.js";
import {
  CONSENTIMIENTO_TEXTO_MAX,
  PLANTILLAS_CONSENTIMIENTO,
  VARIABLES_CONSENTIMIENTO,
} from "./consentimiento.js";

/** Pasos de la rejilla de la agenda que el centro puede elegir, en minutos. */
export const FRANJAS_MIN = [15, 20, 30, 45, 60] as const;

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export const horarioSchema = z
  .object({
    diasHabiles: z
      .array(z.number().int().min(0).max(6))
      .min(1, "Elige al menos un día de atención")
      .transform((dias) => [...new Set(dias)].sort((a, b) => a - b)),
    horaApertura: z.string().regex(HORA, "Hora inválida"),
    horaCierre: z.string().regex(HORA, "Hora inválida"),
    franjaMin: z.number().refine((n) => (FRANJAS_MIN as readonly number[]).includes(n), "Franja no permitida"),
  })
  .refine((h) => h.horaCierre > h.horaApertura, {
    message: "El cierre debe ser posterior a la apertura",
    path: ["horaCierre"],
  });

/** Variables `{x}` de un texto que no existen en los consentimientos. */
export function variablesDesconocidas(texto: string): string[] {
  const validas = new Set<string>(VARIABLES_CONSENTIMIENTO);
  const malas = new Set<string>();
  for (const m of texto.matchAll(/\{(\w+)\}/g)) {
    const nombre = m[1];
    if (nombre !== undefined && !validas.has(nombre)) malas.add(nombre);
  }
  return [...malas];
}

export const consentimientoCentroSchema = z.object({
  titulo: z.string().trim().min(3, "El título es muy corto").max(160),
  texto: z
    .string()
    .trim()
    .min(20, "El texto es demasiado corto")
    .max(CONSENTIMIENTO_TEXTO_MAX)
    .refine((t) => variablesDesconocidas(t).length === 0, "El texto usa variables que no existen"),
});

/** `null` en una plantilla = volver al texto por defecto. */
export const consentimientosCentroSchema = z.record(
  z.enum(PLANTILLAS_CONSENTIMIENTO),
  consentimientoCentroSchema.nullable(),
);

/** Edición del centro por sus propios usuarios: lo que ya había más horario y consentimientos. */
export const actualizarCentroCompletoSchema = actualizarCentroSchema.extend({
  horario: horarioSchema
    .nullable()
    .optional()
    .transform((v) => v ?? undefined),
  consentimientos: consentimientosCentroSchema
    .nullable()
    .optional()
    .transform((v) => v ?? undefined),
});
export type ActualizarCentroCompletoInput = z.input<typeof actualizarCentroCompletoSchema>;

export const guardarTratamientoSchema = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre").max(120),
  precio: z.number().min(0).max(100000),
});
export type GuardarTratamientoInput = z.infer<typeof guardarTratamientoSchema>;

export const eliminarTratamientoSchema = z.object({ clave: z.string().trim().min(1).max(120) });
export type EliminarTratamientoInput = z.infer<typeof eliminarTratamientoSchema>;

/** Precio sugerido de un tratamiento del catálogo: el fijado por el centro, o el último presupuestado. */
export function precioDeCatalogo(t: { precio?: number; ultimoPrecio?: number; precioUnitario?: number }): number {
  return t.precio ?? t.ultimoPrecio ?? t.precioUnitario ?? 0;
}
