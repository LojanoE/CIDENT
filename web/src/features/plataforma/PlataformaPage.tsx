import { crearCentroSchema, type CrearCentroInput } from "@cident/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { httpsCallable } from "firebase/functions";
import { Building2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { functions } from "../../app/firebase";
import { PageHeader } from "../../components/layout";
import { Button, Card, CardBody, EmptyState, Field, Input, Skeleton, estiloBoton, useToast } from "../../components/ui";
import { mensajeError } from "../../lib/mensajeError";
import { useCentros } from "../centros/centrosApi";

const crearCentroCallable = httpsCallable<CrearCentroInput, { centroId: string }>(functions, "crearCentro");

/** Luna-Dental: da de alta los centros. Cada centro se configura después por sus propios usuarios. */
export function PlataformaPage() {
  const centros = useCentros();

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Centros"
        description="Da de alta un centro y crea a su administrador; el resto lo configura el propio centro."
        actions={
          <Link to="/admin" className={estiloBoton({ variant: "secondary" })}>
            Crear administrador
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[22rem_1fr] lg:items-start">
        <NuevoCentroForm />

        <section aria-label="Centros registrados" className="min-w-0">
          {centros === null ? (
            <div className="space-y-2" aria-busy="true">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : centros.length === 0 ? (
            <EmptyState
              icon={<Building2 aria-hidden className="h-8 w-8" />}
              title="Aún no hay centros"
              description="Crea el primero con el formulario."
            />
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
              {centros.map((c) => (
                <li key={c.centroId} className="p-3">
                  <p className="font-medium">{c.nombre}</p>
                  <p className="text-13 text-ink-soft">
                    <span className="font-mono">{c.centroId}</span>
                    {c.direccion ? ` · ${c.direccion}` : ""}
                    {c.telefono ? ` · ${c.telefono}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function NuevoCentroForm() {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CrearCentroInput>({
    resolver: zodResolver(crearCentroSchema),
    defaultValues: { centroId: "", nombre: "", direccion: "", telefono: "" },
  });

  const onSubmit = async (values: CrearCentroInput) => {
    try {
      await crearCentroCallable(values);
      toast.ok(`Centro «${values.nombre}» creado. Ahora crea a su administrador.`);
      reset();
    } catch (err) {
      toast.error(mensajeError(err));
    }
  };

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <h2 className="text-base font-semibold">Nuevo centro</h2>
          <Field label="Nombre" error={errors.nombre?.message}>
            <Input {...register("nombre")} />
          </Field>
          <Field
            label="Identificador"
            hint="Minúsculas, números y guiones. No se puede cambiar después."
            error={errors.centroId?.message}
          >
            <Input autoComplete="off" autoCapitalize="none" {...register("centroId")} />
          </Field>
          <Field label="Dirección" error={errors.direccion?.message}>
            <Input {...register("direccion")} />
          </Field>
          <Field label="Teléfono" error={errors.telefono?.message}>
            <Input type="tel" {...register("telefono")} />
          </Field>
          <Button type="submit" loading={isSubmitting} className="w-full">
            Crear centro
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
