/** Mensaje y reglas para enviar por WhatsApp los PDF emitidos. Puro: lo usan la web y el backend. */

export type TipoDocumentoCompartido = "receta" | "certificado" | "examenes" | "consentimiento" | "presupuesto" | "resumen";

/** Con artículo y en minúscula, para frases como «le enviamos su receta». */
export const ETIQUETA_TIPO_DOCUMENTO: Record<TipoDocumentoCompartido, string> = {
  receta: "receta",
  certificado: "certificado",
  examenes: "pedido de exámenes",
  consentimiento: "consentimiento informado",
  presupuesto: "presupuesto",
  resumen: "resumen de atención",
};

export interface DatosMensajeDocumento {
  tipo: TipoDocumentoCompartido;
  paciente: string;
  centro: string;
  /** Código del documento (PR-…, CE-…); el resumen no tiene. */
  codigo?: string;
}

export function mensajeDocumento(d: DatosMensajeDocumento): string {
  const primerNombre = d.paciente.trim().split(/\s+/)[0] ?? "";
  const saludo = primerNombre ? `Hola ${primerNombre}, ` : "Hola, ";
  const codigo = d.codigo ? ` ${d.codigo}` : "";
  const centro = d.centro.trim() ? ` de ${d.centro.trim()}` : "";
  return `${saludo}le enviamos su ${ETIQUETA_TIPO_DOCUMENTO[d.tipo]}${codigo}${centro}.`;
}

/** Tope de tamaño del PDF que el backend devuelve en base64 (los generados pesan decenas de KB). */
export const MAX_BYTES_PDF_COMPARTIDO = 8 * 1024 * 1024;

/**
 * Solo se entregan PDF de `centros/{centroId}/pacientes/{pid}/{carpeta}/{archivo}.pdf` del propio centro.
 * Deja fuera `assets-privados/`, `uploads/` y cualquier ruta con `..` o segmentos vacíos.
 */
export function rutaPdfCompartible(storagePath: string, centroId: string): boolean {
  if (!centroId) return false;
  const s = storagePath.split("/");
  if (s.length !== 6) return false;
  if (s.some((seg) => seg === "" || seg === "." || seg === "..")) return false;
  return s[0] === "centros" && s[1] === centroId && s[2] === "pacientes" && /\.pdf$/i.test(s[5] as string);
}
