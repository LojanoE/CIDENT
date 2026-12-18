# CLAUDE.md (web)

Guía específica del workspace `web`. Se carga solo al trabajar en `web/`.

### PWA e instalación (ícono y modo sin conexión)

La web es instalable ("Agregar a pantalla de inicio") y la **agenda se puede consultar sin conexión** (solo lectura).

- **Ícono/manifest:** `web/public/icons/` tiene `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png` e `icon-maskable-512.png`, todos con fondo blanco opaco (iOS pinta de negro lo transparente) y generados desde `functions/src/pdf/assets/luna-dental.png`. El manifest (`name` "Luna-Dental", `theme_color` `#1C5E5C`) se define en `web/vite.config.ts` y lo genera `vite-plugin-pwa`; las meta tags de iOS/Android están en `web/index.html`. Si cambia el logo, hay que regenerar los PNG a mano (no hay paso de build para eso).
- **Service worker:** `vite-plugin-pwa` (Workbox, `generateSW`, `registerType: 'prompt'`, `injectRegister: false`) precachea todo el build, incluidos los chunks lazy. Solo existe en el build (`npm run build` + `npm run preview --workspace=web`); **no corre en `vite dev`**. `navigateFallbackDenylist` excluye `/__/*` (rutas de auth de Firebase Hosting).
- **Datos offline:** `web/src/app/firebase.ts` inicializa Firestore con `persistentLocalCache` (IndexedDB, multi-pestaña). `usePrecargaAgenda` (`features/agenda/useAgenda.ts`, montado en `AppShell`) mantiene escuchando las citas de [hoy −7, hoy +30 días) para que queden en caché. Los hooks de la agenda no cambian: `onSnapshot` responde desde la caché sin red.
- **Sesión offline:** `AuthProvider` guarda `{uid, centroId, rol}` en `localStorage` (`cident.sesion`). Si `getIdTokenResult()` falla (sin red y token vencido) se usa esa copia, siempre que coincida el `uid`. Es solo para poder ver la caché; las reglas y callables siguen validando en el servidor cuando hay red.
- **Logout:** hace `terminate` + `clearIndexedDbPersistence` y recarga la página, para no dejar datos de pacientes en un dispositivo compartido.
- **UX:** `useEnLinea` (`lib/useEnLinea.ts`) muestra un banner "Sin conexión" en `AppShell` y deshabilita "Nueva cita" y "Guardar" en la agenda. Crear/editar citas, PDFs y cualquier callable requieren conexión.
- **Límites:** la caché solo contiene lo que el usuario ya consultó más la ventana precargada; fuera de ella la agenda aparece vacía. El registro lo hace `web/src/lib/actualizacionApp.ts` (llamado desde `main.tsx`): busca versión nueva con `registration.update()` al volver a la app (`visibilitychange`) y cada 30 min; si hay una, `AvisoActualizacion` (en `AppShell`) muestra «Actualizar» (no recarga sola para no perder lo que se escribe) y el portal `/p/:token` se actualiza sin preguntar; en el celular, para ver un ícono nuevo hay que borrar el acceso directo y volver a agregarlo.
