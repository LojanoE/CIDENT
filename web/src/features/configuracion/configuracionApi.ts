import type {
  ActualizarCentroCompletoInput,
  Centro,
  EliminarTratamientoInput,
  GuardarTratamientoInput,
  TratamientoCatalogo,
} from "@cident/shared";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { useEffect, useState } from "react";
import { db, functions } from "../../app/firebase";

export const actualizarCentroApi = httpsCallable<ActualizarCentroCompletoInput, { ok: boolean }>(
  functions,
  "actualizarCentro",
);
export const guardarTratamientoApi = httpsCallable<GuardarTratamientoInput, { clave: string }>(
  functions,
  "guardarTratamiento",
);
export const eliminarTratamientoApi = httpsCallable<EliminarTratamientoInput, { ok: boolean }>(
  functions,
  "eliminarTratamiento",
);

/** El centro del usuario, en vivo. `null` mientras carga. */
export function useCentroPropio(centroId: string | undefined): Centro | null {
  const [centro, setCentro] = useState<Centro | null>(null);
  useEffect(() => {
    setCentro(null);
    if (!centroId) return;
    return onSnapshot(doc(db, "centros", centroId), (snap) =>
      setCentro(snap.exists() ? ({ centroId: snap.id, ...snap.data() } as Centro) : null),
    );
  }, [centroId]);
  return centro;
}

/** Catálogo de tratamientos del centro, en vivo (más usados primero, luego por nombre). */
export function useTratamientos(centroId: string | undefined): TratamientoCatalogo[] | null {
  const [lista, setLista] = useState<TratamientoCatalogo[] | null>(null);
  useEffect(() => {
    setLista(null);
    if (!centroId) return;
    return onSnapshot(collection(db, "centros", centroId, "tratamientos"), (snap) =>
      setLista(
        snap.docs
          .map((d) => ({ ...(d.data() as TratamientoCatalogo), clave: d.id }))
          .sort((a, b) => a.nombre.localeCompare(b.nombre)),
      ),
    );
  }, [centroId]);
  return lista;
}
