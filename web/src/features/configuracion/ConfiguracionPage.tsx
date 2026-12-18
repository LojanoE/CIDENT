import { useState } from "react";
import { useAuth } from "../../app/AuthProvider";
import { PageHeader } from "../../components/layout";
import { EmptyState, Skeleton } from "../../components/ui";
import { cn } from "../../lib/cn";
import { CentroTab } from "./CentroTab";
import { ConsentimientosTab } from "./ConsentimientosTab";
import { HorarioTab } from "./HorarioTab";
import { TratamientosTab } from "./TratamientosTab";
import { useCentroPropio } from "./configuracionApi";

const PESTANAS = [
  { id: "centro", label: "Centro" },
  { id: "horario", label: "Horario" },
  { id: "tratamientos", label: "Tratamientos" },
  { id: "consentimientos", label: "Consentimientos" },
] as const;
type Pestana = (typeof PESTANAS)[number]["id"];

/** Configuración del propio centro: la hacen sus usuarios, no el proveedor. */
export function ConfiguracionPage() {
  const { sesion } = useAuth();
  const centro = useCentroPropio(sesion?.centroId);
  const [pestana, setPestana] = useState<Pestana>("centro");

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Configuración"
        description="Datos del centro, horario, tratamientos y textos de consentimiento."
      />

      <div role="tablist" aria-label="Configuración" className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 py-1 md:mx-0 md:px-0">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            role="tab"
            type="button"
            aria-selected={pestana === p.id}
            onClick={() => setPestana(p.id)}
            className={cn(
              "min-h-touch shrink-0 rounded-full px-4 text-sm font-semibold transition-colors",
              pestana === p.id ? "bg-accent-wash text-accent" : "text-ink-soft hover:bg-accent-wash/60 hover:text-ink",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {centro === null ? (
        <Skeleton className="h-80" aria-busy="true" />
      ) : !sesion ? (
        <EmptyState title="Sin sesión" />
      ) : (
        <div role="tabpanel">
          {pestana === "centro" && <CentroTab key={centro.centroId} centro={centro} />}
          {pestana === "horario" && <HorarioTab key={JSON.stringify(centro.horario)} centro={centro} />}
          {pestana === "tratamientos" && <TratamientosTab centroId={centro.centroId} />}
          {pestana === "consentimientos" && <ConsentimientosTab centro={centro} />}
        </div>
      )}
    </div>
  );
}
