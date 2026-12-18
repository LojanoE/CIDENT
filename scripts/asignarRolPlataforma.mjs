/**
 * Pasa un usuario EXISTENTE de PRODUCCIÓN al rol `plataforma` (Luna-Dental): cambia `users/{uid}`
 * (rol + centroId centinela) y sus custom claims, y revoca sus sesiones para que vuelva a entrar.
 *
 * ORDEN OBLIGATORIO al migrar (si se invierte, ese usuario queda bloqueado hasta que se corrija):
 *   1. Desplegar functions + reglas que ya aceptan `plataforma`.
 *   2. Correr este script sobre el admin de Luna-Dental.
 *   3. Ese usuario inicia sesión de nuevo y, desde «Centros», crea el admin de cada centro.
 *
 * Los admins que ya existen en los centros siguen como `admin` de SU centro (no se tocan).
 *
 * Uso (bash):   node scripts/asignarRolPlataforma.mjs <usuario> --confirmar
 * Credenciales: Application Default Credentials (gcloud auth application-default login).
 */
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const PROJECT_ID = "centro-dental-9223c";
const CENTRO_PLATAFORMA = "plataforma"; // mismo valor que CENTRO_PLATAFORMA en packages/shared

function abortar(mensaje) {
  console.error(`\n✗ ${mensaje}\n`);
  process.exit(1);
}

for (const clave of ["FIRESTORE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST"]) {
  if (process.env[clave]) abortar(`${clave} está definida: este script es para producción.`);
}

const usuario = process.argv[2]?.toLowerCase();
if (!usuario || usuario.startsWith("--")) abortar("Indicá el usuario: node scripts/asignarRolPlataforma.mjs <usuario> --confirmar");
if (!process.argv.includes("--confirmar")) abortar(`Esto modifica PRODUCCIÓN (${PROJECT_ID}). Volvé a correrlo con --confirmar.`);

initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
const db = getFirestore();
const auth = getAuth();

const nombreSnap = await db.collection("usernames").doc(usuario).get();
if (!nombreSnap.exists) abortar(`No existe el usuario «${usuario}».`);
const { uid } = nombreSnap.data();

const ref = db.collection("users").doc(uid);
const antes = (await ref.get()).data();
console.log(`«${usuario}» (${uid}): rol ${antes.rol}, centro ${antes.centroId} → plataforma`);

await ref.update({ rol: "plataforma", centroId: CENTRO_PLATAFORMA, updatedAt: new Date().toISOString() });
await auth.setCustomUserClaims(uid, { centroId: CENTRO_PLATAFORMA, rol: "plataforma" });
await auth.revokeRefreshTokens(uid);

console.log("Listo. Ese usuario debe volver a iniciar sesión.");
