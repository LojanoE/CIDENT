import { Navigate, Outlet, createBrowserRouter } from "react-router-dom";
import { AppShell } from "../components/layout";
import { ConsultaPage } from "../features/atenciones/ConsultaPage";
import { NuevaAtencionPage } from "../features/atenciones/NuevaAtencionPage";
import { AtencionLayout } from "../features/atenciones/AtencionLayout";
import { AtencionesListPage } from "../features/atenciones/AtencionesListPage";
import { LoginPage } from "../features/auth/LoginPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { NuevoPacientePage } from "../features/pacientes/NuevoPacientePage";
import { PacienteDetailPage } from "../features/pacientes/PacienteDetailPage";
import { PacienteLayout } from "../features/pacientes/PacienteLayout";
import { PacientesListPage } from "../features/pacientes/PacientesListPage";
import { useAuth } from "./AuthProvider";
import { ProtectedRoute } from "./ProtectedRoute";
import { NoEncontrada, RutaError } from "./RutaError";

/** Inicio: el panel del centro, o la gestión de centros para Luna-Dental (que no tiene centro propio). */
function InicioSegunRol() {
  const { sesion } = useAuth();
  return sesion?.rol === "plataforma" ? <Navigate to="/plataforma" replace /> : <DashboardPage />;
}

/**
 * Jerarquía de rutas: el marco (`AppShell`) y la sesión se resuelven una sola vez en `/`.
 * Las pantallas pesadas (odontograma, administración) se cargan bajo demanda con `lazy`.
 */
export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    // Pública: el paciente entra con el enlace/QR, sin sesión.
    path: "/p/:token",
    lazy: async () => ({
      Component: (await import("../features/portal/PortalPacientePage")).PortalPacientePage,
    }),
  },
  {
    // Pública: el paciente confirma o cancela su cita desde el enlace del recordatorio.
    path: "/c/:token",
    lazy: async () => ({
      Component: (await import("../features/agenda/ConfirmarCitaPage")).ConfirmarCitaPage,
    }),
  },
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <AppShell />
      </ProtectedRoute>
    ),
    errorElement: <RutaError />,
    children: [
      { index: true, element: <InicioSegunRol /> },
      {
        path: "pacientes",
        children: [
          { index: true, element: <PacientesListPage /> },
          { path: "nuevo", element: <NuevoPacientePage /> },
          {
            path: ":patientId",
            element: <PacienteLayout />,
            children: [
              { index: true, element: <PacienteDetailPage /> },
              {
                path: "pagos",
                lazy: async () => ({
                  Component: (await import("../features/pagos/PagosPacientePage")).PagosPacientePage,
                }),
              },
              {
                path: "ficha",
                lazy: async () => ({
                  Component: (await import("../features/pacientes/FichaMedicaPage")).FichaMedicaPage,
                }),
              },
              {
                path: "plan",
                lazy: async () => ({
                  Component: (await import("../features/plan/PlanTratamientoPage")).PlanTratamientoPage,
                }),
              },
              {
                path: "atenciones",
                children: [
                  { index: true, element: <AtencionesListPage /> },
                  { path: "nueva", element: <NuevaAtencionPage /> },
                  {
                    path: ":visitId",
                    element: <AtencionLayout />,
                    children: [
                      { index: true, element: <ConsultaPage /> },
                      {
                        path: "odontograma",
                        lazy: async () => ({
                          Component: (await import("../features/odontograma/OdontogramaPage")).OdontogramaPage,
                        }),
                      },
                      {
                        path: "documentos",
                        lazy: async () => ({
                          Component: (await import("../features/documentos/DocumentosPanel")).DocumentosPanel,
                        }),
                      },
                      {
                        path: "adjuntos",
                        lazy: async () => ({
                          Component: (await import("../features/adjuntos/AdjuntosPanel")).AdjuntosPanel,
                        }),
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        path: "agenda",
        lazy: async () => ({
          Component: (await import("../features/agenda/AgendaPage")).AgendaPage,
        }),
      },
      {
        path: "contabilidad",
        lazy: async () => ({
          Component: (await import("../features/contabilidad/ContabilidadPage")).ContabilidadPage,
        }),
      },
      {
        path: "mi-firma",
        lazy: async () => ({
          Component: (await import("../features/firma/MiFirmaPage")).MiFirmaPage,
        }),
      },
      {
        path: "admin",
        element: (
          <ProtectedRoute roles={["admin", "plataforma"]}>
            <Outlet />
          </ProtectedRoute>
        ),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import("../features/admin/AdminUsersPage")).AdminUsersPage,
            }),
          },
          {
            path: "auditoria",
            lazy: async () => ({
              Component: (await import("../features/admin/AuditoriaPage")).AuditoriaPage,
            }),
          },
          // La edición del centro ahora la hacen sus propios usuarios desde /configuracion.
          { path: "centros", element: <Navigate to="/configuracion" replace /> },
        ],
      },
      {
        path: "plataforma",
        element: (
          <ProtectedRoute roles={["plataforma"]}>
            <Outlet />
          </ProtectedRoute>
        ),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import("../features/plataforma/PlataformaPage")).PlataformaPage,
            }),
          },
        ],
      },
      {
        path: "configuracion",
        lazy: async () => ({
          Component: (await import("../features/configuracion/ConfiguracionPage")).ConfiguracionPage,
        }),
      },
      { path: "*", element: <NoEncontrada /> },
    ],
  },
]);
