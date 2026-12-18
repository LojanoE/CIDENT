import { crearCentroSchema } from "@cident/shared";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { registrarAuditoria } from "../lib/auditoria.js";
import { requirePlataforma } from "../lib/guards.js";

/**
 * Alta de un centro nuevo. Solo Luna-Dental (rol `plataforma`). El primer admin del centro se crea
 * después con `crearUsuario`. `create` (no `set`) para no pisar un centro existente con el mismo id.
 */
export const crearCentro = onCall({ region: "southamerica-east1" }, async (request) => {
  const contexto = requirePlataforma(request);

  const parsed = crearCentroSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError("invalid-argument", parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }
  const { centroId, nombre, direccion, telefono } = parsed.data;

  const ahora = new Date().toISOString();
  try {
    await getFirestore()
      .collection("centros")
      .doc(centroId)
      .create({ nombre, direccion, telefono, piePdf: "", createdAt: ahora, updatedAt: ahora });
  } catch (err) {
    // 6 = ALREADY_EXISTS
    if ((err as { code?: number }).code === 6) {
      throw new HttpsError("already-exists", "Ya existe un centro con ese identificador.");
    }
    throw err;
  }

  await registrarAuditoria({
    accion: "centro_creado",
    uid: contexto.uid,
    centroId: contexto.claims.centroId,
    entidad: { tipo: "centros", id: centroId },
    detalle: { nombre },
  });
  return { centroId };
});
