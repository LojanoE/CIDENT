import type { Certificado, Consentimiento, Paciente, PedidoExamenes, CertificadoInput, EstadoPresupuesto, Presupuesto, Receta, RecetaInput } from "@cident/shared";
import { ESTADOS_PRESUPUESTO, alertasAnamnesis, certificadoSchema, recetaSchema, resumenPedido, separarDiagnosticos, textoCertificado, unirDiagnosticos } from "@cident/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { onSnapshot, query, where } from "firebase/firestore";
import { AlertTriangle, Download, FileText } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../app/AuthProvider";
import { Badge, Button, Card, CardBody, Field, Input, Select, Textarea, useToast, type TonoBadge } from "../../components/ui";
import { mensajeError } from "../../lib/mensajeError";
import { obtenerUrlDescarga } from "../adjuntos/adjuntosApi";
import { useAtencion } from "../atenciones/useAtencion";
import { obtenerPaciente } from "../pacientes/pacientesApi";
import { importarPresupuestoAceptado } from "../plan/planApi";
import { useFirmaDocumento } from "../firma/useFirmaDocumento";
import { useCentroActual } from "../centros/centrosApi";
import { BotonWhatsAppDocumento, type DatosWhatsApp } from "./BotonWhatsAppDocumento";
import { Cie10Campo } from "./Cie10Campo";
import { ConsentimientoForm } from "./ConsentimientoForm";
import { PedidoExamenesForm } from "./PedidoExamenesForm";
import { PresupuestoForm } from "./PresupuestoForm";
import {
  actualizarEstadoPresupuesto,
  certificadosCollection,
  consentimientosCollection,
  generarCertificado,
  generarReceta,
  generarResumenAtencion,
  pedidosExamenesCollection,
  presupuestosCollection,
  recetasCollection,
} from "./documentosApi";

const recetaPorDefecto: RecetaInput = {
  diagnostico: "",
  indicaciones: "",
  medicamentos: "",
  recomendaciones: "",
};

const certificadoPorDefecto: CertificadoInput = {
  diagnosticoCie10: "",
  compromiso: "",
  piezas: "",
  procedimiento: "",
  recomendacion: "",
  motivo: "",
  observaciones: "",
};

function RecetaForm({ patientId, visitId }: { patientId: string; visitId: string }) {
  const toast = useToast();
  const { conFirma, dialogo } = useFirmaDocumento();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  useEffect(() => {
    let vigente = true;
    obtenerPaciente(patientId)
      .then((p) => vigente && setPaciente(p))
      .catch(() => undefined); // Las alertas son un aviso extra: sin ellas la receta se puede generar igual.
    return () => {
      vigente = false;
    };
  }, [patientId]);
  const alertas = paciente ? alertasAnamnesis(paciente.anamnesis, paciente.alergias).filter((a) => a.nivel === "alta") : [];
  const {
    register,
    handleSubmit,
    reset,
    getFieldState,
    formState: { errors, isSubmitting },
    watch,
    setValue,
  } = useForm<RecetaInput>({ resolver: zodResolver(recetaSchema), defaultValues: recetaPorDefecto });
  const diagnostico = watch("diagnostico");
  const { atencion } = useAtencion();
  const delaAtencion = unirDiagnosticos(atencion.diagnosticos ?? []);
  // El diagnóstico de la ficha se copia mientras nadie haya tocado el campo en esta receta.
  useEffect(() => {
    if (!getFieldState("diagnostico").isDirty) setValue("diagnostico", delaAtencion);
  }, [delaAtencion, getFieldState, setValue]);

  const enviar = async (values: RecetaInput) => {
    try {
      const emitida = await conFirma((firmaElectronica) =>
        generarReceta({ ...values, patientId, visitId, firmaElectronica }),
      );
      if (!emitida) return; // canceló la firma
      reset({ ...recetaPorDefecto, diagnostico: delaAtencion });
      toast.ok("Receta generada.");
    } catch (err) {
      toast.error(mensajeError(err));
    }
  };

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="space-y-3">
      {dialogo}
      {alertas.length > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
          <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Tener en cuenta al recetar: {alertas.map((a) => a.texto).join(" · ")}</span>
        </div>
      )}
      <Field
        label="Diagnóstico (CIE-10)"
        hint="Viene de la ficha de la atención; puedes cambiarlo aquí."
        error={errors.diagnostico?.message}
      >
        <Cie10Campo
          value={separarDiagnosticos(diagnostico)}
          onChange={(v) => setValue("diagnostico", unirDiagnosticos(v), { shouldDirty: true })}
        />
      </Field>
      <Field label="Indicaciones" error={errors.indicaciones?.message}>
        <Textarea rows={2} {...register("indicaciones")} />
      </Field>
      <Field label="Medicamentos" error={errors.medicamentos?.message}>
        <Textarea rows={2} {...register("medicamentos")} />
      </Field>
      <Field label="Recomendaciones" error={errors.recomendaciones?.message}>
        <Textarea rows={2} {...register("recomendaciones")} />
      </Field>
      <Button type="submit" loading={isSubmitting}>
        Generar receta
      </Button>
    </form>
  );
}

function CertificadoForm({ patientId, visitId }: { patientId: string; visitId: string }) {
  const toast = useToast();
  const { conFirma, dialogo } = useFirmaDocumento();
  const { atencion } = useAtencion();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  useEffect(() => {
    let vigente = true;
    obtenerPaciente(patientId)
      .then((p) => vigente && setPaciente(p))
      .catch(() => undefined); // La vista previa es un extra: sin ella el certificado se genera igual.
    return () => {
      vigente = false;
    };
  }, [patientId]);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useForm<CertificadoInput>({ resolver: zodResolver(certificadoSchema), defaultValues: certificadoPorDefecto });
  const delaAtencion = unirDiagnosticos(atencion.diagnosticos ?? []);
  // El diagnóstico de la ficha se copia mientras nadie haya tocado el campo en este certificado.
  useEffect(() => {
    if (!getFieldState("diagnosticoCie10").isDirty) setValue("diagnosticoCie10", delaAtencion);
  }, [delaAtencion, getFieldState, setValue]);

  const enviar = async (values: CertificadoInput) => {
    try {
      const emitido = await conFirma((firmaElectronica) =>
        generarCertificado({ ...values, patientId, visitId, firmaElectronica }),
      );
      if (!emitido) return; // canceló la firma
      reset({ ...certificadoPorDefecto, diagnosticoCie10: delaAtencion });
      toast.ok("Certificado generado.");
    } catch (err) {
      toast.error(mensajeError(err));
    }
  };

  const valores = watch();
  const vistaPrevia = paciente
    ? textoCertificado({
        paciente: { nombres: paciente.nombres, apellidos: paciente.apellidos, cedula: paciente.cedula },
        fechaAtencion: atencion.fecha,
        diagnosticoCie10: valores.diagnosticoCie10,
        compromiso: valores.compromiso,
        piezas: valores.piezas,
        procedimiento: valores.procedimiento,
        recomendacion: valores.recomendacion,
      })
    : null;

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="space-y-3">
      {dialogo}
      <Field label="Diagnóstico (CIE-10)" hint="Viene de la ficha de la atención; puedes cambiarlo aquí." error={errors.diagnosticoCie10?.message}>
        <Cie10Campo
          value={separarDiagnosticos(valores.diagnosticoCie10)}
          onChange={(v) => setValue("diagnosticoCie10", unirDiagnosticos(v), { shouldDirty: true })}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="% de compromiso" hint="Ej.: 30" error={errors.compromiso?.message}>
          <Input inputMode="decimal" {...register("compromiso")} />
        </Field>
        <Field label="Pieza(s) dental(es)" hint="Ej.: 1.6 y 2.5" error={errors.piezas?.message}>
          <Input {...register("piezas")} />
        </Field>
      </div>
      <Field label="Procedimiento realizado" hint="Completa «Se procedió a realizar…»." error={errors.procedimiento?.message}>
        <Textarea rows={2} {...register("procedimiento")} />
      </Field>
      <Field label="Recomendación" hint="Completa «Se recomienda…»." error={errors.recomendacion?.message}>
        <Textarea rows={2} {...register("recomendacion")} />
      </Field>
      {vistaPrevia && (
        <div className="space-y-2 rounded-md border border-line bg-accent-wash p-3 text-sm text-ink-soft">
          <p className="text-xs font-medium uppercase tracking-wide">Así se leerá</p>
          {[...vistaPrevia.cuerpo, vistaPrevia.cierre].map((parrafo) => (
            <p key={parrafo}>{parrafo}</p>
          ))}
        </div>
      )}
      <Button type="submit" loading={isSubmitting}>
        Generar certificado
      </Button>
    </form>
  );
}

function ResumenAtencionBoton({
  patientId,
  visitId,
  whatsapp,
}: {
  patientId: string;
  visitId: string;
  whatsapp: Omit<DatosWhatsApp, "tipo">;
}) {
  const toast = useToast();
  const { conFirma, dialogo } = useFirmaDocumento();
  const [generando, setGenerando] = useState(false);

  const generar = async () => {
    setGenerando(true);
    try {
      const resumen = await conFirma((firmaElectronica) =>
        generarResumenAtencion({ patientId, visitId, firmaElectronica }),
      );
      if (!resumen) return; // canceló la firma
      const { storagePath } = resumen;
      const url = await obtenerUrlDescarga(storagePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(mensajeError(err));
    } finally {
      setGenerando(false);
    }
  };

  // Genera el resumen (con firma) y devuelve su ruta para compartirlo; `null` si se canceló la firma.
  const generarParaCompartir = async () => {
    const resumen = await conFirma((firmaElectronica) =>
      generarResumenAtencion({ patientId, visitId, firmaElectronica }),
    );
    return resumen ? resumen.storagePath : null;
  };

  return (
    <>
      {dialogo}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" loading={generando} onClick={generar}>
          <FileText aria-hidden className="h-4 w-4" />
          Generar resumen de atención (PDF)
        </Button>
        <BotonWhatsAppDocumento
          {...whatsapp}
          tipo="resumen"
          resolverRuta={generarParaCompartir}
          etiqueta="Enviar por WhatsApp"
          variant="secondary"
        />
      </div>
    </>
  );
}

const ETIQUETA_ESTADO: Record<EstadoPresupuesto, string> = {
  pendiente: "Pendiente",
  aceptado: "Aceptado",
  rechazado: "Rechazado",
};
const TONO_ESTADO: Record<EstadoPresupuesto, TonoBadge> = { pendiente: "warn", aceptado: "ok", rechazado: "danger" };

/** Estado del presupuesto: editable aunque la atención esté finalizada (el paciente decide después). */
function EstadoDelPresupuesto({ presupuesto, editable }: { presupuesto: Presupuesto; editable: boolean }) {
  const toast = useToast();
  const { sesion } = useAuth();

  const pagado = presupuesto.pagado ?? 0;
  // Con cobros registrados el estado queda fijo (también lo exigen las rules): hay que anular los pagos primero.
  if (!editable || !sesion || pagado > 0) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Badge tone={TONO_ESTADO[presupuesto.estado]}>{ETIQUETA_ESTADO[presupuesto.estado]}</Badge>
        {presupuesto.estado === "aceptado" && (
          <Link to={`/pacientes/${presupuesto.patientId}/pagos`} className="text-13 text-accent hover:underline">
            Pagado $ {pagado.toFixed(2)} · Saldo $ {(presupuesto.total - pagado).toFixed(2)}
          </Link>
        )}
      </div>
    );
  }
  return (
    <Select
      aria-label={`Estado de ${presupuesto.codigoUnico}`}
      value={presupuesto.estado}
      className="min-w-32"
      onChange={async (e) => {
        const nuevo = e.target.value as EstadoPresupuesto;
        try {
          await actualizarEstadoPresupuesto(presupuesto.patientId, presupuesto.id, nuevo, sesion.uid);
        } catch (err) {
          toast.error(mensajeError(err));
          return;
        }
        // Aceptar un presupuesto lo lleva al plan de tratamiento; rechazarlo no toca el plan.
        if (nuevo !== "aceptado") return;
        try {
          const n = await importarPresupuestoAceptado(presupuesto, sesion.uid);
          if (n > 0) toast.ok(`${n} ${n === 1 ? "tratamiento agregado" : "tratamientos agregados"} al plan.`);
        } catch (err) {
          toast.error(`El presupuesto quedó aceptado, pero no se pudo agregar al plan: ${mensajeError(err)}`);
        }
      }}
    >
      {ESTADOS_PRESUPUESTO.map((e) => (
        <option key={e} value={e}>
          {ETIQUETA_ESTADO[e]}
        </option>
      ))}
    </Select>
  );
}

function ListaDocumentos<
  T extends { id: string; fecha: string; codigoUnico: string; archivo: { storagePath: string; nombre: string } },
>({
  titulo,
  documentos,
  etiqueta,
  acciones,
  whatsapp,
}: {
  titulo: string;
  documentos: T[];
  etiqueta: (doc: T) => string;
  acciones?: (doc: T) => ReactNode;
  whatsapp?: DatosWhatsApp;
}) {
  const toast = useToast();
  const idTitulo = useId();

  const descargar = async (doc: T) => {
    try {
      const url = await obtenerUrlDescarga(doc.archivo.storagePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(mensajeError(err));
    }
  };

  return (
    <section aria-labelledby={idTitulo} className="space-y-2">
      <h4 id={idTitulo} className="text-sm font-medium">
        {titulo}
      </h4>
      {documentos.length === 0 ? (
        <p className="text-sm text-ink-soft">Todavía no se han generado.</p>
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line">
          {documentos.map((doc) => (
            <li key={doc.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-mono font-medium">{doc.codigoUnico}</p>
                <p className="truncate text-13 text-ink-soft">
                  {doc.fecha} · {etiqueta(doc)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {acciones?.(doc)}
                {whatsapp && (
                  <BotonWhatsAppDocumento {...whatsapp} storagePath={doc.archivo.storagePath} codigo={doc.codigoUnico} />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Descargar ${doc.codigoUnico}`}
                  onClick={() => descargar(doc)}
                >
                  <Download aria-hidden className="h-4 w-4" />
                  Descargar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Pestaña «Documentos»: emite recetas y certificados, y lista lo ya emitido en esta atención. */
export function DocumentosPanel() {
  const { patientId, visitId } = useParams<{ patientId: string; visitId: string }>();
  const { atencion } = useAtencion();
  const centroId = atencion.centroId;
  const soloLectura = atencion.estado !== "draft";

  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [certificados, setCertificados] = useState<Certificado[]>([]);
  const [pedidos, setPedidos] = useState<PedidoExamenes[]>([]);
  const [consentimientos, setConsentimientos] = useState<Consentimiento[]>([]);
  const [presupuestos, setPresupuestos] = useState<Presupuesto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const centro = useCentroActual(centroId);

  useEffect(() => {
    if (!patientId) return;
    let vigente = true;
    obtenerPaciente(patientId)
      .then((p) => vigente && setPaciente(p))
      .catch(() => undefined); // Sin el paciente el envío funciona igual, solo que sin elegir su chat.
    return () => {
      vigente = false;
    };
  }, [patientId]);

  const datosWhatsApp = {
    paciente: paciente ? { nombre: `${paciente.nombres} ${paciente.apellidos}`, telefono: paciente.telefono } : null,
    centro: centro.nombre ?? "",
  };

  useEffect(() => {
    if (!patientId || !visitId) return;
    const q = query(
      recetasCollection(patientId),
      where("visitId", "==", visitId),
      where("centroId", "==", centroId),
    );
    return onSnapshot(
      q,
      (snap) => {
        const lista = snap.docs.map((d) => d.data() as Receta);
        lista.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setRecetas(lista);
      },
      (err) => setError(mensajeError(err)),
    );
  }, [patientId, visitId, centroId]);

  useEffect(() => {
    if (!patientId || !visitId) return;
    const q = query(
      certificadosCollection(patientId),
      where("visitId", "==", visitId),
      where("centroId", "==", centroId),
    );
    return onSnapshot(
      q,
      (snap) => {
        const lista = snap.docs.map((d) => d.data() as Certificado);
        lista.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setCertificados(lista);
      },
      (err) => setError(mensajeError(err)),
    );
  }, [patientId, visitId, centroId]);

  useEffect(() => {
    if (!patientId || !visitId) return;
    const q = query(
      pedidosExamenesCollection(patientId),
      where("visitId", "==", visitId),
      where("centroId", "==", centroId),
    );
    return onSnapshot(
      q,
      (snap) => {
        const lista = snap.docs.map((d) => d.data() as PedidoExamenes);
        lista.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setPedidos(lista);
      },
      (err) => setError(mensajeError(err)),
    );
  }, [patientId, visitId, centroId]);

  useEffect(() => {
    if (!patientId || !visitId) return;
    const q = query(
      consentimientosCollection(patientId),
      where("visitId", "==", visitId),
      where("centroId", "==", centroId),
    );
    return onSnapshot(
      q,
      (snap) => {
        const lista = snap.docs.map((d) => d.data() as Consentimiento);
        lista.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setConsentimientos(lista);
      },
      (err) => setError(mensajeError(err)),
    );
  }, [patientId, visitId, centroId]);

  useEffect(() => {
    if (!patientId || !visitId) return;
    const q = query(
      presupuestosCollection(patientId),
      where("visitId", "==", visitId),
      where("centroId", "==", centroId),
    );
    return onSnapshot(
      q,
      (snap) => {
        const lista = snap.docs.map((d) => d.data() as Presupuesto);
        lista.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setPresupuestos(lista);
      },
      (err) => setError(mensajeError(err)),
    );
  }, [patientId, visitId, centroId]);

  if (!patientId || !visitId) return null;

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardBody className="space-y-4">
            <h3 className="text-base font-semibold">Receta</h3>
            {!soloLectura && <RecetaForm patientId={patientId} visitId={visitId} />}
            <ListaDocumentos
              titulo="Recetas emitidas"
              documentos={recetas}
              etiqueta={(r) => r.diagnostico || "—"}
              whatsapp={{ ...datosWhatsApp, tipo: "receta" }}
            />
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4">
            <h3 className="text-base font-semibold">Certificado</h3>
            {!soloLectura && <CertificadoForm patientId={patientId} visitId={visitId} />}
            <ListaDocumentos
              titulo="Certificados emitidos"
              documentos={certificados}
              etiqueta={(c) => c.motivo || "—"}
              whatsapp={{ ...datosWhatsApp, tipo: "certificado" }}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardBody className="space-y-4">
          <h3 className="text-base font-semibold">Pedido de exámenes</h3>
          {!soloLectura && <PedidoExamenesForm patientId={patientId} visitId={visitId} />}
          <ListaDocumentos
            titulo="Pedidos emitidos"
            documentos={pedidos}
            etiqueta={(p) => resumenPedido(p)}
            whatsapp={{ ...datosWhatsApp, tipo: "examenes" }}
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <h3 className="text-base font-semibold">Consentimiento informado</h3>
          {!soloLectura && <ConsentimientoForm patientId={patientId} visitId={visitId} />}
          <ListaDocumentos
            titulo="Consentimientos firmados"
            documentos={consentimientos}
            etiqueta={(c) => `${c.titulo} · ${c.tratamiento}`}
            whatsapp={{ ...datosWhatsApp, tipo: "consentimiento" }}
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <h3 className="text-base font-semibold">Presupuesto</h3>
          {!soloLectura && <PresupuestoForm patientId={patientId} visitId={visitId} centroId={centroId} />}
          <ListaDocumentos
            titulo="Presupuestos emitidos"
            documentos={presupuestos}
            etiqueta={(p) =>
              `Total $ ${p.total.toFixed(2)} · ${p.lineas.length} ${p.lineas.length === 1 ? "tratamiento" : "tratamientos"}`
            }
            acciones={(p) => <EstadoDelPresupuesto presupuesto={p} editable={atencion.estado !== "anulada"} />}
            whatsapp={{ ...datosWhatsApp, tipo: "presupuesto" }}
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">Resumen de la atención</h3>
            <p className="text-13 text-ink-soft">Un PDF con la ficha, el odontograma y los índices de esta atención.</p>
          </div>
          <ResumenAtencionBoton patientId={patientId} visitId={visitId} whatsapp={datosWhatsApp} />
        </CardBody>
      </Card>
    </div>
  );
}
