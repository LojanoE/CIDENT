# Registro de cambios

Bitácora de lo que se cambia en Luna-Dental, del más reciente al más antiguo. Cada cambio lleva la fecha, qué cambió (en palabras del usuario de la app), los archivos clave, su commit y si ya está publicado en producción (https://centro-dental-9223c.web.app).

---

## 2026-12-18

### Rol «Luna-Dental» (plataforma) y admin encerrado en su centro · sin publicar
- **Tres roles:** `plataforma` (Luna-Dental, el proveedor), `admin` (dueño de UN centro) y `profesional`. Antes el admin veía y editaba todos los centros; ahora **solo plataforma cruza entre centros**.
- **Nueva pantalla «Centros» (solo Luna-Dental):** lista los centros y da de alta uno nuevo (nombre + identificador). Luego Luna-Dental crea el administrador del centro en «Usuarios».
- **Usuarios:** un admin solo ve, crea y edita usuarios de su centro (el campo «Centro» ni aparece) y no puede crear ni tocar usuarios de plataforma. Plataforma elige el centro y puede crear otros usuarios de plataforma.
- **Seguridad (reglas y callables):** `firestore.rules`/`storage.rules` usan `esPlataforma()` para cruzar centros y `adminDe(data)` («admin de ese centro») para borrar pacientes/citas/detalle y leer `auditLogs`. `crearUsuario`/`actualizarUsuario` validan el centro del usuario afectado (antes confiaban en el `centroId` del payload).
- **Decisión:** plataforma conserva la lectura de datos clínicos de todos los centros (igual que el admin de antes). Si se prefiere privacidad, basta sacar `esPlataforma()` de `puedeLeer` (y del acceso a pacientes en Storage).
- **Claim:** el usuario plataforma lleva `{ rol: "plataforma", centroId: "plataforma" }` (centinela reservado; no se puede usar como id de centro).
- **Al publicar, EN ESTE ORDEN:**
  1. Desplegar functions + reglas (firestore y storage).
  2. Dar IAM `run.invoker` a `crearcentro`.
  3. Pasar al admin de Luna-Dental a plataforma: `node scripts/asignarRolPlataforma.mjs <usuario> --confirmar` (debe volver a iniciar sesión).
  4. Desde «Centros» y «Usuarios», crear el admin de cada centro (los admins que ya existían siguen como admin de su centro).
  - Si se corre el paso 3 antes del 1, ese usuario queda sin acceso hasta desplegar.
- **Pruebas:** `npm run test:rules` (84 casos; nuevos: admin no cruza centros, plataforma sí, `users`, `centros`, `auditLogs` y Storage).
- **Archivos:**
  - `packages/shared/src/types.ts` (`ROLES`, `CENTRO_PLATAFORMA`), `schemas.ts` (`crearCentroSchema`), `auditoria.ts` (+ test)
  - `functions/src/lib/guards.ts`, `centro/crearCentro.ts`, `auth/crearUsuario.ts`, `auth/actualizarUsuario.ts`, `admin/actualizarCentro.ts`, `auth/login.ts`, los 5 generadores de documentos
  - `firestore.rules`, `storage.rules`, `functions/test/rules.test.ts`
  - `web/src/features/plataforma/PlataformaPage.tsx`, `admin/AdminUsersPage.tsx`, `pacientes/PacientesListPage.tsx`, `app/AuthProvider.tsx`, `ProtectedRoute.tsx`, `router.tsx`, `components/layout/navegacion.ts`
  - `scripts/asignarRolPlataforma.mjs`, `scripts/seed.mjs` (usuario `luna` / `Luna1234567!` en emuladores)

### Cada centro se configura solo (pantalla «Configuración») · sin publicar
- **Nueva pantalla «Configuración»** (menú, todos los usuarios del centro; en el celular reemplaza al botón «Centros»), con cuatro pestañas:
  - **Centro:** datos, logo, pie de los PDF y mensaje de recordatorio (antes en Administración → Centros).
  - **Horario:** días de atención, apertura, cierre y franja de la agenda (antes fijo: lunes a sábado, 08:00–20:00, 30 min). Las citas fuera de horario se siguen viendo.
  - **Tratamientos:** catálogo con precio propio del centro. El precio fijado no lo pisan los presupuestos: estos solo guardan el «último presupuestado».
  - **Consentimientos:** texto y título propios por plantilla, con variables y «Restaurar texto por defecto». Los ya firmados no cambian.
- **Seguridad:** `actualizarCentro` ya no exige ser admin, pero cada usuario solo puede editar **su** centro (antes cualquier admin podía editar cualquiera). `/admin/centros` redirige a `/configuracion`.
- **Fase B (rol plataforma):** ver la entrada de arriba.
- **Al publicar:** dar permiso IAM `run.invoker` a `guardartratamiento` y `eliminartratamiento`.
- **Archivos:**
  - `packages/shared/src/configuracionCentro.ts` (+ test), `types.ts`, `consentimiento.ts`, `auditoria.ts`
  - `functions/src/admin/actualizarCentro.ts`, `functions/src/centro/tratamientos.ts`, `documentos/generarConsentimiento.ts`, `documentos/generarPresupuesto.ts`, `index.ts`
  - `web/src/features/configuracion/*`, `agenda/AgendaPage.tsx`, `centros/centrosApi.ts`, `documentos/ConsentimientoForm.tsx`, `PresupuestoForm.tsx`, `app/router.tsx`, `components/layout/navegacion.ts`

### Enviar por WhatsApp los PDF emitidos · publicado
- **Dos formas en computador:** «WhatsApp» abre la hoja «Compartir» con el PDF adjunto (eliges el contacto) y «Chat» abre el chat del paciente en WhatsApp Web con el mensaje escrito y descarga el PDF para arrastrarlo. En celular solo «WhatsApp» (hoja «Compartir»).
- **Botón «WhatsApp»** junto a «Descargar» en recetas, certificados, pedidos de exámenes, consentimientos y presupuestos; y «Enviar por WhatsApp» en el resumen de atención (lo genera y lo envía).
- **Cómo funciona:** abre la hoja «Compartir» del sistema con el PDF adjunto (celular y Chrome/Edge); eliges WhatsApp y el contacto. Si el equipo no puede compartir archivos, ofrece descargar el PDF y abrir el chat del paciente con el mensaje listo.
- **Seguridad:** el PDF llega por el backend (`obtenerPdfDocumento`), solo de rutas del propio centro, y queda en la auditoría como «Documento enviado por WhatsApp».
- **Al publicar:** dar permiso IAM `run.invoker` a `obtenerpdfdocumento`.
- **Archivos:**
  - `packages/shared/src/whatsappDocumento.ts` (+ test), `schemas.ts`, `auditoria.ts`
  - `functions/src/documentos/obtenerPdfDocumento.ts`, `functions/src/index.ts`
  - `web/src/lib/compartirPdf.ts`, `web/src/features/documentos/BotonWhatsAppDocumento.tsx`, `DocumentosPanel.tsx`, `documentosApi.ts`

### Pedido de exámenes (radiografías, cefalometría y sangre) · sin publicar
- **Nuevo documento en «Documentos» de la atención:** marcas los exámenes en casillas (radiografías, cefalometría, sangre), agregas «Otros» e indicaciones, y sale un PDF firmado con código PE-… en un solo pedido con secciones.
- **Piezas:** periapical, coronal y tomografía piden la pieza o zona.
- **Diagnóstico:** se copia de la ficha de la atención, como en la receta.
- **Al publicar:** dar permiso IAM `run.invoker` a `generarpedidoexamenes`.
- **Archivos:**
  - `packages/shared/src/examenes.ts` (+ test), `schemas.ts`, `types.ts`, `auditoria.ts`
  - `functions/src/documentos/generarPedidoExamenes.ts`, `functions/src/pdf/examenes.ts`, `lib/counters.ts`, `atenciones/eliminarAtencion.ts`
  - `firestore.rules` (lectura de `examOrders`), `functions/test/rules.test.ts`
  - `web/src/features/documentos/PedidoExamenesForm.tsx`, `DocumentosPanel.tsx`, `documentosApi.ts`

### Notas para Claude reorganizadas · sin publicar
### Notas para Claude reorganizadas · sin publicar
- **Qué cambió:** las notas del PWA y de la Boca 3D salieron de `CLAUDE.md` a archivos que solo se cargan al trabajar en esas carpetas, y se quitó una lista de carpetas que se ve con `ls`. No cambia nada de la app.
- **Archivos:**
  - `CLAUDE.md`
  - `web/CLAUDE.md` (nuevo)
  - `web/src/features/odontograma/CLAUDE.md` (nuevo)

---

## 2026-12-11

### Atención del paciente más clara · `94de6cd` · publicado
- **Estado con nombres claros:** «En curso» (con «Guardando… / Guardado hace…») y «Cerrada» (solo lectura, con «Reabrir para corregir»). «Borrador» y «Finalizada» ya no aparecen en la pantalla.
- **Pasos numerados:** 1 Consulta · 2 Odontograma · 3 Documentos · 4 Adjuntos. «Ficha» se renombró «Consulta» para no confundirla con la «Ficha médica». Consulta muestra ✓ cuando tiene motivo, examen y diagnóstico.
- **Una sola barra de acción abajo:** «Siguiente: …» y «Terminar atención». Eliminar y anular pasaron al menú «⋯».
- **Cierre:** al terminar se muestra una lista de lo que falta. Solo avisa, no impide cerrar.
- **Entrada directa:** «Nueva atención» / «Iniciar atención» crea el borrador y entra sin pasos previos. Si viene de una cita, toma su motivo; si la cita ya tenía atención, abre esa.
- **Autoguardado:** la consulta se guarda sola (1,5 s después de escribir y al cambiar de pestaña), ordenada como se atiende.
- **Corrección de datos:** el CPO y la higiene salen **solo del odontograma**. Antes, al guardar la consulta se pisaban los valores que calcula el odontograma.
- **Otras correcciones:** la barra de acciones del móvil ya no queda tapada por la barra inferior, y la fecha de cierre se muestra en hora local.
- **Archivos:**
  - `web/src/features/atenciones/` (`AtencionLayout`, `ConsultaPage`, `NuevaAtencionPage`, `pasos.ts`, `atencionesApi.ts`)
  - `web/src/lib/useAutoguardado.ts`
  - `components/layout/StickyActions.tsx`

### Búsqueda global, inicio accionable y modo oscuro · `42b316d` · publicado
- **Búsqueda con Ctrl/Cmd+K** (o la lupa en el móvil): busca pacientes por nombre o cédula, sin importar acentos, y ofrece acciones rápidas y secciones.
- **Inicio con la sección «Ahora»:** la siguiente cita con el botón «Iniciar atención», y los pendientes (recordatorios sin enviar, borradores, por cobrar).
- **Modo oscuro:** automático, claro u oscuro, con el interruptor en el menú lateral y en la barra superior del móvil. El odontograma conserva su paleta clínica.
- **Archivos:**
  - `components/layout/BuscadorGlobal.tsx`
  - `features/dashboard/proximaCita.ts`
  - `lib/useTema.ts`
  - el bloque `.dark` de `index.css`
  - el script de tema en `web/index.html`

### Agenda con visión más amplia · `adc2efa` · publicado
- **Semana con horas:** cuadrícula con bloques proporcionales a la duración, ocupación por día y la línea de «ahora».
- **Todos los profesionales a la vez,** cada uno con su color.
- **En el móvil:** una tira semanal con puntos de ocupación y la vista «3 días».
- **Archivos:** `features/agenda/` (`VistaSemana`, `TiraSemana`, `BloqueCita`, `rejilla.ts`, `coloresProfesional.ts`).

### Rediseño visual · `6a2f8c6` · publicado
- Estilo inspirado en Dentalink, sin copiar su marca:
  - tipografía Plus Jakarta Sans;
  - botones en píldora y radios más amplios;
  - sombras suaves;
  - degradado de marca en el login y en la banda de cifras del inicio.
- La navegación quedó renovada y la barra inferior del móvil ahora flota.
- **Archivos:**
  - `web/src/index.css`
  - `web/tailwind.config.js`
  - `components/ui/*`
  - `components/layout/*`
  - `features/auth/LoginPage.tsx`
  - `features/dashboard/DashboardPage.tsx`
