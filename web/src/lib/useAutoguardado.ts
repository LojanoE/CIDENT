import { useCallback, useEffect, useRef, useState } from "react";

export type EstadoGuardado = "guardado" | "pendiente" | "guardando" | "error" | "invalido";

interface Opciones {
  /** Cambia cada vez que cambian los datos (p. ej. `JSON.stringify` de los valores). */
  firma: string;
  /** Hay cambios sin guardar. */
  sucio: boolean;
  /** Desactiva el autoguardado (solo lectura). */
  activo: boolean;
  /**
   * Guarda lo actual. Devuelve `false` si los datos no son válidos (no se guardó) y lanza si
   * falló el guardado. Debe poder llamarse tras desmontar el componente (al salir de la pestaña).
   */
  guardar: () => Promise<boolean>;
  retrasoMs?: number;
}

/**
 * Autoguardado con espera: guarda `retrasoMs` después del último cambio, al salir de la
 * pantalla y cuando se pide con `guardarYa` (p. ej. antes de cerrar la atención).
 * Avisa al cerrar la pestaña del navegador si queda algo sin guardar.
 */
export function useAutoguardado({ firma, sucio, activo, guardar, retrasoMs = 1500 }: Opciones) {
  const [estado, setEstado] = useState<EstadoGuardado>("guardado");
  const guardarRef = useRef(guardar);
  guardarRef.current = guardar;
  const sucioRef = useRef(sucio && activo);
  sucioRef.current = sucio && activo;
  const enCurso = useRef<Promise<boolean> | null>(null);
  const montado = useRef(true);

  const fijar = (e: EstadoGuardado) => {
    if (montado.current) setEstado(e);
  };

  const guardarYa = useCallback(async (): Promise<boolean> => {
    if (enCurso.current) await enCurso.current.catch(() => false);
    if (!sucioRef.current) return true;
    fijar("guardando");
    const promesa = guardarRef.current();
    enCurso.current = promesa;
    try {
      const ok = await promesa;
      fijar(ok ? "guardado" : "invalido");
      return ok;
    } catch {
      fijar("error");
      return false;
    } finally {
      enCurso.current = null;
    }
  }, []);

  // Espera tras el último cambio.
  useEffect(() => {
    if (!activo || !sucio) return;
    setEstado("pendiente");
    const t = window.setTimeout(() => void guardarYa(), retrasoMs);
    return () => window.clearTimeout(t);
  }, [firma, sucio, activo, retrasoMs, guardarYa]);

  // Al salir de la pantalla, se guarda lo pendiente.
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      if (sucioRef.current) void guardarYa();
    };
  }, [guardarYa]);

  // Cerrar la pestaña del navegador con cambios pendientes: aviso nativo.
  useEffect(() => {
    const alSalir = (e: BeforeUnloadEvent) => {
      if (sucioRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", alSalir);
    return () => window.removeEventListener("beforeunload", alSalir);
  }, []);

  return { estado, guardarYa };
}
