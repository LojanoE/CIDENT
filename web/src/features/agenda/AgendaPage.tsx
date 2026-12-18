import {
  HORARIO_POR_DEFECTO,
  diaDe,
  diasDeLaSemana,
  fechaIsoSchema,
  ocupaFranja,
  rangoDeLaSemana,
  rangoDelDia,
  sumarDias,
  type Cita,
} from "@cident/shared";
import { CalendarPlus, ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/AuthProvider";
import { PageHeader } from "../../components/layout";
import { Button, EmptyState, Input, Skeleton, estiloBoton } from "../../components/ui";
import { cn } from "../../lib/cn";
import { useEnLinea } from "../../lib/useEnLinea";
import { useEsEscritorio } from "../../lib/useMediaQuery";
import { useCentroActual } from "../centros/centrosApi";
import { CitaSheet, type CitaInicial } from "./CitaSheet";
import { RecordatoriosPanel } from "./RecordatoriosPanel";
import { useRecordatoriosPendientes } from "./recordatorios";
import { TiraSemana } from "./TiraSemana";
import { SelectorProfesional } from "./SelectorProfesional";
import { ListaDia, VistaDia } from "./VistaDia";
import { VistaSemana } from "./VistaSemana";
import { mapaColores } from "./coloresProfesional";
import { etiquetaDiaCorta, etiquetaDiaLarga, hoyLocal } from "./fechas";
import { useCitasDelRango, useProfesionalesDelCentro } from "./useAgenda";

type Vista = "dia" | "semana" | "3dias";

const CLAVE_VISTA = "cident.agenda.vista";
const ETIQUETA_VISTA: Record<Vista, string> = { dia: "Día", semana: "Semana", "3dias": "3 días" };

function leerVista(): Vista {
  try {
    const v = window.localStorage.getItem(CLAVE_VISTA);
    return v === "semana" || v === "3dias" ? v : "dia";
  } catch {
    return "dia";
  }
}

function guardarVista(v: Vista) {
  try {
    window.localStorage.setItem(CLAVE_VISTA, v);
  } catch {
    // Sin almacenamiento: la preferencia solo dura la sesión.
  }
}

interface EstadoSheet {
  cita: Cita | null;
  inicial?: CitaInicial;
}

export function AgendaPage() {
  const { sesion } = useAuth();
  const horario = useCentroActual(sesion?.centroId).horario ?? HORARIO_POR_DEFECTO;
  const esEscritorio = useEsEscritorio();
  const enLinea = useEnLinea();
  const hoy = useMemo(hoyLocal, []);

  const [vistaElegida, setVistaElegida] = useState<Vista>(leerVista);
  const [dia, setDia] = useState(hoy);
  const [profesionalElegido, setProfesionalElegido] = useState<string | null>(null);
  const [sheet, setSheet] = useState<EstadoSheet | null>(null);
  const [recordatorios, setRecordatorios] = useState(false);
  const pendientesManana = useRecordatoriosPendientes(sesion?.centroId);

  // Escritorio: Día | Semana. Móvil: Día | 3 días (la semana entera se ve en la tira).
  const vista: Vista = esEscritorio ? (vistaElegida === "3dias" ? "semana" : vistaElegida) : vistaElegida === "semana" ? "3dias" : vistaElegida;
  const cambiarVista = (v: Vista) => {
    setVistaElegida(v);
    guardarVista(v);
  };
  const opcionesVista: Vista[] = esEscritorio ? ["dia", "semana"] : ["dia", "3dias"];

  const { profesionales, error: errorProfesionales } = useProfesionalesDelCentro(sesion?.centroId);
  // En móvil la vista Día también trae la semana, para los puntos de la tira.
  const rango =
    vista === "3dias"
      ? { inicio: `${dia}T00:00`, fin: `${sumarDias(dia, 3)}T00:00` }
      : vista === "dia" && esEscritorio
        ? rangoDelDia(dia)
        : rangoDeLaSemana(dia);
  const diasVista = vista === "semana" ? diasDeLaSemana(dia) : vista === "3dias" ? [dia, sumarDias(dia, 1), sumarDias(dia, 2)] : [dia];
  const { citas, error: errorCitas } = useCitasDelRango(sesion?.centroId, rango.inicio, rango.fin);

  const visibles = useMemo(() => {
    if (!citas) return null;
    return profesionalElegido ? citas.filter((c) => c.profesionalUid === profesionalElegido) : citas;
  }, [citas, profesionalElegido]);
  const citasDelDia = useMemo(() => (visibles ?? []).filter((c) => diaDe(c.inicio) === dia), [visibles, dia]);
  const colores = useMemo(() => mapaColores(profesionales), [profesionales]);

  const columnas = useMemo(() => {
    if (!profesionales) return [];
    return profesionalElegido ? profesionales.filter((p) => p.uid === profesionalElegido) : profesionales;
  }, [profesionales, profesionalElegido]);

  const paso = vista === "dia" ? 1 : vista === "3dias" ? 3 : 7;
  const irA = (nuevo: string) => {
    if (fechaIsoSchema.safeParse(nuevo).success) setDia(nuevo);
  };

  const abrirNueva = (inicial?: Partial<CitaInicial>) =>
    setSheet({
      cita: null,
      inicial: {
        fecha: inicial?.fecha ?? dia,
        hora: inicial?.hora,
        profesionalUid: inicial?.profesionalUid ?? profesionalElegido ?? undefined,
      },
    });

  const cargando = !profesionales || !visibles;
  const error = errorProfesionales ?? errorCitas;
  const activas = visibles?.filter((c) => ocupaFranja(c.estado) && diasVista.includes(diaDe(c.inicio))).length ?? 0;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Agenda del centro"
        title="Agenda"
        description="Las citas se comparten entre todos los profesionales de tu centro."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setRecordatorios(true)}>
              <MessageCircle aria-hidden className="h-4 w-4" />
              Recordatorios{pendientesManana > 0 ? ` (${pendientesManana})` : ""}
            </Button>
            <Button onClick={() => abrirNueva()} disabled={!enLinea || !profesionales || profesionales.length === 0}>
              <CalendarPlus aria-hidden className="h-4 w-4" />
              Nueva cita
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            size="sm"
            aria-label={vista === "dia" ? "Día anterior" : vista === "3dias" ? "Días anteriores" : "Semana anterior"}
            onClick={() => irA(sumarDias(dia, -paso))}
          >
            <ChevronLeft aria-hidden className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            aria-label="Fecha"
            value={dia}
            onChange={(e) => irA(e.target.value)}
            className="w-auto"
          />
          <Button
            variant="secondary"
            size="sm"
            aria-label={vista === "dia" ? "Día siguiente" : vista === "3dias" ? "Días siguientes" : "Semana siguiente"}
            onClick={() => irA(sumarDias(dia, paso))}
          >
            <ChevronRight aria-hidden className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => irA(hoy)} disabled={dia === hoy && vista === "dia"}>
            Hoy
          </Button>
        </div>

        <div role="group" aria-label="Vista de la agenda" className="flex gap-1 rounded-full border border-line bg-surface p-0.5">
          {opcionesVista.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={vista === v}
              onClick={() => cambiarVista(v)}
              className={cn(
                "min-h-9 rounded-full px-4 text-13 font-semibold transition-colors",
                vista === v ? "bg-accent-wash text-accent" : "text-ink-soft hover:bg-accent-wash/60 hover:text-ink",
              )}
            >
              {ETIQUETA_VISTA[v]}
            </button>
          ))}
        </div>
      </div>

      {profesionales && profesionales.length > 1 && (
        <SelectorProfesional
          profesionales={profesionales}
          valor={profesionalElegido}
          onChange={setProfesionalElegido}
          permiteTodos
          colores={colores}
        />
      )}

      <p className="text-sm text-ink-soft" aria-live="polite">
        {vista === "dia" ? (
          <span className="first-letter:uppercase">{etiquetaDiaLarga(dia)}</span>
        ) : (
          <span className="first-letter:uppercase">
            {etiquetaDiaCorta(diasVista[0]!)} – {etiquetaDiaCorta(diasVista[diasVista.length - 1]!)}
          </span>
        )}
        {!cargando && <> · {activas === 1 ? "1 cita" : `${activas} citas`}</>}
      </p>

      {error ? (
        <EmptyState title="No se pudo cargar la agenda" description={error} />
      ) : cargando ? (
        <div className="space-y-2" role="status" aria-label="Cargando agenda">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : profesionales.length === 0 ? (
        // Los admin no se agendan a sí mismos: un centro sin profesionales activos
        // no tiene agenda posible, y quien puede resolverlo es justamente el admin.
        sesion?.rol === "admin" ? (
          <EmptyState
            title="No hay profesionales activos"
            description="Creá un usuario con rol Profesional para empezar a agendar."
            action={
              <Link to="/admin" className={estiloBoton()}>
                Ir a Administración
              </Link>
            }
          />
        ) : (
          <EmptyState
            title="No hay profesionales activos"
            description="Pide a un administrador del centro que active al menos un usuario."
          />
        )
      ) : vista !== "dia" ? (
        <VistaSemana
          dias={diasVista}
          hoy={hoy}
          citas={visibles}
          horario={horario}
          colores={colores}
          mostrarProfesional={profesionalElegido === null && profesionales.length > 1}
          compacta={vista === "3dias"}
          onNueva={(d, hora) => abrirNueva({ fecha: d, hora })}
          onAbrir={(cita) => setSheet({ cita })}
          onIrADia={(d) => {
            setDia(d);
            cambiarVista("dia");
          }}
        />
      ) : esEscritorio ? (
        <VistaDia
          dia={dia}
          citas={citasDelDia}
          profesionales={columnas}
          horario={horario}
          colores={colores}
          onNueva={(hora, profesionalUid) => abrirNueva({ hora, profesionalUid })}
          onAbrir={(cita) => setSheet({ cita })}
        />
      ) : (
        <>
          <TiraSemana dia={dia} hoy={hoy} citas={visibles} onElegir={irA} onSemana={(delta) => irA(sumarDias(dia, 7 * delta))} />
          <ListaDia
            dia={dia}
            citas={citasDelDia}
            mostrarProfesional={profesionalElegido === null}
            onNueva={() => abrirNueva()}
            onAbrir={(cita) => setSheet({ cita })}
          />
        </>
      )}

      <RecordatoriosPanel open={recordatorios} onClose={() => setRecordatorios(false)} />

      <CitaSheet
        open={sheet !== null}
        onClose={() => setSheet(null)}
        cita={sheet?.cita ?? null}
        inicial={sheet?.inicial}
        profesionales={profesionales ?? []}
      />
    </div>
  );
}
