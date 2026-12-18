import {
  CONSENTIMIENTOS,
  CONSENTIMIENTO_TEXTO_MAX,
  ETIQUETAS_CONSENTIMIENTO,
  PLANTILLAS_CONSENTIMIENTO,
  VARIABLES_CONSENTIMIENTO,
  consentimientoCentroSchema,
  type Centro,
  type PlantillaConsentimiento,
} from "@cident/shared";
import { useEffect, useState } from "react";
import { Button, Card, CardBody, Field, Input, Select, Textarea, useToast } from "../../components/ui";
import { mensajeError } from "../../lib/mensajeError";
import { actualizarCentroApi } from "./configuracionApi";

export function ConsentimientosTab({ centro }: { centro: Centro }) {
  const toast = useToast();
  const [plantilla, setPlantilla] = useState<PlantillaConsentimiento>("general");
  const propio = centro.consentimientos?.[plantilla];
  const defecto = CONSENTIMIENTOS[plantilla];
  const [titulo, setTitulo] = useState(propio?.titulo ?? defecto.titulo);
  const [texto, setTexto] = useState(propio?.texto ?? defecto.texto);
  const [guardando, setGuardando] = useState(false);

  // Al cambiar de plantilla (o de datos guardados) se recarga lo vigente.
  useEffect(() => {
    setTitulo(propio?.titulo ?? defecto.titulo);
    setTexto(propio?.texto ?? defecto.texto);
  }, [plantilla, propio, defecto]);

  const esDefecto = titulo === defecto.titulo && texto === defecto.texto;
  const validacion = consentimientoCentroSchema.safeParse({ titulo, texto });
  const error = validacion.success ? null : validacion.error.issues[0]?.message;
  const sinCambios = titulo === (propio?.titulo ?? defecto.titulo) && texto === (propio?.texto ?? defecto.texto);

  const enviar = async (valor: { titulo: string; texto: string } | null) => {
    setGuardando(true);
    try {
      await actualizarCentroApi({ centroId: centro.centroId, consentimientos: { [plantilla]: valor } });
      toast.ok(valor ? "Consentimiento guardado." : "Se restauró el texto por defecto.");
    } catch (err) {
      toast.error(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Card>
      <CardBody className="space-y-4">
        <p className="text-13 text-ink-soft">
          Adapta el texto de cada consentimiento informado. Al emitirlo, el profesional aún puede ajustarlo para ese
          paciente. Los consentimientos ya firmados no cambian.
        </p>
        <Field label="Plantilla">
          <Select value={plantilla} onChange={(e) => setPlantilla(e.target.value as PlantillaConsentimiento)}>
            {PLANTILLAS_CONSENTIMIENTO.map((p) => (
              <option key={p} value={p}>
                {ETIQUETAS_CONSENTIMIENTO[p]}
                {centro.consentimientos?.[p] ? " (personalizada)" : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Título">
          <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={160} />
        </Field>
        <Field label="Texto" hint={`${texto.length}/${CONSENTIMIENTO_TEXTO_MAX} caracteres`}>
          <Textarea rows={12} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={CONSENTIMIENTO_TEXTO_MAX} />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {VARIABLES_CONSENTIMIENTO.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setTexto((t) => `${t}{${v}}`)}
              className="rounded-full border border-input bg-surface px-2.5 py-1 font-mono text-xs text-ink hover:bg-accent-wash"
            >
              {`{${v}}`}
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className="text-13 text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={guardando || (!propio && esDefecto)}
            onClick={() => (propio ? void enviar(null) : (setTitulo(defecto.titulo), setTexto(defecto.texto)))}
          >
            Restaurar texto por defecto
          </Button>
          <Button
            type="button"
            loading={guardando}
            disabled={!!error || sinCambios}
            onClick={() => validacion.success && void enviar(validacion.data)}
            className="w-full sm:w-auto"
          >
            Guardar consentimiento
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
