import type { Atencion } from "@cident/shared";

/** La consulta tiene lo mínimo para cerrar la atención y para los documentos (receta, certificado). */
export function consultaCompleta(a: Pick<Atencion, "motivo" | "examenEstomatognatico" | "diagnosticos">): boolean {
  return a.motivo.trim() !== "" && a.examenEstomatognatico.trim() !== "" && (a.diagnosticos?.length ?? 0) > 0;
}

/** Revisión informativa previa a «Terminar atención»: avisa, no bloquea. */
export function checklistCierre(a: Atencion): { texto: string; ok: boolean }[] {
  return [
    { texto: "Motivo de consulta", ok: a.motivo.trim() !== "" },
    { texto: "Examen estomatognático", ok: a.examenEstomatognatico.trim() !== "" },
    { texto: "Diagnóstico CIE-10 (lo usan la receta y el certificado)", ok: (a.diagnosticos?.length ?? 0) > 0 },
  ];
}

export type Paso = "consulta" | "odontograma" | "documentos" | "adjuntos";

export const PASOS: { paso: Paso; ruta: string; etiqueta: string }[] = [
  { paso: "consulta", ruta: "", etiqueta: "Consulta" },
  { paso: "odontograma", ruta: "odontograma", etiqueta: "Odontograma" },
  { paso: "documentos", ruta: "documentos", etiqueta: "Documentos" },
  { paso: "adjuntos", ruta: "adjuntos", etiqueta: "Adjuntos" },
];

/** Paso actual a partir de la ruta (`…/atenciones/:visitId[/paso]`). */
export function pasoDeRuta(pathname: string, base: string): Paso {
  const resto = pathname.startsWith(base) ? pathname.slice(base.length).replace(/^\/+|\/+$/g, "") : "";
  return PASOS.find((p) => p.ruta === resto.split("/")[0])?.paso ?? "consulta";
}
