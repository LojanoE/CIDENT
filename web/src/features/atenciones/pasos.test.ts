import type { Atencion } from "@cident/shared";
import { describe, expect, it } from "vitest";
import { checklistCierre, consultaCompleta, pasoDeRuta } from "./pasos";

const base = { motivo: "Dolor", examenEstomatognatico: "Normal", diagnosticos: ["K02.1"] };

describe("pasos de la atención", () => {
  it("la consulta está completa con motivo, examen y diagnóstico", () => {
    expect(consultaCompleta(base)).toBe(true);
    expect(consultaCompleta({ ...base, motivo: "  " })).toBe(false);
    expect(consultaCompleta({ ...base, diagnosticos: [] })).toBe(false);
  });

  it("la checklist marca lo que falta", () => {
    const items = checklistCierre({ ...base, examenEstomatognatico: "" } as Atencion);
    expect(items.map((i) => i.ok)).toEqual([true, false, true]);
  });

  it("deduce el paso desde la ruta", () => {
    const b = "/pacientes/p/atenciones/v";
    expect(pasoDeRuta(b, b)).toBe("consulta");
    expect(pasoDeRuta(`${b}/`, b)).toBe("consulta");
    expect(pasoDeRuta(`${b}/odontograma`, b)).toBe("odontograma");
    expect(pasoDeRuta(`${b}/adjuntos`, b)).toBe("adjuntos");
  });
});
