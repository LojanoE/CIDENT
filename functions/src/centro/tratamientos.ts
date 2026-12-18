import {
  claveTratamiento,
  eliminarTratamientoSchema,
  guardarTratamientoSchema,
} from "@cident/shared";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { registrarAuditoria } from "../lib/auditoria.js";
import { requireAuth } from "../lib/guards.js";

/**
 * Catálogo de tratamientos del centro (`centros/{c}/tratamientos/{clave}`).
 * `precio` es el que fija el centro aquí; `ultimoPrecio` lo deja `generarPresupuesto` y nunca lo pisa.
 * Cualquier usuario del centro puede editarlo, siempre sobre su propio centro (sale del token).
 */

export const guardarTratamiento = onCall({ region: "southamerica-east1" }, async (request) => {
  const contexto = requireAuth(request);
  const parsed = guardarTratamientoSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError("invalid-argument", "Datos inválidos.");
  const { nombre, precio } = parsed.data;

  const clave = claveTratamiento(nombre);
  if (!clave) throw new HttpsError("invalid-argument", "Nombre inválido.");

  const ref = getFirestore().collection("centros").doc(contexto.claims.centroId).collection("tratamientos").doc(clave);
  const existente = await ref.get();
  const ahora = new Date().toISOString();
  await ref.set(
    { nombre, precio: Math.round(precio * 100) / 100, updatedAt: ahora, ...(existente.exists ? {} : { usos: 0 }) },
    { merge: true },
  );

  await registrarAuditoria({
    accion: "tratamiento_guardado",
    uid: contexto.uid,
    centroId: contexto.claims.centroId,
    entidad: { tipo: "tratamientos", id: clave },
    detalle: { nombre, precio },
  });
  return { clave };
});

export const eliminarTratamiento = onCall({ region: "southamerica-east1" }, async (request) => {
  const contexto = requireAuth(request);
  const parsed = eliminarTratamientoSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError("invalid-argument", "Datos inválidos.");
  const { clave } = parsed.data;

  await getFirestore()
    .collection("centros")
    .doc(contexto.claims.centroId)
    .collection("tratamientos")
    .doc(clave)
    .delete();

  await registrarAuditoria({
    accion: "tratamiento_eliminado",
    uid: contexto.uid,
    centroId: contexto.claims.centroId,
    entidad: { tipo: "tratamientos", id: clave },
  });
  return { ok: true };
});
