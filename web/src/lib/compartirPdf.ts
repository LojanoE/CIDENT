export type ResultadoCompartir = "compartido" | "cancelado" | "requiere-toque" | "no-soportado";

/** ¿Este equipo puede compartir el archivo con la hoja «Compartir» del sistema? */
export function puedeCompartirArchivo(file: File): boolean {
  return typeof navigator !== "undefined" && !!navigator.share && !!navigator.canShare && navigator.canShare({ files: [file] });
}

/**
 * Abre la hoja «Compartir» del sistema con el archivo. `requiere-toque`: el navegador exige un gesto
 * reciente (pasó tiempo esperando la descarga); hay que volver a llamarla desde un clic.
 */
export async function compartirArchivo(file: File, texto: string): Promise<ResultadoCompartir> {
  if (!puedeCompartirArchivo(file)) return "no-soportado";
  try {
    await navigator.share({ files: [file], text: texto });
    return "compartido";
  } catch (err) {
    if (err instanceof DOMException) {
      if (err.name === "AbortError") return "cancelado";
      if (err.name === "NotAllowedError") return "requiere-toque";
    }
    return "no-soportado";
  }
}

export function descargarArchivo(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
