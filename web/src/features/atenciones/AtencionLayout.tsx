import type { Atencion } from "@cident/shared";
import { doc, onSnapshot } from "firebase/firestore";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  Cloud,
  CloudOff,
  Loader2,
  Lock,
  MoreHorizontal,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../app/AuthProvider";
import { db } from "../../app/firebase";
import { StickyActions } from "../../components/layout";
import {
  Badge,
  Button,
  ConfirmarDialog,
  Dialog,
  EmptyState,
  Field,
  Skeleton,
  Tabs,
  Textarea,
  estiloBoton,
  useToast,
} from "../../components/ui";
import { cn } from "../../lib/cn";
import { mensajeError } from "../../lib/mensajeError";
import type { EstadoGuardado } from "../../lib/useAutoguardado";
import { etiquetaDiaLarga } from "../agenda/fechas";
import { anularAtencion, eliminarAtencion, finalizarAtencion, reabrirAtencion } from "./atencionesApi";
import { PASOS, checklistCierre, consultaCompleta, pasoDeRuta } from "./pasos";
import { AtencionContext, type ContextoAtencion } from "./useAtencion";

type Accion = "finalizar" | "reabrir" | "eliminar" | "anular";

/** Fecha local legible de una marca ISO (en UTC sería el día siguiente por la noche en Ecuador). */
function fechaLocal(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
}

/** «hace 5 min», «hace 2 h»… para el indicador de guardado. */
function hace(iso: string | undefined): string | null {
  if (!iso) return null;
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (Number.isNaN(min)) return null;
  if (min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `el ${fechaLocal(iso)}`;
}

function IndicadorGuardado({ estado, actualizado }: { estado: EstadoGuardado; actualizado?: string }) {
  if (estado === "guardando" || estado === "pendiente") {
    return (
      <span role="status" className="inline-flex items-center gap-1.5 text-13 text-ink-soft">
        <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
        Guardando…
      </span>
    );
  }
  if (estado === "error" || estado === "invalido") {
    return (
      <span role="status" className="inline-flex items-center gap-1.5 text-13 font-medium text-danger">
        <CloudOff aria-hidden className="h-3.5 w-3.5" />
        {estado === "invalido" ? "Revisa los campos marcados" : "No se pudo guardar"}
      </span>
    );
  }
  const cuando = hace(actualizado);
  return (
    <span role="status" className="inline-flex items-center gap-1.5 text-13 text-ink-soft">
      <Cloud aria-hidden className="h-3.5 w-3.5" />
      Guardado{cuando ? ` ${cuando}` : ""}
    </span>
  );
}

/** Menú «Más» con las acciones poco frecuentes o destructivas, lejos de la acción principal. */
function MenuMas({ opciones }: { opciones: { etiqueta: string; icono: ReactNode; onClick: () => void; peligro?: boolean }[] }) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !raiz.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", cerrar);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", cerrar);
    };
  }, [abierto]);
  if (opciones.length === 0) return null;
  return (
    <div ref={raiz} className="relative">
      <Button variant="ghost" size="sm" aria-label="Más acciones" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        <MoreHorizontal aria-hidden className="h-5 w-5" />
      </Button>
      {abierto && (
        <ul role="menu" className="absolute right-0 z-30 mt-1 min-w-52 rounded-xl border border-line bg-surface p-1 shadow-suave">
          {opciones.map((o) => (
            <li key={o.etiqueta} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAbierto(false);
                  o.onClick();
                }}
                className={cn(
                  "flex min-h-touch w-full items-center gap-2 rounded-lg px-3 text-left text-sm hover:bg-accent-wash",
                  o.peligro ? "text-danger" : "text-ink",
                )}
              >
                {o.icono}
                {o.etiqueta}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Marco de una atención: título, estado en lenguaje claro («En curso» / «Cerrada»), pasos
 * (Consulta, Odontograma, Documentos, Adjuntos) y una sola barra de acción abajo. Escucha la
 * atención en vivo y la comparte con los pasos por contexto.
 */
export function AtencionLayout() {
  const { patientId, visitId } = useParams<{ patientId: string; visitId: string }>();
  const { sesion } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const [atencion, setAtencion] = useState<Atencion | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [estadoGuardado, setEstadoGuardado] = useState<EstadoGuardado>("guardado");
  const guardadoPendiente = useRef<(() => Promise<boolean>) | null>(null);

  useEffect(() => {
    if (!patientId || !visitId) return;
    setAtencion(undefined);
    return onSnapshot(
      doc(db, "patients", patientId, "visits", visitId),
      (snap) => setAtencion(snap.exists() ? (snap.data() as Atencion) : null),
      (err) => setError(mensajeError(err)),
    );
  }, [patientId, visitId]);

  const registrarGuardadoPendiente = useCallback((fn: (() => Promise<boolean>) | null) => {
    guardadoPendiente.current = fn;
  }, []);
  const contexto = useMemo<ContextoAtencion | null>(
    () => (atencion ? { atencion, registrarGuardadoPendiente, reportarGuardado: setEstadoGuardado } : null),
    [atencion, registrarGuardadoPendiente],
  );

  const cerrarDialogo = () => {
    setAccion(null);
    setMotivoAnulacion("");
  };

  const ejecutar = async () => {
    if (!patientId || !visitId || !sesion || !accion) return;
    setProcesando(true);
    try {
      if (accion === "finalizar") {
        // Lo que quede pendiente de la consulta se guarda antes de cerrar.
        if (guardadoPendiente.current && !(await guardadoPendiente.current())) {
          cerrarDialogo();
          toast.error("Hay datos de la consulta que no se pudieron guardar. Revísalos antes de terminar.");
          return;
        }
        await finalizarAtencion(patientId, visitId, sesion.uid);
        toast.ok("Atención terminada y cerrada.");
      } else if (accion === "reabrir") {
        await reabrirAtencion(patientId, visitId, sesion.uid);
        toast.ok("Atención reabierta: ya puedes corregirla.");
      } else if (accion === "eliminar") {
        await eliminarAtencion(patientId, visitId);
        toast.ok("Borrador eliminado.");
        navigate(`/pacientes/${patientId}/atenciones`, { replace: true });
        return;
      } else {
        await anularAtencion(patientId, visitId, motivoAnulacion.trim());
        toast.ok("Atención anulada.");
      }
      cerrarDialogo();
    } catch (err) {
      toast.error(mensajeError(err));
    } finally {
      setProcesando(false);
    }
  };

  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    );
  }
  if (atencion === undefined) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-11" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (atencion === null || !contexto) {
    return (
      <EmptyState
        icon={<ClipboardList aria-hidden className="h-8 w-8" />}
        title="Atención no encontrada"
        description="Puede que se haya eliminado o que pertenezca a otro centro."
        action={
          <Link to={`/pacientes/${patientId}/atenciones`} className={estiloBoton()}>
            Volver a las atenciones
          </Link>
        }
      />
    );
  }

  const base = `/pacientes/${patientId}/atenciones/${visitId}`;
  const enCurso = atencion.estado === "draft";
  const paso = pasoDeRuta(pathname, base);
  const indicePaso = PASOS.findIndex((p) => p.paso === paso);
  const siguiente = PASOS[indicePaso + 1];
  const consultaOk = consultaCompleta(atencion);

  const opcionesMas = [
    ...(enCurso
      ? [{ etiqueta: "Eliminar borrador", icono: <Trash2 aria-hidden className="h-4 w-4" />, onClick: () => setAccion("eliminar"), peligro: true }]
      : []),
    ...(atencion.estado === "final" && sesion?.rol === "admin"
      ? [{ etiqueta: "Anular atención", icono: <Ban aria-hidden className="h-4 w-4" />, onClick: () => setAccion("anular"), peligro: true }]
      : []),
  ];

  return (
    <AtencionContext.Provider value={contexto}>
      <div className="space-y-4">
        <div className="space-y-2">
          <Link
            to={`/pacientes/${patientId}/atenciones`}
            className="inline-flex items-center gap-1 text-13 text-ink-soft hover:text-ink"
          >
            <ChevronLeft aria-hidden className="h-4 w-4" />
            Todas las atenciones
          </Link>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="text-xl font-semibold first-letter:uppercase">Atención del {etiquetaDiaLarga(atencion.fecha)}</h2>
            {enCurso && <Badge tone="accent">En curso</Badge>}
            {atencion.estado === "final" && (
              <Badge tone="ok" icon={<Lock aria-hidden className="h-3 w-3" />}>
                Cerrada
              </Badge>
            )}
            {atencion.estado === "anulada" && (
              <Badge tone="danger" icon={<Ban aria-hidden className="h-3 w-3" />}>
                Anulada
              </Badge>
            )}
            {enCurso && <IndicadorGuardado estado={estadoGuardado} actualizado={atencion.updatedAt ?? atencion.createdAt} />}
            <div className="ml-auto flex items-center gap-2">
              {atencion.estado === "final" && (
                <Button variant="secondary" size="sm" onClick={() => setAccion("reabrir")}>
                  <RotateCcw aria-hidden className="h-4 w-4" />
                  Reabrir para corregir
                </Button>
              )}
              <MenuMas opciones={opcionesMas} />
            </div>
          </div>

          {atencion.estado === "final" && (
            <p className="flex items-start gap-2 rounded-xl border border-line bg-surface p-3 text-sm text-ink-soft">
              <Lock aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              Cerrada{atencion.finalizedAt ? ` el ${fechaLocal(atencion.finalizedAt)}` : ""}. Todo queda en solo lectura
              y los documentos emitidos se pueden descargar. Si necesitas cambiar algo, pulsa «Reabrir para corregir».
            </p>
          )}
          {atencion.estado === "anulada" && (
            <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
              Atención anulada{atencion.anuladaAt ? ` el ${fechaLocal(atencion.anuladaAt)}` : ""}.
              {atencion.motivoAnulacion ? ` Motivo: ${atencion.motivoAnulacion}` : ""}
            </p>
          )}
        </div>

        <Tabs
          label="Pasos de la atención"
          items={PASOS.map((p, i) => ({
            to: p.ruta ? `${base}/${p.ruta}` : base,
            end: p.ruta === "",
            label: p.etiqueta,
            icon:
              p.paso === "consulta" && consultaOk ? (
                <CheckCircle2 aria-label="Completa" className="h-4 w-4 text-ok" />
              ) : (
                <span
                  aria-hidden
                  className="flex h-5 w-5 items-center justify-center rounded-full border border-current text-[11px] font-semibold"
                >
                  {i + 1}
                </span>
              ),
          }))}
        />

        <Outlet />

        {(enCurso || siguiente) && (
          <StickyActions>
            {siguiente && (
              <Link
                to={`${base}/${siguiente.ruta}`}
                className={estiloBoton({ variant: "secondary", className: enCurso ? "" : "ml-auto" })}
              >
                Siguiente: {siguiente.etiqueta}
                <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            )}
            {enCurso && (
              <Button onClick={() => setAccion("finalizar")}>
                <Check aria-hidden className="h-4 w-4" />
                Terminar atención
              </Button>
            )}
          </StickyActions>
        )}
      </div>

      <ConfirmarDialog
        open={accion === "finalizar"}
        title="¿Terminar la atención?"
        description={
          <div className="space-y-3">
            <p>
              La atención queda <strong>cerrada</strong> como registro clínico: la consulta, el odontograma, los
              documentos y los adjuntos pasan a solo lectura. Los documentos ya generados se mantienen.
            </p>
            <ul className="space-y-1">
              {checklistCierre(atencion).map((item) => (
                <li key={item.texto} className={cn("flex items-start gap-2", item.ok ? "text-ok" : "text-warn")}>
                  {item.ok ? (
                    <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {item.texto}
                    {item.ok ? "" : " — falta"}
                  </span>
                </li>
              ))}
            </ul>
            <p>Puedes reabrirla después si necesitas corregir algo.</p>
          </div>
        }
        confirmLabel="Sí, terminar"
        loading={procesando}
        onCancel={cerrarDialogo}
        onConfirm={ejecutar}
      />
      <ConfirmarDialog
        open={accion === "reabrir"}
        title="¿Reabrir para corregir?"
        description="La atención vuelve a estar en curso y se puede editar. Queda registrado quién la reabrió y cuándo."
        confirmLabel="Reabrir"
        loading={procesando}
        onCancel={cerrarDialogo}
        onConfirm={ejecutar}
      />
      <ConfirmarDialog
        open={accion === "eliminar"}
        title="¿Eliminar este borrador?"
        description="Se borrará la atención y su odontograma. Si venía de una cita, la cita vuelve a quedar pendiente. No se puede deshacer."
        confirmLabel="Eliminar borrador"
        variant="danger"
        loading={procesando}
        onCancel={cerrarDialogo}
        onConfirm={ejecutar}
      />
      <Dialog
        open={accion === "anular"}
        onClose={cerrarDialogo}
        title="Anular atención"
        description="La atención no se borra: queda visible, en solo lectura y con el motivo. No se puede deshacer."
        actions={
          <>
            <Button variant="secondary" onClick={cerrarDialogo} disabled={procesando}>
              Cancelar
            </Button>
            <Button variant="danger" loading={procesando} disabled={motivoAnulacion.trim().length < 5} onClick={ejecutar}>
              Anular atención
            </Button>
          </>
        }
      >
        <Field label="Motivo de la anulación" hint="Mínimo 5 caracteres.">
          <Textarea rows={3} value={motivoAnulacion} onChange={(e) => setMotivoAnulacion(e.target.value)} />
        </Field>
      </Dialog>
    </AtencionContext.Provider>
  );
}
