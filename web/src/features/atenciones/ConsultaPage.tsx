import { atencionSchema, type Atencion } from "@cident/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import { Card, CardBody, ConfirmarDialog, Field, Input, Textarea } from "../../components/ui";
import { useAutoguardado } from "../../lib/useAutoguardado";
import { useGuardaCambios } from "../../lib/useGuardaCambios";
import { Cie10Campo } from "../documentos/Cie10Campo";
import { actualizarAtencion, type DatosConsulta } from "./atencionesApi";
import { useAtencion } from "./useAtencion";

/** CPO e higiene no se editan aquí: salen del odontograma. */
const consultaSchema = atencionSchema.omit({ cpo: true, indicadores: true });

function desdeAtencion(a: Atencion): DatosConsulta {
  return {
    fecha: a.fecha,
    motivo: a.motivo,
    problemaActual: a.problemaActual,
    antecedentes: a.antecedentes,
    signosVitales: a.signosVitales,
    examenEstomatognatico: a.examenEstomatognatico,
    diagnosticos: a.diagnosticos ?? [],
    notas: a.notas,
  };
}

function Seccion({ numero, titulo, extra, children }: { numero: number; titulo: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardBody className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <span
              aria-hidden
              className="flex h-6 w-6 items-center justify-center rounded-full bg-accent-wash text-xs font-semibold text-accent"
            >
              {numero}
            </span>
            {titulo}
          </h3>
          {extra}
        </div>
        {children}
      </CardBody>
    </Card>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: number }) {
  return (
    <div>
      <p className="font-mono text-lg font-medium">{valor}</p>
      <p className="text-xs text-ink-soft">{etiqueta}</p>
    </div>
  );
}

/**
 * Pestaña Consulta de una atención: anamnesis, examen, diagnóstico y notas, en el orden en que
 * el doctor atiende. Se guarda sola (ver `useAutoguardado`); el estado lo muestra el layout.
 */
export function ConsultaPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const { atencion, registrarGuardadoPendiente, reportarGuardado } = useAtencion();
  const soloLectura = atencion.estado !== "draft";

  const {
    register,
    reset,
    control,
    getValues,
    trigger,
    formState: { errors, isDirty },
  } = useForm<DatosConsulta>({
    resolver: zodResolver(consultaSchema),
    defaultValues: desdeAtencion(atencion),
  });

  // La atención llega en vivo: solo se recarga el formulario al cambiar de atención o de estado
  // (cerrar / reabrir), nunca mientras se escribe.
  const atencionRef = useRef(atencion);
  atencionRef.current = atencion;
  useEffect(() => {
    reset(desdeAtencion(atencionRef.current));
  }, [atencion.visitId, atencion.estado, reset]);

  const valores = useWatch({ control });

  const visitId = atencion.visitId;
  const { estado, guardarYa } = useAutoguardado({
    firma: JSON.stringify(valores),
    sucio: isDirty,
    activo: !soloLectura,
    guardar: async () => {
      if (!patientId) return false;
      const datos = getValues();
      const valido = consultaSchema.safeParse(datos);
      if (!valido.success) {
        void trigger(); // muestra los errores si la pantalla sigue abierta
        return false;
      }
      await actualizarAtencion(patientId, visitId, valido.data);
      // Lo guardado pasa a ser la nueva base (sin tocar lo que se siga escribiendo).
      reset(datos, { keepValues: true });
      return true;
    },
  });

  useEffect(() => {
    reportarGuardado(estado);
  }, [estado, reportarGuardado]);

  useEffect(() => {
    registrarGuardadoPendiente(soloLectura ? null : guardarYa);
    return () => registrarGuardadoPendiente(null);
  }, [registrarGuardadoPendiente, guardarYa, soloLectura]);

  // Solo se frena la salida si hay datos que no se pueden guardar (inválidos).
  const { blocker } = useGuardaCambios(estado === "invalido" && isDirty);

  const base = `/pacientes/${patientId}/atenciones/${visitId}`;

  return (
    <div className="max-w-3xl space-y-4">
      <form onSubmit={(e) => e.preventDefault()} noValidate>
        <fieldset disabled={soloLectura} className="min-w-0 space-y-4">
          <Field label="Fecha de la atención" error={errors.fecha?.message} className="sm:max-w-xs">
            <Input type="date" {...register("fecha")} />
          </Field>

          <Seccion numero={1} titulo="Motivo y problema actual">
            <Field label="Motivo de consulta" error={errors.motivo?.message}>
              <Textarea rows={2} placeholder="¿Por qué viene hoy el paciente?" {...register("motivo")} />
            </Field>
            <Field label="Problema actual" error={errors.problemaActual?.message}>
              <Textarea rows={3} {...register("problemaActual")} />
            </Field>
          </Seccion>

          <Seccion
            numero={2}
            titulo="Antecedentes y signos vitales"
            extra={
              <Link to={`/pacientes/${patientId}/ficha`} className="text-13 font-medium text-accent hover:underline">
                Ver ficha médica
              </Link>
            }
          >
            <Field label="Antecedentes" error={errors.antecedentes?.message}>
              <Textarea rows={3} {...register("antecedentes")} />
            </Field>
            <Field label="Signos vitales" hint="Ej.: PA 120/80 · FC 72 · T 36,5 °C" error={errors.signosVitales?.message}>
              <Input {...register("signosVitales")} />
            </Field>
          </Seccion>

          <Seccion numero={3} titulo="Examen y diagnóstico">
            <Field label="Examen estomatognático" error={errors.examenEstomatognatico?.message}>
              <Textarea rows={3} {...register("examenEstomatognatico")} />
            </Field>
            <Field
              label="Diagnóstico (CIE-10)"
              hint="Se elige una sola vez y se usa en la receta, el certificado y el resumen."
              error={errors.diagnosticos?.message}
            >
              <Controller
                control={control}
                name="diagnosticos"
                render={({ field }) => <Cie10Campo value={field.value} onChange={field.onChange} />}
              />
            </Field>
          </Seccion>

          <Seccion numero={4} titulo="Notas">
            <Field label="Notas / observaciones" error={errors.notas?.message}>
              <Textarea rows={3} {...register("notas")} />
            </Field>
          </Seccion>
        </fieldset>
      </form>

      <Card>
        <CardBody className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold">Del odontograma</h3>
            <Link
              to={`${base}/odontograma`}
              className="inline-flex items-center gap-1 text-13 font-medium text-accent hover:underline"
            >
              {soloLectura ? "Ver odontograma" : "Editar en el odontograma"}
              <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </Link>
          </div>
          <p className="text-13 text-ink-soft">El CPO y la higiene se calculan solos al marcar el odontograma.</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            <Dato etiqueta="C" valor={atencion.cpo.c} />
            <Dato etiqueta="P" valor={atencion.cpo.p} />
            <Dato etiqueta="O" valor={atencion.cpo.o} />
            <Dato etiqueta="CPO" valor={atencion.cpo.total} />
            <Dato etiqueta="Placa" valor={atencion.indicadores.placa} />
            <Dato etiqueta="Cálculo" valor={atencion.indicadores.calculo} />
            <Dato etiqueta="Gingivitis" valor={atencion.indicadores.gingivitis} />
          </div>
        </CardBody>
      </Card>

      <ConfirmarDialog
        open={blocker.state === "blocked"}
        title="Hay datos que no se pudieron guardar"
        description="Revisa los campos marcados en la consulta. Si sales ahora, se pierden esos cambios."
        confirmLabel="Salir sin guardar"
        cancelLabel="Revisar"
        variant="danger"
        onCancel={() => blocker.state === "blocked" && blocker.reset()}
        onConfirm={() => blocker.state === "blocked" && blocker.proceed()}
      />
    </div>
  );
}
