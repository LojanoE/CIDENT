import { MAX_BYTES_PDF_COMPARTIDO, obtenerPdfDocumentoSchema, rutaPdfCompartible } from "@cident/shared";
import { getStorage } from "firebase-admin/storage";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { registrarAuditoria } from "../lib/auditoria.js";
import { requireAuth } from "../lib/guards.js";

/**
 * Devuelve un PDF emitido (en base64) para que la web pueda compartirlo por WhatsApp.
 * El bucket no tiene CORS, así que el navegador no puede leer los bytes de la URL de descarga.
 */
export const obtenerPdfDocumento = onCall({ region: "southamerica-east1" }, async (request) => {
  const contexto = requireAuth(request);

  const parsed = obtenerPdfDocumentoSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError("invalid-argument", "Ruta de documento inválida.");
  }
  const { storagePath } = parsed.data;
  if (!rutaPdfCompartible(storagePath, contexto.claims.centroId)) {
    throw new HttpsError("permission-denied", "Documento no disponible.");
  }

  const archivo = getStorage().bucket().file(storagePath);
  const [existe] = await archivo.exists();
  if (!existe) {
    throw new HttpsError("not-found", "El documento no existe.");
  }
  const [meta] = await archivo.getMetadata();
  if (Number(meta.size ?? 0) > MAX_BYTES_PDF_COMPARTIDO) {
    throw new HttpsError("failed-precondition", "El documento es demasiado grande para compartirlo.");
  }
  const [contenido] = await archivo.download();

  await registrarAuditoria({
    accion: "documento_compartido",
    uid: contexto.uid,
    centroId: contexto.claims.centroId,
    entidad: { tipo: "storage", id: storagePath },
    detalle: { storagePath },
  });

  return { base64: contenido.toString("base64"), nombre: storagePath.split("/").pop() ?? "documento.pdf" };
});
