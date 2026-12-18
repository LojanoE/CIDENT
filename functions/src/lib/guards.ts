import { CENTRO_PLATAFORMA, ROLES, type Rol } from "@cident/shared";
import { HttpsError, type CallableRequest } from "firebase-functions/v2/https";

export interface Claims {
  centroId: string;
  rol: Rol;
}

export interface Contexto {
  uid: string;
  claims: Claims;
}

function esRol(valor: unknown): valor is Rol {
  return typeof valor === "string" && (ROLES as readonly string[]).includes(valor);
}

export function requireAuth(request: CallableRequest): Contexto {
  const auth = request.auth;
  if (!auth) {
    throw new HttpsError("unauthenticated", "Se requiere autenticación.");
  }
  const centroId = auth.token.centroId;
  const rol = auth.token.rol;
  if (typeof centroId !== "string" || !esRol(rol)) {
    throw new HttpsError("unauthenticated", "Sesión inválida.");
  }
  return { uid: auth.uid, claims: { centroId, rol } };
}

/** Personal de Luna-Dental: el único rol que cruza entre centros. */
export function esPlataforma(contexto: Contexto): boolean {
  return contexto.claims.rol === "plataforma";
}

/**
 * Admin de su centro, o plataforma. Un admin SIEMPRE queda acotado a su `centroId`: quien llama a
 * esto y recibe un `centroId` de la entrada debe usar `requireMismoCentro`.
 */
export function requireAdmin(request: CallableRequest): Contexto {
  const contexto = requireAuth(request);
  if (contexto.claims.rol !== "admin" && contexto.claims.rol !== "plataforma") {
    throw new HttpsError("permission-denied", "Requiere rol admin.");
  }
  return contexto;
}

export function requirePlataforma(request: CallableRequest): Contexto {
  const contexto = requireAuth(request);
  if (!esPlataforma(contexto)) {
    throw new HttpsError("permission-denied", "Solo Luna-Dental puede hacer esto.");
  }
  return contexto;
}

/** Exige que `centroId` sea el del usuario; plataforma queda exenta. */
export function requireMismoCentro(contexto: Contexto, centroId: string): void {
  if (esPlataforma(contexto)) return;
  if (centroId === CENTRO_PLATAFORMA || centroId !== contexto.claims.centroId) {
    throw new HttpsError("permission-denied", "No pertenece a su centro.");
  }
}
