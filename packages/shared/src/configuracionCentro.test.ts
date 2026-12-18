import { describe, expect, it } from "vitest";
import {
  actualizarCentroCompletoSchema,
  consentimientoCentroSchema,
  horarioSchema,
  precioDeCatalogo,
  variablesDesconocidas,
} from "./configuracionCentro.js";
import { armarConsentimiento } from "./consentimiento.js";
import { crearCentroSchema } from "./schemas.js";

const horarioOk = { diasHabiles: [2, 1, 2, 3], horaApertura: "09:00", horaCierre: "13:00", franjaMin: 30 };

describe("horarioSchema", () => {
  it("acepta un horario válido y normaliza los días", () => {
    const r = horarioSchema.parse(horarioOk);
    expect(r.diasHabiles).toEqual([1, 2, 3]);
  });
  it("exige al menos un día hábil", () => {
    expect(horarioSchema.safeParse({ ...horarioOk, diasHabiles: [] }).success).toBe(false);
  });
  it("exige cierre posterior a la apertura", () => {
    expect(horarioSchema.safeParse({ ...horarioOk, horaCierre: "09:00" }).success).toBe(false);
    expect(horarioSchema.safeParse({ ...horarioOk, horaCierre: "08:00" }).success).toBe(false);
  });
  it("rechaza franjas fuera del conjunto permitido y horas mal formadas", () => {
    expect(horarioSchema.safeParse({ ...horarioOk, franjaMin: 25 }).success).toBe(false);
    expect(horarioSchema.safeParse({ ...horarioOk, horaApertura: "9:00" }).success).toBe(false);
  });
});

describe("consentimientos del centro", () => {
  const texto = "Yo, {paciente}, autorizo a {profesional} de {centro} a realizar {tratamiento}.";
  it("detecta variables desconocidas", () => {
    expect(variablesDesconocidas(texto)).toEqual([]);
    expect(variablesDesconocidas("Hola {nombre} y {paciente} {otra}")).toEqual(["nombre", "otra"]);
  });
  it("rechaza textos con variables inexistentes o demasiado cortos", () => {
    expect(consentimientoCentroSchema.safeParse({ titulo: "Mi consentimiento", texto }).success).toBe(true);
    expect(consentimientoCentroSchema.safeParse({ titulo: "Mi consentimiento", texto: `${texto} {x}` }).success).toBe(false);
    expect(consentimientoCentroSchema.safeParse({ titulo: "Mi consentimiento", texto: "corto" }).success).toBe(false);
  });
  it("armarConsentimiento usa el texto propio del centro", () => {
    const datos = { paciente: "Ana", cedula: "1", tratamiento: "limpieza", profesional: "Dr. X", centro: "C" };
    expect(armarConsentimiento("general", datos, "Hola {paciente} en {centro}")).toBe("Hola Ana en C");
    expect(armarConsentimiento("general", datos)).toContain("Ana");
  });
  it("el schema del centro acepta null (restaurar) por plantilla", () => {
    const r = actualizarCentroCompletoSchema.parse({ centroId: "a", consentimientos: { extraccion: null } });
    expect(r.consentimientos).toEqual({ extraccion: null });
  });
});

describe("precioDeCatalogo", () => {
  it("prefiere el precio del centro, luego el último presupuestado y por fin el campo viejo", () => {
    expect(precioDeCatalogo({ precio: 25, ultimoPrecio: 30, precioUnitario: 40 })).toBe(25);
    expect(precioDeCatalogo({ ultimoPrecio: 30, precioUnitario: 40 })).toBe(30);
    expect(precioDeCatalogo({ precioUnitario: 40 })).toBe(40);
    expect(precioDeCatalogo({})).toBe(0);
  });
});

describe("crearCentroSchema", () => {
  it("normaliza el identificador y aplica valores por defecto", () => {
    const r = crearCentroSchema.parse({ centroId: " Centro-Norte ", nombre: "Norte" });
    expect(r).toEqual({ centroId: "centro-norte", nombre: "Norte", direccion: "", telefono: "" });
  });
  it("rechaza identificadores inválidos o reservados", () => {
    for (const centroId of ["ab", "con espacio", "-x-", "a--b", "plataforma", "Ñandú"]) {
      expect(crearCentroSchema.safeParse({ centroId, nombre: "X" }).success, centroId).toBe(false);
    }
  });
});
