import type { Cita } from "@cident/shared";
import { describe, expect, it } from "vitest";
import { proximaCita } from "./proximaCita";

const c = (id: string, inicio: string, fin: string, estado: Cita["estado"] = "pendiente") =>
  ({ appointmentId: id, inicio, fin, estado }) as Cita;

describe("proximaCita", () => {
  const citas = [
    c("pasada", "2026-12-11T08:00", "2026-12-11T09:00"),
    c("atendida", "2026-12-11T09:00", "2026-12-11T10:00", "atendida"),
    c("curso", "2026-12-11T10:00", "2026-12-11T11:00", "confirmada"),
    c("cancelada", "2026-12-11T10:30", "2026-12-11T11:00", "cancelada"),
    c("luego", "2026-12-11T15:00", "2026-12-11T16:00"),
  ];
  it("incluye la cita en curso", () => {
    expect(proximaCita(citas, "2026-12-11T10:20")?.appointmentId).toBe("curso");
  });
  it("salta las terminadas, atendidas y canceladas", () => {
    expect(proximaCita(citas, "2026-12-11T11:30")?.appointmentId).toBe("luego");
  });
  it("devuelve null si no queda ninguna", () => {
    expect(proximaCita(citas, "2026-12-11T18:00")).toBeNull();
  });
});
