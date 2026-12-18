import { CENTRO_PLATAFORMA, actualizarUsuarioSchema, type Rol } from "@cident/shared";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { hashPassword } from "../lib/argon2.js";
import { registrarAuditoria } from "../lib/auditoria.js";
import { esPlataforma, requireAdmin, requireMismoCentro } from "../lib/guards.js";
import { PEPPER_SECRET } from "../lib/pepper.js";

export const actualizarUsuario = onCall(
  { region: "southamerica-east1", secrets: [PEPPER_SECRET] },
  async (request) => {
    const contexto = requireAdmin(request);

    const parsed = actualizarUsuarioSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError("invalid-argument", "Datos inválidos.");
    }
    const { uid, centroId, rol, nombreCompleto, registroProfesional, activo, passwordNueva } = parsed.data;

    const db = getFirestore();
    const userRef = db.collection("users").doc(uid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      throw new HttpsError("not-found", "Usuario no encontrado.");
    }
    const actual = userSnap.data() as { centroId: string; rol: Rol };

    // Un admin solo toca a los usuarios de su centro, nunca a plataforma, y no puede sacarlos de él.
    requireMismoCentro(contexto, actual.centroId);
    if (!esPlataforma(contexto)) {
      if (actual.rol === "plataforma" || rol === "plataforma") {
        throw new HttpsError("permission-denied", "Solo Luna-Dental gestiona usuarios de plataforma.");
      }
      if (centroId !== undefined) requireMismoCentro(contexto, centroId);
    }
    // Coherencia: el rol plataforma lleva el centroId centinela y ningún otro rol puede llevarlo.
    const rolFinal = rol ?? actual.rol;
    const centroFinal = rolFinal === "plataforma" ? CENTRO_PLATAFORMA : (centroId ?? actual.centroId);
    if (rolFinal !== "plataforma") {
      if (centroFinal === CENTRO_PLATAFORMA) {
        throw new HttpsError("invalid-argument", "Indica el centro del usuario.");
      }
      if (centroId !== undefined) {
        const centroSnap = await db.collection("centros").doc(centroId).get();
        if (!centroSnap.exists) throw new HttpsError("not-found", "Centro no encontrado.");
      }
    }

    const auth = getAuth();
    const cambiaClaims = centroId !== undefined || rol !== undefined;

    const actualizacion: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (centroId !== undefined || rol === "plataforma") actualizacion.centroId = centroFinal;
    if (rol !== undefined) actualizacion.rol = rol;
    if (nombreCompleto !== undefined) actualizacion.nombreCompleto = nombreCompleto;
    if (registroProfesional !== undefined) actualizacion.registroProfesional = registroProfesional;
    if (activo !== undefined) actualizacion.activo = activo;

    await userRef.update(actualizacion);

    if (passwordNueva !== undefined) {
      const nuevoHash = await hashPassword(passwordNueva, PEPPER_SECRET.value());
      await db.collection("userSecrets").doc(uid).update({ passwordHash: nuevoHash });
    }

    if (cambiaClaims) {
      await auth.setCustomUserClaims(uid, { centroId: centroFinal, rol: rolFinal });
      await auth.revokeRefreshTokens(uid);
    }

    // No dependemos de 'activo' en los claims (tardarían hasta 1h en refrescarse):
    // deshabilitamos el usuario directamente en Firebase Auth.
    if (activo !== undefined) {
      await auth.updateUser(uid, { disabled: !activo });
      await auth.revokeRefreshTokens(uid);
    }

    await registrarAuditoria({
      accion: "usuario_actualizado",
      uid: contexto.uid,
      centroId: actual.centroId,
      entidad: { tipo: "users", id: uid },
      detalle: { centroId, rol, activo, passwordCambiada: passwordNueva !== undefined },
    });

    return { ok: true };
  },
);
