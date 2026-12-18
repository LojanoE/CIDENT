/** Pedido de exámenes complementarios (radiografías, cefalometría, sangre). Puro: lo usan el PDF y la web. */

export type GrupoExamen = "radiografias" | "cefalometria" | "sangre";

export interface ExamenCatalogo {
  id: string;
  grupo: GrupoExamen;
  etiqueta: string;
  /** Pide «piezas / zona» (ej.: «1.6 y 2.5»). */
  pidePiezas?: boolean;
}

export const TITULO_GRUPO_EXAMEN: Record<GrupoExamen, string> = {
  radiografias: "Radiografías e imagen",
  cefalometria: "Cefalometría",
  sangre: "Exámenes de sangre",
};

export const GRUPOS_EXAMEN: readonly GrupoExamen[] = ["radiografias", "cefalometria", "sangre"];

export const CATALOGO_EXAMENES: readonly ExamenCatalogo[] = [
  { id: "rx-panoramica", grupo: "radiografias", etiqueta: "Radiografía panorámica" },
  { id: "rx-periapical", grupo: "radiografias", etiqueta: "Radiografía periapical", pidePiezas: true },
  { id: "rx-coronal", grupo: "radiografias", etiqueta: "Radiografía coronal (bite-wing)", pidePiezas: true },
  { id: "rx-oclusal", grupo: "radiografias", etiqueta: "Radiografía oclusal" },
  { id: "rx-lateral-craneo", grupo: "radiografias", etiqueta: "Radiografía lateral de cráneo" },
  { id: "rx-pa-craneo", grupo: "radiografias", etiqueta: "Radiografía posteroanterior de cráneo" },
  { id: "rx-atm", grupo: "radiografias", etiqueta: "Radiografía de ATM (boca abierta y cerrada)" },
  { id: "rx-carpal", grupo: "radiografias", etiqueta: "Radiografía carpal" },
  { id: "tc-cbct", grupo: "radiografias", etiqueta: "Tomografía computarizada cone beam (CBCT)", pidePiezas: true },
  { id: "cef-ricketts", grupo: "cefalometria", etiqueta: "Análisis cefalométrico de Ricketts" },
  { id: "cef-steiner", grupo: "cefalometria", etiqueta: "Análisis cefalométrico de Steiner" },
  { id: "cef-mcnamara", grupo: "cefalometria", etiqueta: "Análisis cefalométrico de McNamara" },
  { id: "cef-jarabak", grupo: "cefalometria", etiqueta: "Análisis cefalométrico de Björk-Jarabak" },
  { id: "cef-downs", grupo: "cefalometria", etiqueta: "Análisis cefalométrico de Downs" },
  { id: "san-biometria", grupo: "sangre", etiqueta: "Biometría hemática" },
  { id: "san-coagulacion", grupo: "sangre", etiqueta: "Tiempos de coagulación (TP, TTP, INR)" },
  { id: "san-glucosa", grupo: "sangre", etiqueta: "Glucosa en ayunas" },
  { id: "san-hba1c", grupo: "sangre", etiqueta: "Hemoglobina glicosilada (HbA1c)" },
  { id: "san-renal", grupo: "sangre", etiqueta: "Urea y creatinina" },
  { id: "san-grupo", grupo: "sangre", etiqueta: "Grupo sanguíneo y factor Rh" },
  { id: "san-vih", grupo: "sangre", etiqueta: "VIH" },
  { id: "san-vdrl", grupo: "sangre", etiqueta: "VDRL" },
];

const PORID = new Map(CATALOGO_EXAMENES.map((e) => [e.id, e]));

export function examenPorId(id: string): ExamenCatalogo | undefined {
  return PORID.get(id);
}

export interface DatosPedidoExamenes {
  examenes: string[];
  /** Piezas o zona por examen (solo los que `pidePiezas`). */
  piezas?: Record<string, string>;
  otros?: string;
}

export interface SeccionPedido {
  titulo: string;
  items: string[];
}

/**
 * Arma las secciones del pedido en el orden del catálogo (no en el de marcado), sin secciones vacías.
 * Ignora ids que no existen en el catálogo. «Otros» va como última sección.
 */
export function armarSecciones(d: DatosPedidoExamenes): SeccionPedido[] {
  const marcados = new Set(d.examenes);
  const secciones: SeccionPedido[] = [];
  for (const grupo of GRUPOS_EXAMEN) {
    const items = CATALOGO_EXAMENES.filter((e) => e.grupo === grupo && marcados.has(e.id)).map((e) => {
      const pz = e.pidePiezas ? (d.piezas?.[e.id] ?? "").trim() : "";
      return pz ? `${e.etiqueta}: ${pz}` : e.etiqueta;
    });
    if (items.length) secciones.push({ titulo: TITULO_GRUPO_EXAMEN[grupo], items });
  }
  const otros = (d.otros ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (otros.length) secciones.push({ titulo: "Otros", items: otros });
  return secciones;
}

/** Resumen de una línea para listas: «Radiografía panorámica, Biometría hemática (+1)». */
export function resumenPedido(d: DatosPedidoExamenes, max = 2): string {
  const todos = armarSecciones(d).flatMap((s) => s.items);
  if (todos.length === 0) return "—";
  const visibles = todos.slice(0, max).join(", ");
  return todos.length > max ? `${visibles} (+${todos.length - max})` : visibles;
}
