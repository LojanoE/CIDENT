import type { Atencion } from "@cident/shared";
import { createContext, useContext } from "react";
import type { EstadoGuardado } from "../../lib/useAutoguardado";

/** Lo que `AtencionLayout` comparte con sus pestañas. */
export interface ContextoAtencion {
  /** La atención en vivo (el layout la escucha con `onSnapshot`). */
  atencion: Atencion;
  /**
   * La pestaña con autoguardado registra aquí cómo guardar lo pendiente (y `null` al salir),
   * para que «Terminar atención» lo guarde antes. Devuelve `false` si no se pudo guardar.
   */
  registrarGuardadoPendiente: (guardar: (() => Promise<boolean>) | null) => void;
  /** Estado de guardado de la pestaña visible, que el layout muestra en un solo lugar. */
  reportarGuardado: (estado: EstadoGuardado) => void;
}

export const AtencionContext = createContext<ContextoAtencion | null>(null);

export function useAtencion(): ContextoAtencion {
  const ctx = useContext(AtencionContext);
  if (!ctx) throw new Error("useAtencion debe usarse dentro de AtencionLayout.");
  return ctx;
}
