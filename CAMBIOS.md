# Registro de cambios

Bitácora de lo que se cambia en Luna-Dental, del más reciente al más antiguo. Cada cambio lleva la fecha, qué cambió (en palabras del usuario de la app), los archivos clave, su commit y si ya está publicado en producción (https://centro-dental-9223c.web.app).

---

## 2026-12-18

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
