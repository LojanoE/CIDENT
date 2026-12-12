import { ClipboardList } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../app/AuthProvider";
import { Button, EmptyState, Spinner, useToast } from "../../components/ui";
import { mensajeError } from "../../lib/mensajeError";
import { obtenerCita, vincularCitaAAtencion } from "../agenda/agendaApi";
import { hoyLocal } from "../agenda/fechas";
import { crearAtencion } from "./atencionesApi";

/**
 * «Nueva atención» / «Iniciar atención»: crea el borrador al instante y entra directo, con todas
 * las pestañas disponibles. Si viene de una cita, toma su motivo y la marca como atendida; si
 * esa cita ya tenía atención, abre esa en vez de crear otra.
 */
export function NuevaAtencionPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const [searchParams] = useSearchParams();
  const citaId = searchParams.get("citaId");
  const { sesion } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const iniciado = useRef(false);

  const crear = useCallback(async () => {
    if (!patientId || !sesion) return;
    setError(null);
    try {
      const cita = citaId ? await obtenerCita(citaId) : null;
      if (cita?.visitId) {
        navigate(`/pacientes/${patientId}/atenciones/${cita.visitId}`, { replace: true });
        return;
      }
      const visitId = await crearAtencion(patientId, sesion.centroId, sesion.uid, {
        fecha: hoyLocal(),
        motivo: cita?.motivo ?? "",
        problemaActual: "",
        antecedentes: "",
        signosVitales: "",
        examenEstomatognatico: "",
        diagnosticos: [],
        indicadores: { placa: 0, calculo: 0, gingivitis: 0 },
        cpo: { c: 0, p: 0, o: 0 },
        notas: "",
      });
      if (citaId) {
        try {
          await vincularCitaAAtencion(citaId, visitId, sesion.uid);
        } catch {
          // La atención ya existe; el vínculo con la cita no debe frenar la consulta.
          toast.info("La atención se creó, pero no se pudo marcar la cita como atendida.");
        }
      }
      navigate(`/pacientes/${patientId}/atenciones/${visitId}`, { replace: true });
    } catch (err) {
      setError(mensajeError(err));
    }
  }, [patientId, sesion, citaId, navigate, toast]);

  useEffect(() => {
    // StrictMode monta dos veces en desarrollo: una sola creación.
    if (iniciado.current) return;
    iniciado.current = true;
    void crear();
  }, [crear]);

  if (error) {
    return (
      <EmptyState
        icon={<ClipboardList aria-hidden className="h-8 w-8" />}
        title="No se pudo iniciar la atención"
        description={error}
        action={<Button onClick={() => void crear()}>Reintentar</Button>}
      />
    );
  }
  return (
    <div className="py-10 text-center">
      <Spinner label="Preparando la atención…" />
    </div>
  );
}
