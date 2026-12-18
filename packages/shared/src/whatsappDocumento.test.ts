import { describe, expect, it } from "vitest";
import { mensajeDocumento, rutaPdfCompartible } from "./whatsappDocumento.js";

describe("mensajeDocumento", () => {
  it("saluda por el primer nombre e incluye código y centro", () => {
    expect(mensajeDocumento({ tipo: "receta", paciente: "Ana María", centro: "Centro Demo", codigo: "PR-20261218-001" })).toBe(
      "Hola Ana, le enviamos su receta PR-20261218-001 de Centro Demo.",
    );
  });
  it("omite lo que falta", () => {
    expect(mensajeDocumento({ tipo: "resumen", paciente: " ", centro: "" })).toBe("Hola, le enviamos su resumen de atención.");
  });
  it("nombra el pedido de exámenes", () => {
    expect(mensajeDocumento({ tipo: "examenes", paciente: "Luis", centro: "X", codigo: "PE-1" })).toContain("pedido de exámenes PE-1");
  });
});

describe("rutaPdfCompartible", () => {
  const ok = "centros/c1/pacientes/p1/recetas/Receta_a_2026-12-18.pdf";
  it("acepta un PDF del propio centro", () => {
    expect(rutaPdfCompartible(ok, "c1")).toBe(true);
  });
  it("rechaza otro centro", () => {
    expect(rutaPdfCompartible(ok, "c2")).toBe(false);
  });
  it("rechaza rutas privadas, traversal y no PDF", () => {
    expect(rutaPdfCompartible("assets-privados/firmas/u1/cert.pdf", "c1")).toBe(false);
    expect(rutaPdfCompartible("centros/c1/pacientes/../x/y/z.pdf", "c1")).toBe(false);
    expect(rutaPdfCompartible("centros/c1/pacientes/p1/adjuntos/foto.png", "c1")).toBe(false);
    expect(rutaPdfCompartible("centros/c1/pacientes/p1//a.pdf", "c1")).toBe(false);
    expect(rutaPdfCompartible("centros/c1/pacientes/p1/a/b/c.pdf", "c1")).toBe(false);
  });
  it("rechaza centroId vacío", () => {
    expect(rutaPdfCompartible("centros//pacientes/p1/a/b.pdf", "")).toBe(false);
  });
});
