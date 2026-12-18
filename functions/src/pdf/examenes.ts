import { armarSecciones, separarDiagnosticos, type Centro, type Paciente } from "@cident/shared";
import {
  PAGE_MARGIN_X,
  asegurarEspacio,
  bloqueTexto,
  cm,
  crearDocumento,
  dibujarEncabezado,
  dibujarPie,
  type ProfesionalPdf,
} from "./layout.js";
import type { SelloFirma } from "./selloFirma.js";

export interface DatosPedidoExamenesPdf {
  centro: Centro;
  profesional: ProfesionalPdf;
  paciente: Paciente;
  pedido: {
    fecha: string;
    examenes: string[];
    piezas: Record<string, string>;
    otros: string;
    diagnostico: string;
    indicaciones: string;
    codigoUnico: string;
  };
  firma: Buffer | null;
  sello?: SelloFirma | null;
  logo: Buffer | null;
}

export function generarPdfPedidoExamenes(datos: DatosPedidoExamenesPdf): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = crearDocumento();
    const buffers: Buffer[] = [];
    doc.on("data", (chunk) => buffers.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(buffers)));
    doc.on("error", reject);

    const anchoUtil = doc.page.width - 2 * PAGE_MARGIN_X;
    let y = dibujarEncabezado(doc, "PEDIDO DE EXÁMENES", datos.logo);

    doc
      .fontSize(10)
      .fillColor("#333333")
      .font("Regular")
      .text(`Código: ${datos.pedido.codigoUnico}`, PAGE_MARGIN_X, y, { continued: true })
      .text(`   Fecha: ${datos.pedido.fecha}`);
    y = doc.y + cm(0.3);

    y = bloqueTexto(
      doc,
      PAGE_MARGIN_X,
      y,
      anchoUtil,
      "PACIENTE",
      `${datos.paciente.apellidos} ${datos.paciente.nombres}  —  Cédula: ${datos.paciente.cedula}`,
    );

    const diagnosticos = separarDiagnosticos(datos.pedido.diagnostico);
    if (diagnosticos.length > 0) {
      y = asegurarEspacio(doc, y, cm(3));
      y = bloqueTexto(doc, PAGE_MARGIN_X, y, anchoUtil, "DIAGNÓSTICO", diagnosticos.join("\n"));
    }

    for (const seccion of armarSecciones(datos.pedido)) {
      y = asegurarEspacio(doc, y, cm(3));
      y = bloqueTexto(
        doc,
        PAGE_MARGIN_X,
        y,
        anchoUtil,
        seccion.titulo.toUpperCase(),
        seccion.items.map((i) => `•  ${i}`).join("\n"),
      );
    }

    if (datos.pedido.indicaciones) {
      y = asegurarEspacio(doc, y, cm(3));
      bloqueTexto(doc, PAGE_MARGIN_X, y, anchoUtil, "INDICACIONES", datos.pedido.indicaciones);
    }

    dibujarPie(doc, datos.centro, datos.profesional, datos.firma, datos.sello);

    doc.end();
  });
}
