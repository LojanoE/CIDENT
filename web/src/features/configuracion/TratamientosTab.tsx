import { claveTratamiento, guardarTratamientoSchema, precioDeCatalogo, type TratamientoCatalogo } from "@cident/shared";
import { Pencil, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Card, CardBody, EmptyState, Field, Input, SearchInput, Skeleton, useToast } from "../../components/ui";
import { mensajeError } from "../../lib/mensajeError";
import { eliminarTratamientoApi, guardarTratamientoApi, useTratamientos } from "./configuracionApi";

const dinero = (n: number) => `$${n.toFixed(2)}`;

export function TratamientosTab({ centroId }: { centroId: string }) {
  const toast = useToast();
  const lista = useTratamientos(centroId);
  const [busqueda, setBusqueda] = useState("");
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);

  const filtrada = useMemo(() => {
    const q = claveTratamiento(busqueda);
    return (lista ?? []).filter((t) => !q || claveTratamiento(t.nombre).includes(q));
  }, [lista, busqueda]);

  const limpiar = () => {
    setNombre("");
    setPrecio("");
    setEditando(null);
  };

  const guardar = async () => {
    const parsed = guardarTratamientoSchema.safeParse({ nombre, precio: Number(precio.replace(",", ".")) });
    if (!parsed.success || precio.trim() === "") {
      toast.error(parsed.success ? "Escribe el precio." : (parsed.error.issues[0]?.message ?? "Datos inválidos."));
      return;
    }
    setGuardando(true);
    try {
      await guardarTratamientoApi(parsed.data);
      toast.ok(editando ? "Tratamiento actualizado." : "Tratamiento agregado.");
      limpiar();
    } catch (err) {
      toast.error(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  const editar = (t: TratamientoCatalogo) => {
    setEditando(t.clave ?? null);
    setNombre(t.nombre);
    setPrecio(String(precioDeCatalogo(t)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const eliminar = async (t: TratamientoCatalogo) => {
    if (!t.clave) return;
    try {
      await eliminarTratamientoApi({ clave: t.clave });
      toast.ok("Tratamiento eliminado.");
      if (editando === t.clave) limpiar();
    } catch (err) {
      toast.error(mensajeError(err));
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardBody className="space-y-4">
          <p className="text-13 text-ink-soft">
            Estos tratamientos y precios se sugieren al armar un presupuesto. El precio que fijas aquí no cambia
            cuando emites presupuestos con otro valor.
          </p>
          <div className="grid gap-3 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
            <Field label="Tratamiento">
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Profilaxis" />
            </Field>
            <Field label="Precio (USD)">
              <Input value={precio} onChange={(e) => setPrecio(e.target.value)} inputMode="decimal" placeholder="0.00" />
            </Field>
            <div className="flex gap-2">
              <Button type="button" onClick={() => void guardar()} loading={guardando} className="flex-1 sm:flex-none">
                {editando ? "Guardar cambios" : "Agregar"}
              </Button>
              {editando && (
                <Button type="button" variant="ghost" onClick={limpiar}>
                  Cancelar
                </Button>
              )}
            </div>
          </div>
        </CardBody>
      </Card>

      {lista === null ? (
        <Skeleton className="h-40" />
      ) : lista.length === 0 ? (
        <EmptyState
          title="Aún no hay tratamientos"
          description="Agrega los que ofreces con su precio. También se irán sumando solos al emitir presupuestos."
        />
      ) : (
        <>
          <SearchInput onSearch={setBusqueda} placeholder="Buscar tratamiento" label="Buscar tratamiento" />
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {filtrada.map((t) => {
              const fijado = t.precio !== undefined;
              return (
                <li key={t.clave ?? t.nombre} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{t.nombre}</p>
                    <p className="text-13 text-ink-soft">
                      {dinero(precioDeCatalogo(t))}
                      {!fijado && " · último presupuestado"}
                      {fijado && t.ultimoPrecio !== undefined && t.ultimoPrecio !== t.precio
                        ? ` · último presupuestado ${dinero(t.ultimoPrecio)}`
                        : ""}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="sm" aria-label={`Editar ${t.nombre}`} onClick={() => editar(t)}>
                    <Pencil aria-hidden className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="sm" aria-label={`Eliminar ${t.nombre}`} onClick={() => void eliminar(t)}>
                    <Trash2 aria-hidden className="h-4 w-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
