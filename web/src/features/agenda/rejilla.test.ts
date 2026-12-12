import type { Cita } from "@cident/shared";
import { describe, expect, it } from "vitest";
import { aHora, aMinutos, geometriaCita, limitesRejilla, repartirEnCarriles } from "./rejilla";

function cita(id: string, inicio: string, fin: string): Cita {
  return { appointmentId: id, inicio, fin, estado: "pendiente" } as Cita;
}

describe("rejilla", () => {
  it("convierte horas y minutos", () => {
    expect(aMinutos("08:30")).toBe(510);
    expect(aHora(510)).toBe("08:30");
  });

  it("reparte en carriles las citas que se pisan y deja solas las que no", () => {
    const r = repartirEnCarriles([
      cita("a", "2026-12-14T09:00", "2026-12-14T10:00"),
      cita("b", "2026-12-14T09:30", "2026-12-14T10:30"),
      cita("c", "2026-12-14T11:00", "2026-12-14T11:30"),
    ]);
    const por = Object.fromEntries(r.map((p) => [p.cita.appointmentId, p]));
    expect(por.a).toMatchObject({ carril: 0, carriles: 2 });
    expect(por.b).toMatchObject({ carril: 1, carriles: 2 });
    expect(por.c).toMatchObject({ carril: 0, carriles: 1 });
  });

  it("amplía los límites con citas fuera de horario", () => {
    expect(limitesRejilla([])).toEqual({ desde: 8 * 60, hasta: 20 * 60 });
    const l = limitesRejilla([
      cita("a", "2026-12-14T06:15", "2026-12-14T07:00"),
      cita("b", "2026-12-15T21:00", "2026-12-15T21:30"),
    ]);
    expect(l).toEqual({ desde: 6 * 60, hasta: 22 * 60 });
  });

  it("una cita que cruza medianoche llega al final del día", () => {
    expect(limitesRejilla([cita("a", "2026-12-14T23:00", "2026-12-15T00:30")]).hasta).toBe(24 * 60);
  });

  it("calcula posición y alto con un mínimo", () => {
    expect(geometriaCita(cita("a", "2026-12-14T09:00", "2026-12-14T10:00"), 8 * 60)).toEqual({ top: 72, height: 72 });
    expect(geometriaCita(cita("b", "2026-12-14T09:00", "2026-12-14T09:05"), 8 * 60).height).toBe(22);
  });
});
