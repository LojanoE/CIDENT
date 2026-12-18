# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Marca:** la plataforma/empresa proveedora se llama **Luna-Dental**. "CIDENT" es solo el nombre de *un* centro (el nombre del repo y del paquete `@cident/shared` son históricos). La UI muestra el nombre del centro (`centros/{centroId}.nombre`) dentro de la app y la marca Luna-Dental en el login y como firma pequeña.

## Comandos

Monorepo con npm workspaces (`packages/shared`, `web`, `functions`), orquestado desde el `package.json` raíz.

```bash
npm run build          # shared → web → functions, en ese orden (functions depende del build de shared)
npm run typecheck      # shared → web → functions
npm run lint           # eslint . (todo el repo)
npm run test           # SOLO packages/shared (vitest run) — functions y web tienen su propio test, no están enganchados a la raíz
npm run test:rules     # firestore.rules/storage.rules contra el emulador (functions/test/rules.test.ts)
npm run emulators      # firebase emulators:start --only auth,firestore,functions,storage,hosting
npm run seed           # siembra centros + usuarios de prueba en los EMULADORES (scripts/seed.mjs)
npm run dev             # vite dev server (workspace web)
```

Tests de un solo workspace o un solo archivo:

```bash
npm run test --workspace=packages/shared -- edad.test.ts
npm run test --workspace=functions -- imagen.test.ts
npx vitest run functions/test/imagen.test.ts    # equivalente, desde la raíz
```

`npm run test:rules` requiere el emulador de Firestore, que a su vez requiere JDK ≥ 21. Si no hay JDK disponible en la máquina, ese comando (y cualquier prueba end-to-end contra emuladores) no puede correr localmente; sigue corriendo en CI (`.github/workflows/ci.yml`, job `rules-tests`).

CI (`.github/workflows/ci.yml`) corre dos jobs: `build-and-test` (typecheck, lint, test de shared, build) y `rules-tests` (depende del primero; instala `firebase-tools` global y corre `test:rules` contra el emulador).

## Arquitectura

### Los tres workspaces y el vendoring de `functions`

`functions` depende de `@cident/shared` (`packages/shared`), pero Firebase sube solo el directorio `functions/` y Cloud Build corre un `npm install` aislado ahí: una dependencia de workspace (`"@cident/shared": "*"`) no existe en el registro npm y el build remoto falla con E404.

Por eso `functions/scripts/vendorizarShared.mjs` compila `packages/shared` y copia el `dist/` resultante a `functions/vendor/cident-shared/`, declarado como dependencia `file:` (que sí viaja con el paquete subido). Este script corre automáticamente como parte del `build` de `functions` (`node scripts/vendorizarShared.mjs && tsc -p tsconfig.json && node scripts/copiarAssets.mjs`), que a su vez es el hook `predeploy` de Firebase (`firebase.json`). **Si editás `packages/shared` y necesitás que `functions` vea el cambio sin hacer un build/deploy completo, corré el vendoring a mano**: `node functions/scripts/vendorizarShared.mjs`.

### Autenticación propia (no Firebase Auth con proveedor externo)

El login **no** usa el flujo estándar de email/password de Firebase Auth. Es un sistema propio construido sobre Firebase Auth solo como portador de sesión:

- `usernames/{usuario}` → `{ uid }` (lookup de usuario a uid).
- `users/{uid}` → perfil (`centroId`, `rol`, `activo`, `failedAttempts`, `lockedUntil`, ...).
- `userSecrets/{uid}` → `passwordHash` (argon2id), colección separada de `users` para no exponer el hash en lecturas normales del perfil.
- La Cloud Function callable `login` (`functions/src/auth/login.ts`) combina la contraseña con un pepper del lado servidor (`LOGIN_PEPPER`, Secret Manager, ver `functions/src/lib/pepper.ts`) antes de verificar con argon2 (`functions/src/lib/argon2.ts`). Incluye mitigación de timing attack (hash dummy cuando el usuario no existe), rate limiting por IP (`functions/src/lib/rateLimit.ts`), bloqueo de cuenta tras intentos fallidos, y auditoría en cada rama de salida (`functions/src/lib/auditoria.ts`).
- Si el login es exitoso, la función fija `centroId`/`rol` con `setCustomUserClaims` y devuelve un custom token (`createCustomToken`). El cliente (`web/src/app/AuthProvider.tsx`) intercambia ese token con `signInWithCustomToken` y de ahí en más usa el `onAuthStateChanged` estándar de Firebase Auth, leyendo `centroId`/`rol` de `idTokenResult.claims`.
- App Check/reCAPTCHA está deliberadamente **desactivado** (`enforceAppCheck: false` en `login.ts`) — requiere configurar un sitio en la consola de Firebase primero. No lo actives sin que el usuario lo pida explícitamente.

### Aislamiento multi-tenant (`centroId` / `rol`)

Cada centro de salud es un tenant. El aislamiento se aplica en tres capas independientes que deben mantenerse consistentes entre sí:

1. **`firestore.rules`** y **`storage.rules`**: rules-as-code con helpers (`signedIn()`, `esAdmin()`, `miCentro()`, `puedeLeer()`, etc.) que comparan el `centroId`/`rol` del token contra el documento/ruta accedido. Catchall `deny` por defecto al final de ambos archivos.
2. **`functions/src/lib/guards.ts`**: `requireAuth(request)` y `requireAdmin(request)` — mismas validaciones de claims pero del lado servidor, para las callables. Toda callable que toca datos de un centro debe llamar a una de estas dos al principio.
3. Las **collection-group queries** (p. ej. sobre `visits` o `attachments` a través de pacientes) requieren filtrar por `centroId` **del lado del cliente**: las rules revalidan cada doc individualmente pero no inyectan el filtro por vos.

Roles: `"plataforma"` (Luna-Dental, el proveedor), `"admin"` y `"profesional"`. **Solo `plataforma` cruza entre centros** (claim `{ rol: "plataforma", centroId: "plataforma" }`; el centinela `CENTRO_PLATAFORMA` no es un centro real y `crearCentro` no lo acepta). Un `admin` gestiona su propio centro (usuarios, configuración) y nunca cruza a datos de otro `centroId` — ni las rules (`esPlataforma()`, `adminDe(data)`) ni los guards (`requireAdmin`, `requireMismoCentro`, `requirePlataforma`) lo permiten. Toda callable que recibe un `centroId` o un `uid` ajeno debe validar que pertenezca al centro de quien llama (`requireMismoCentro`). Plataforma lee datos clínicos de todos los centros (decisión consciente). Alta de un centro: callable `crearCentro` (solo plataforma, IAM `run.invoker` para `crearcentro`) y luego `crearUsuario` para su admin; migrar un usuario existente a plataforma: `scripts/asignarRolPlataforma.mjs`, **después** de desplegar.

### Estructura de `functions/src`

- `pdf/` — capa de bajo nivel con pdfkit: `layout.ts` tiene los primitivos compartidos por los tres documentos (encabezado con logo, bloques de texto, pie de página con firma), `firma.ts`/`logo.ts` descargan esos assets desde Storage devolviendo `null` en cualquier fallo (son decorativos: el PDF se genera igual sin ellos), y `receta.ts`/`certificado.ts`/`atencion.ts` arman cada documento concreto.
- `storage/onAdjuntoSubido.ts` — trigger `onObjectFinalized` (background, no HTTPS) que mueve adjuntos subidos a `uploads/{centroId}/{uid}/{nombreArchivo}` (staging) hacia su ubicación definitiva `centros/{centroId}/pacientes/{patientId}/adjuntos/...`, validando que el `centroId` de la ruta coincida con el del paciente/visita antes de crear el doc en `attachments`.
- `patients/{patientId}/planTratamiento/{itemId}` — plan de tratamiento del paciente (ítems `pendiente`/`realizado`/`descartado`; `realizado.visitId` liga el ítem a la atención donde se hizo). Lo escribe el cliente (reglas con `centroValido`/`noMueveCentro`; no se borra un ítem realizado). Sin índices compuestos: se filtra por `centroId` y se ordena en el cliente.
- **Boca 3D:** ver `web/src/features/odontograma/CLAUDE.md` (la selección por cara usa `e.face.materialIndex`; el orden de grupos de `geometrias.ts` no se toca).
- **Odontograma continuo:** una atención `draft` sin odontograma propio arranca con copia del último odontograma del paciente (`copiadoDe` guarda de qué atención); cada atención conserva su foto y la higiene no se copia. El historial por diente (`historialDiente` en `packages/shared`) se arma comparando esas fotos y el plan.
- `documentos/generarConsentimiento.ts` — callable del consentimiento informado: valida la firma PNG por *magic bytes*, guarda `patients/{pid}/consents/{id}` (solo backend, con `hashTexto` SHA-256 del texto firmado y código `CO-…`) y el PDF en `centros/{c}/pacientes/{pid}/consentimientos/`. Plantillas y schema en `packages/shared/src/consentimiento.ts`; la firma se captura en `web/.../documentos/FirmaCanvas.tsx`. Al desplegar por primera vez: IAM `run.invoker` para `generarconsentimiento`.
- **Firma del profesional (`functions/src/firma/`, `lib/firmaElectronica.ts`, `lib/cifrado.ts`, `pdf/selloFirma.ts`):** cada profesional firma sus documentos (receta, certificado, resumen de atención, presupuesto, consentimiento) con su **firma electrónica .p12** o, si no la tiene, con su **firma dibujada** (página «Mi firma», `web/src/features/firma/`). Los cinco generadores llaman a `prepararFirma()` **antes** de crear el documento en Firestore (una contraseña mala no deja registros a medias) y firman el PDF ya generado con `firmar(pdf)` (PAdES vía `@signpdf`; hay que firmar lo último). El .p12 se guarda **cifrado** (AES-256-GCM, clave `FIRMA_KEK` en Secret Manager, el `uid` va como AAD) en `assets-privados/firmas/{uid}/`, que `storage.rules` no expone; la **contraseña nunca se guarda ni se registra**: viaja con cada documento (`firmaElectronica: { password }`) y se descarta. Un certificado **vencido** no puede firmar (en la UI se usa la firma dibujada). Las contraseñas incorrectas se frenan con `verificarLimiteFirma` (5 fallos / 15 min por uid). El sello visible es un QR + «Firmado electrónicamente por NOMBRE» estilo FirmaEC; el QR es informativo, la validez legal está en la firma PAdES incrustada. El documento emitido guarda `firma: { tipo, titular? }`. Sin firma dibujada se cae a `assets-privados/FIRMA.png` (global, compatibilidad). Al desplegar: `firebase functions:secrets:set FIRMA_KEK` y IAM `run.invoker` para `guardarcertificadofirma`, `eliminarcertificadofirma`, `guardarfirmamanuscrita` y `obtenerfirmamanuscrita`. **Gotchas:** los paquetes `@signpdf/*` son CommonJS; se importan por nombre (`SignPdf`, `P12Signer`, `plainAddPlaceholder`), no por `default`. En el cliente, `useFirmaDocumento()` espera a que cargue el perfil antes de decidir: sin eso, un clic rápido firmaría sin la firma electrónica.
- **Enviar PDF por WhatsApp:** `BotonWhatsAppDocumento` (web) pide el PDF al callable `obtenerPdfDocumento` (base64; el bucket no tiene CORS, así que el navegador no lo puede leer directo) y lo comparte con `navigator.share({files})` (PDF adjunto, se elige el contacto; si no puede, diálogo con descarga + `enlaceWhatsApp`). En computador hay además un botón «Chat» que abre el chat del paciente en WhatsApp Web (`enlaceChatDirecto`) y descarga el PDF para arrastrarlo. La web no puede a la vez adjuntar el archivo y fijar el contacto: son dos botones. El callable solo sirve rutas `centros/{su centro}/pacientes/*/*/*.pdf` (`rutaPdfCompartible`, en `shared/whatsappDocumento.ts`). Al desplegar: IAM `run.invoker` para `obtenerpdfdocumento`.
- **Pedido de exámenes:** `functions/src/documentos/generarPedidoExamenes.ts` (colección `patients/{pid}/examOrders`, solo backend; código `PE-…`, firmado igual que el certificado). El catálogo de exámenes y `armarSecciones` viven en `shared/examenes.ts` y los usan el PDF y la vista previa web. Al desplegar: IAM `run.invoker` para `generarpedidoexamenes`.
- **Fotos clínicas por pieza:** `Adjunto.toma`/`piezas` (`shared/fotosClinicas.ts`). La subida manda las etiquetas en `customMetadata` y `onAdjuntoSubido` las valida; `etiquetarAdjunto` las corrige después. El historial por diente (`HistorialDiente`) muestra las fotos de esa pieza y permite compararlas.
- **Recordatorio de citas:** `centros/{id}.plantillaRecordatorio` (editable por los usuarios del centro en Configuración → Centro, variables `{paciente}`, `{fecha}`, `{hora}`, `{profesional}`, `{centro}`, `{direccion}`, `{telefono}`; ver `shared/recordatorio.ts`). El botón de `CitaSheet` abre `wa.me` (`web/src/lib/whatsapp.ts`) y marca `recordatorioEnviadoAt` en la cita.
- **Confirmación de cita por el paciente:** el recordatorio lleva un enlace `/c/:token` (página pública `ConfirmarCitaPage`, sin sesión). El token es `appointmentId.HMAC-SHA256` con el secret `ENLACE_CITA_KEY` (`functions/src/lib/enlaceCita.ts`): no se guarda nada y la propia cita decide si sigue vigente (`pendiente`/`confirmada` y futura). Callables: `enlacesConfirmacionCita` (con sesión, devuelve tokens de las citas del centro), `verCitaPublica` y `responderCita` (públicas, con `verificarLimiteIp`). Confirmar fija `confirmadaPorPacienteAt`; cancelar deja `canceladaPor: "paciente"`; ambas auditan. `{enlace}` es variable de la plantilla y se agrega al final si la plantilla no la trae. Panel «Recordatorios» en la agenda (`RecordatoriosPanel`). Si no se puede obtener el token, el recordatorio sale sin enlace. Al desplegar: `firebase functions:secrets:set ENLACE_CITA_KEY` e IAM `run.invoker` para `vercitapublica`, `respondercita` y `enlacesconfirmacioncita`.
- **Auditoría (admin):** `/admin/auditoria` (`AuditoriaPage`) lista `auditLogs` del centro con filtros; las acciones y sus etiquetas están en `packages/shared/src/auditoria.ts` (agregar ahí cada acción nueva de `registrarAuditoria`). Usa 4 índices compuestos de `auditLogs` en `firestore.indexes.json`. En móvil se llega desde el botón «Auditoría» de la pantalla de Usuarios (la barra inferior ya está llena).
- **Configuración del centro (`/configuracion`, `web/src/features/configuracion/`):** la hacen los propios usuarios del centro (cualquier rol), no el proveedor. `actualizarCentro` usa `requireAuth` y **exige `centroId == claims.centroId`**; añade `horario` (`Centro.horario`, por defecto `HORARIO_POR_DEFECTO`; la agenda lo recibe de `useCentroActual`) y `consentimientos` (override `{titulo, texto}` por plantilla; `null` borra). Schemas en `shared/configuracionCentro.ts` (archivo aparte para no crear un import circular con `consentimiento.ts`). Catálogo: callables `guardarTratamiento`/`eliminarTratamiento`; `precio` lo fija el centro y `ultimoPrecio` lo deja `generarPresupuesto` (nunca pisa `precio`; `precioDeCatalogo` lee `precio ?? ultimoPrecio ?? precioUnitario` por los docs viejos). Al desplegar: IAM `run.invoker` para `guardartratamiento` y `eliminartratamiento`.
- **Ficha médica:** `Paciente.anamnesis` (`shared/anamnesis.ts`, `alertasAnamnesis`); pestaña `FichaMedicaPage`, banner de alertas en `PacienteLayout` y aviso en `RecetaForm`.
- **Presupuesto → plan:** al marcar un presupuesto como `aceptado`, `DocumentosPanel` llama a `importarDesdePresupuesto` (`plan/planApi.ts`), que no duplica por `origen.budgetId`.
- **Indicadores clínicos (dashboard):** `shared/indicadores.ts` (puro) + `dashboard/useIndicadoresClinicos.ts`, que lee citas, pacientes, `visits`, `planTratamiento` y `budgets` del mes y del anterior. Usa collection groups con filtro por `centroId`; `planTratamiento (centroId, realizado.fecha)` tiene índice propio en `firestore.indexes.json` (los emuladores no lo exigen, producción sí).
- `lib/` — primitivos transversales: `guards.ts` (autorización), `pepper.ts`/`argon2.ts` (hashing), `rateLimit.ts`, `auditoria.ts` (`registrarAuditoria`, nunca lanza — un fallo de auditoría no debe romper el flujo que la origina), `planTratamiento.ts` (`revertirPlanDeVisita`: al eliminar/anular una atención, sus ítems del plan vuelven a pendiente), `imagen.ts` (valida imágenes por *magic bytes*, no por el MIME declarado por el cliente).
- `index.ts` — único entrypoint que exporta todas las callables/triggers. `initializeApp()` se llama una sola vez ahí; el resto de los módulos importan `firebase-admin/*` directamente (no reexportan instancias) para mantener el cold-start acotado por función.

**Restricción de Cloud Functions gen2**: no se puede convertir una función HTTPS a background-triggered (o viceversa) sin borrarla primero (`firebase functions:delete <nombre> --region <region>`) y volver a desplegar. Pasa al revés también.

### `packages/shared`

Tipos TypeScript y schemas zod compartidos entre `functions` y `web` (vendorizados hacia `functions`, ver arriba; consumidos directo vía workspace en `web`). Incluye lógica de dominio pura y testeable sin infraestructura: `odontograma.ts`, `cpo.ts`, `higiene.ts`, `edad.ts`, `odontogramaDescripcion.ts`, además de `types.ts` (interfaces de dominio: `Centro`, `LogoCentro`, `Adjunto`, ...) y `schemas.ts` (zod, usados tanto para validar server-side en las callables como con `zodResolver` en los formularios de `web`).

**Gotcha de `httpsCallable`**: los argumentos pasan por serialización, y `undefined` se convierte en `null` en el otro extremo. Los schemas de campos opcionales usan el patrón `.nullable().optional().transform(v => v ?? undefined)` para tolerar ambos.

### Modelo de datos Firestore

- `patients/{patientId}/visits/{visitId}/detalle/{docId}` — una visita se vuelve inmutable (`estado == 'final'`) salvo para admins.
- Subcolecciones generadas solo por el backend (nunca escritas directo por el cliente): `prescriptions`, `certificates`, `attachments`.
- `centros/{centroId}` — editable solo vía la callable `actualizarCentro` (Admin SDK); `firestore.rules` lo deja con `allow write: if false` para clientes.
- `auditLogs` — append-only, lectura solo para admin, escrita únicamente por `registrarAuditoria`.

### PWA e instalación

Ver `web/CLAUDE.md` (ícono/manifest, service worker, datos y sesión offline, límites). Si cambia el logo, hay que regenerar los PNG de `web/public/icons/` a mano.

### Despliegue

- `firebase deploy --only functions,hosting` procesa las functions **antes** de finalizar/activar (release) el hosting. Un error en una fase posterior a functions pero previa al release de hosting (p. ej. falla al configurar la cleanup policy de Artifact Registry en una región nueva) puede dejar los archivos de hosting subidos pero **sin activar**, sirviendo en silencio la versión anterior aunque el log de functions muestre todo en verde. Si el sitio no refleja un deploy "exitoso", desplegar hosting aislado (`firebase deploy --only hosting`) para confirmar que llega hasta "release complete", y comparar el hash de los assets de `web/dist` contra los que sirve la URL en vivo.
- `firebase.json` fija `Cache-Control: no-cache` solo para `index.html`, `sw.js`, `workbox-*.js`, `registerSW.js` y `manifest.webmanifest`, de modo que un deploy llega a los navegadores sin esperar. El resto de los archivos usa el `max-age=3600` por defecto de Hosting (los assets de Vite llevan hash, así que no es problema).
- Los assets de Vite (`web/dist/assets/*`) llevan hash de contenido en el nombre de archivo — sirven como señal de diagnóstico confiable para saber si lo que está en producción coincide con el build local.
