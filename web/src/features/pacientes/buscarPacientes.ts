import type { Paciente } from "@cident/shared";

const sinAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "");

/**
 * Busca por apellidos, nombres o cédula. Cada palabra escrita debe aparecer en
 * algún campo, así «perez ana» encuentra a «Pérez Ana» sin importar el orden.
 * Ignora mayúsculas y acentos; los campos `*Lower` ya vienen en minúsculas desde Firestore.
 */
export function buscarPacientes(pacientes: Paciente[], texto: string, max = 8): Paciente[] {
  const palabras = sinAcentos(texto.trim().toLowerCase()).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  const resultado: Paciente[] = [];
  for (const p of pacientes) {
    const pajar = sinAcentos(`${p.apellidosLower} ${p.nombresLower} ${p.cedula}`);
    if (palabras.every((w) => pajar.includes(w))) {
      resultado.push(p);
      if (resultado.length >= max) break;
    }
  }
  return resultado;
}
