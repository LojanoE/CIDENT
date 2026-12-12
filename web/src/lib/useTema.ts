import { useSyncExternalStore } from "react";

export type Tema = "sistema" | "claro" | "oscuro";

const CLAVE = "cident.tema";
const COLOR_CLARO = "#1C5E5C";
const COLOR_OSCURO = "#0D1716";
const oyentes = new Set<() => void>();

function leer(): Tema {
  try {
    const v = window.localStorage.getItem(CLAVE);
    return v === "claro" || v === "oscuro" ? v : "sistema";
  } catch {
    return "sistema";
  }
}

let actual: Tema = leer();

function esOscuro(tema: Tema): boolean {
  return tema === "oscuro" || (tema === "sistema" && window.matchMedia("(prefers-color-scheme: dark)").matches);
}

function aplicar(tema: Tema) {
  const oscuro = esOscuro(tema);
  document.documentElement.classList.toggle("dark", oscuro);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", oscuro ? COLOR_OSCURO : COLOR_CLARO);
}

function fijar(tema: Tema) {
  actual = tema;
  try {
    window.localStorage.setItem(CLAVE, tema);
  } catch {
    // Sin almacenamiento: la preferencia solo dura la sesión.
  }
  aplicar(tema);
  oyentes.forEach((o) => o());
}

// Con «sistema», sigue los cambios del sistema operativo en vivo.
if (typeof window !== "undefined") {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (actual === "sistema") aplicar("sistema");
  });
}

const ORDEN: Tema[] = ["sistema", "claro", "oscuro"];

/** Tema de la interfaz: sistema → claro → oscuro. Se guarda en `localStorage` (`cident.tema`). */
export function useTema() {
  const tema = useSyncExternalStore(
    (cb) => {
      oyentes.add(cb);
      return () => oyentes.delete(cb);
    },
    () => actual,
  );
  const ciclar = () => fijar(ORDEN[(ORDEN.indexOf(tema) + 1) % ORDEN.length]!);
  return { tema, ciclar };
}

export const ETIQUETA_TEMA: Record<Tema, string> = {
  sistema: "Tema: automático",
  claro: "Tema: claro",
  oscuro: "Tema: oscuro",
};
