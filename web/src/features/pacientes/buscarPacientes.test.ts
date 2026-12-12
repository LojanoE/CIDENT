import type { Paciente } from "@cident/shared";
import { describe, expect, it } from "vitest";
import { buscarPacientes } from "./buscarPacientes";

function pac(id: string, apellidos: string, nombres: string, cedula: string): Paciente {
  return {
    patientId: id,
    apellidos,
    nombres,
    cedula,
    apellidosLower: apellidos.toLowerCase(),
    nombresLower: nombres.toLowerCase(),
  } as Paciente;
}

const lista = [
  pac("1", "Pérez", "Ana", "0102030405"),
  pac("2", "Pérez", "Luis", "0999888777"),
  pac("3", "Mora", "Ana María", "1710101010"),
];

describe("buscarPacientes", () => {
  it("devuelve vacío sin texto", () => {
    expect(buscarPacientes(lista, "   ")).toEqual([]);
  });
  it("encuentra por apellido, nombre y cédula", () => {
    expect(buscarPacientes(lista, "mora").map((p) => p.patientId)).toEqual(["3"]);
    expect(buscarPacientes(lista, "ana").map((p) => p.patientId)).toEqual(["1", "3"]);
    expect(buscarPacientes(lista, "0999").map((p) => p.patientId)).toEqual(["2"]);
  });
  it("combina palabras en cualquier orden", () => {
    expect(buscarPacientes(lista, "ana perez").map((p) => p.patientId)).toEqual(["1"]);
  });
  it("respeta el máximo", () => {
    expect(buscarPacientes(lista, "a", 2)).toHaveLength(2);
  });
});
