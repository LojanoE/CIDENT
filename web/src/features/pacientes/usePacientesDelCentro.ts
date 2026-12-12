import type { Paciente } from "@cident/shared";
import { onSnapshot, orderBy, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { pacientesCollection } from "./pacientesApi";

/**
 * Pacientes del centro, ordenados por apellido (misma consulta que la lista, sin índices nuevos).
 * `activo` difiere la escucha hasta que se necesita; la caché offline de Firestore la sirve sin red.
 */
export function usePacientesDelCentro(centroId: string | undefined, activo: boolean) {
  const [pacientes, setPacientes] = useState<Paciente[] | null>(null);
  useEffect(() => {
    if (!centroId || !activo) return;
    const q = query(pacientesCollection(), where("centroId", "==", centroId), orderBy("apellidosLower"));
    return onSnapshot(
      q,
      (snap) => setPacientes(snap.docs.map((d) => d.data() as Paciente)),
      () => setPacientes([]),
    );
  }, [centroId, activo]);
  return pacientes;
}
