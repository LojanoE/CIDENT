import type { PedidoExamenesInput } from "@cident/shared";
import {
  CATALOGO_EXAMENES,
  GRUPOS_EXAMEN,
  TITULO_GRUPO_EXAMEN,
  armarSecciones,
  pedidoExamenesSchema,
  separarDiagnosticos,
  unirDiagnosticos,
} from "@cident/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button, Field, Input, Textarea, useToast } from "../../components/ui";
import { mensajeError } from "../../lib/mensajeError";
import { useAtencion } from "../atenciones/useAtencion";
import { useFirmaDocumento } from "../firma/useFirmaDocumento";
import { Cie10Campo } from "./Cie10Campo";
import { generarPedidoExamenes } from "./documentosApi";

const porDefecto: PedidoExamenesInput = { examenes: [], piezas: {}, otros: "", diagnostico: "", indicaciones: "" };

/** Pedido de radiografías, cefalometría y exámenes de sangre: casillas por grupo + texto libre. */
export function PedidoExamenesForm({ patientId, visitId }: { patientId: string; visitId: string }) {
  const toast = useToast();
  const { conFirma, dialogo } = useFirmaDocumento();
  const { atencion } = useAtencion();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useForm<PedidoExamenesInput>({ resolver: zodResolver(pedidoExamenesSchema), defaultValues: porDefecto });

  const delaAtencion = unirDiagnosticos(atencion.diagnosticos ?? []);
  // El diagnóstico de la ficha se copia mientras nadie haya tocado el campo en este pedido.
  useEffect(() => {
    if (!getFieldState("diagnostico").isDirty) setValue("diagnostico", delaAtencion);
  }, [delaAtencion, getFieldState, setValue]);

  const valores = watch();
  const marcados = new Set(valores.examenes);

  const alternar = (id: string) => {
    const nuevos = marcados.has(id) ? valores.examenes.filter((e) => e !== id) : [...valores.examenes, id];
    setValue("examenes", nuevos, { shouldDirty: true, shouldValidate: true });
  };

  const enviar = async (values: PedidoExamenesInput) => {
    // Solo viajan las piezas de los exámenes que siguen marcados.
    const piezas = Object.fromEntries(Object.entries(values.piezas).filter(([id]) => values.examenes.includes(id)));
    try {
      const emitido = await conFirma((firmaElectronica) =>
        generarPedidoExamenes({ ...values, piezas, patientId, visitId, firmaElectronica }),
      );
      if (!emitido) return; // canceló la firma
      reset({ ...porDefecto, diagnostico: delaAtencion });
      toast.ok("Pedido de exámenes generado.");
    } catch (err) {
      toast.error(mensajeError(err));
    }
  };

  const secciones = armarSecciones(valores);

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="space-y-4">
      {dialogo}
      <Field label="Diagnóstico (CIE-10)" hint="Viene de la ficha de la atención; puedes cambiarlo aquí.">
        <Cie10Campo
          value={separarDiagnosticos(valores.diagnostico)}
          onChange={(v) => setValue("diagnostico", unirDiagnosticos(v), { shouldDirty: true })}
        />
      </Field>

      {GRUPOS_EXAMEN.map((grupo) => (
        <fieldset key={grupo} className="space-y-2">
          <legend className="text-sm font-medium">{TITULO_GRUPO_EXAMEN[grupo]}</legend>
          <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {CATALOGO_EXAMENES.filter((e) => e.grupo === grupo).map((e) => (
              <div key={e.id} className="space-y-1">
                <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0"
                    checked={marcados.has(e.id)}
                    onChange={() => alternar(e.id)}
                  />
                  {e.etiqueta}
                </label>
                {e.pidePiezas && marcados.has(e.id) && (
                  <Input
                    aria-label={`Piezas o zona: ${e.etiqueta}`}
                    placeholder="Piezas / zona (ej.: 1.6 y 2.5)"
                    {...register(`piezas.${e.id}` as const)}
                  />
                )}
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      {errors.examenes?.message && (
        <p role="alert" className="text-sm text-danger">
          {errors.examenes.message}
        </p>
      )}

      <Field label="Otros exámenes" hint="Uno por línea.">
        <Textarea rows={2} {...register("otros")} />
      </Field>
      <Field label="Indicaciones" hint="Ej.: acudir en ayunas, llevar el pedido al laboratorio.">
        <Textarea rows={2} {...register("indicaciones")} />
      </Field>

      {secciones.length > 0 && (
        <div className="space-y-2 rounded-md border border-line bg-accent-wash p-3 text-sm text-ink-soft">
          <p className="text-xs font-medium uppercase tracking-wide">Así se leerá</p>
          {secciones.map((s) => (
            <div key={s.titulo}>
              <p className="font-medium text-ink">{s.titulo}</p>
              <ul className="list-disc pl-5">
                {s.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <Button type="submit" loading={isSubmitting}>
        Generar pedido de exámenes
      </Button>
    </form>
  );
}
