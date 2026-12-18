import {
  FRANJAS_MIN,
  HORARIO_POR_DEFECTO,
  franjasDelDia,
  horarioSchema,
  type Centro,
  type HorarioAtencion,
} from "@cident/shared";
import { useState } from "react";
import { Button, Card, CardBody, Field, Select, useToast } from "../../components/ui";
import { cn } from "../../lib/cn";
import { mensajeError } from "../../lib/mensajeError";
import { actualizarCentroApi } from "./configuracionApi";

// Se muestran de lunes a domingo; el valor es el de Date#getDay (0 = domingo).
const DIAS = [
  { n: 1, corto: "Lun", largo: "Lunes" },
  { n: 2, corto: "Mar", largo: "Martes" },
  { n: 3, corto: "Mié", largo: "Miércoles" },
  { n: 4, corto: "Jue", largo: "Jueves" },
  { n: 5, corto: "Vie", largo: "Viernes" },
  { n: 6, corto: "Sáb", largo: "Sábado" },
  { n: 0, corto: "Dom", largo: "Domingo" },
];

export function HorarioTab({ centro }: { centro: Centro }) {
  const toast = useToast();
  const [horario, setHorario] = useState<HorarioAtencion>(centro.horario ?? HORARIO_POR_DEFECTO);
  const [guardando, setGuardando] = useState(false);

  const parsed = horarioSchema.safeParse(horario);
  const error = parsed.success ? null : parsed.error.issues[0]?.message;
  const modificado = JSON.stringify(horario) !== JSON.stringify(centro.horario ?? HORARIO_POR_DEFECTO);

  const alternarDia = (n: number) =>
    setHorario((h) => ({
      ...h,
      diasHabiles: h.diasHabiles.includes(n) ? h.diasHabiles.filter((d) => d !== n) : [...h.diasHabiles, n],
    }));

  // Vista previa: las franjas de un día hábil cualquiera (el 2030-01-07 es lunes).
  const franjas = franjasDelDia("2030-01-07", { ...horario, diasHabiles: [1] });

  const guardar = async () => {
    if (!parsed.success) return;
    setGuardando(true);
    try {
      await actualizarCentroApi({ centroId: centro.centroId, horario: parsed.data });
      toast.ok("Horario guardado.");
    } catch (err) {
      toast.error(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Card>
      <CardBody className="space-y-5">
        <p className="text-13 text-ink-soft">
          Define los días y las horas de la agenda. Las citas que ya existan fuera de este horario se siguen viendo.
        </p>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Días de atención</legend>
          <div className="flex flex-wrap gap-2">
            {DIAS.map((d) => {
              const activo = horario.diasHabiles.includes(d.n);
              return (
                <button
                  key={d.n}
                  type="button"
                  aria-pressed={activo}
                  aria-label={d.largo}
                  onClick={() => alternarDia(d.n)}
                  className={cn(
                    "min-h-touch min-w-14 rounded-full border px-3 text-sm font-semibold transition-colors",
                    activo
                      ? "border-accent bg-accent-wash text-accent"
                      : "border-input bg-surface text-ink-soft hover:bg-accent-wash/60",
                  )}
                >
                  {d.corto}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Apertura">
            <input
              type="time"
              value={horario.horaApertura}
              onChange={(e) => setHorario({ ...horario, horaApertura: e.target.value })}
              className="min-h-touch w-full rounded-md border border-input bg-surface px-3 text-base"
            />
          </Field>
          <Field label="Cierre">
            <input
              type="time"
              value={horario.horaCierre}
              onChange={(e) => setHorario({ ...horario, horaCierre: e.target.value })}
              className="min-h-touch w-full rounded-md border border-input bg-surface px-3 text-base"
            />
          </Field>
          <Field label="Franja de la agenda">
            <Select
              value={horario.franjaMin}
              onChange={(e) => setHorario({ ...horario, franjaMin: Number(e.target.value) })}
            >
              {FRANJAS_MIN.map((m) => (
                <option key={m} value={m}>
                  {m} minutos
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {error ? (
          <p role="alert" className="text-13 text-danger">
            {error}
          </p>
        ) : (
          <p className="rounded-md border border-line bg-surface p-3 text-13 text-ink-soft">
            <span className="font-medium text-ink">Vista previa: </span>
            {franjas.length} franjas por día, de {horario.horaApertura} a {horario.horaCierre}.
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setHorario(HORARIO_POR_DEFECTO)}
            disabled={JSON.stringify(horario) === JSON.stringify(HORARIO_POR_DEFECTO)}
          >
            Restaurar horario por defecto
          </Button>
          <Button type="button" onClick={() => void guardar()} loading={guardando} disabled={!!error || !modificado} className="w-full sm:w-auto">
            Guardar horario
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
