import { describe, expect, it } from "vitest";
import { CATALOGO_EXAMENES, armarSecciones, examenPorId, resumenPedido } from "./examenes.js";

describe("CATALOGO_EXAMENES", () => {
  it("tiene ids únicos", () => {
    const ids = CATALOGO_EXAMENES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("busca por id", () => {
    expect(examenPorId("rx-panoramica")?.grupo).toBe("radiografias");
    expect(examenPorId("no-existe")).toBeUndefined();
  });
});

describe("armarSecciones", () => {
  it("agrupa en el orden del catálogo y omite secciones vacías", () => {
    const s = armarSecciones({ examenes: ["san-biometria", "rx-panoramica"] });
    expect(s.map((x) => x.titulo)).toEqual(["Radiografías e imagen", "Exámenes de sangre"]);
    expect(s[0]?.items).toEqual(["Radiografía panorámica"]);
  });
  it("agrega las piezas solo a los exámenes que las piden", () => {
    const s = armarSecciones({
      examenes: ["rx-periapical", "rx-panoramica"],
      piezas: { "rx-periapical": " 1.6 y 2.5 ", "rx-panoramica": "3.6" },
    });
    expect(s[0]?.items).toEqual(["Radiografía panorámica", "Radiografía periapical: 1.6 y 2.5"]);
  });
  it("ignora ids desconocidos y arma «Otros» por líneas", () => {
    const s = armarSecciones({ examenes: ["xx"], otros: "Fotografías clínicas\n\n  Modelos de estudio " });
    expect(s).toEqual([{ titulo: "Otros", items: ["Fotografías clínicas", "Modelos de estudio"] }]);
  });
  it("sin nada devuelve lista vacía", () => {
    expect(armarSecciones({ examenes: [] })).toEqual([]);
  });
});

describe("resumenPedido", () => {
  it("resume con contador", () => {
    expect(resumenPedido({ examenes: ["rx-panoramica", "cef-ricketts", "san-glucosa"] })).toBe(
      "Radiografía panorámica, Análisis cefalométrico de Ricketts (+1)",
    );
  });
  it("sin exámenes muestra raya", () => {
    expect(resumenPedido({ examenes: [] })).toBe("—");
  });
});
