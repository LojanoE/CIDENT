import { mensajeDocumento, type TipoDocumentoCompartido } from "@cident/shared";
import { ExternalLink, MessageCircle } from "lucide-react";
import { useState } from "react";
import { Button, Dialog, estiloBoton, useToast } from "../../components/ui";
import { compartirArchivo, descargarArchivo, puedeCompartirArchivo } from "../../lib/compartirPdf";
import { mensajeError } from "../../lib/mensajeError";
import { useEnLinea } from "../../lib/useEnLinea";
import { enlaceChatDirecto, enlaceWhatsApp, esEscritorio } from "../../lib/whatsapp";
import { obtenerPdfDocumento } from "./documentosApi";

export interface DatosWhatsApp {
  tipo: TipoDocumentoCompartido;
  paciente: { nombre: string; telefono: string } | null;
  centro: string;
}

interface Props extends DatosWhatsApp {
  /** Ruta del PDF ya emitido; o `resolverRuta` para generarlo primero (devuelve `null` si se canceló). */
  storagePath?: string;
  resolverRuta?: () => Promise<string | null>;
  codigo?: string;
  etiqueta?: string;
  variant?: "ghost" | "secondary";
}

/** Envía un PDF por WhatsApp: hoja «Compartir» con el archivo, o descarga + chat del paciente si no se puede. */
export function BotonWhatsAppDocumento({
  storagePath,
  resolverRuta,
  tipo,
  codigo,
  paciente,
  centro,
  etiqueta = "WhatsApp",
  variant = "ghost",
}: Props) {
  const toast = useToast();
  const enLinea = useEnLinea();
  const [cargando, setCargando] = useState(false);
  const [listo, setListo] = useState<File | null>(null);

  const texto = mensajeDocumento({ tipo, paciente: paciente?.nombre ?? "", centro, codigo });
  const chat = enlaceWhatsApp(paciente?.telefono ?? "", texto);

  /** `compartir`: hoja del sistema con el PDF adjunto (eliges el contacto). `chat`: chat del paciente en WhatsApp Web + PDF descargado. */
  const enviar = async (modo: "compartir" | "chat") => {
    // El chat se abre en el mismo toque (si no, el navegador bloquea la ventana); el PDF se descarga mientras tanto.
    if (modo === "chat") window.open(enlaceChatDirecto(paciente?.telefono ?? "", texto), "_blank", "noopener,noreferrer");
    setCargando(true);
    try {
      const ruta = storagePath ?? (await resolverRuta?.()) ?? null;
      if (!ruta) return; // canceló (p. ej. la firma)
      const file = await obtenerPdfDocumento(ruta);
      if (modo === "chat") {
        descargarArchivo(file);
        toast.ok("PDF descargado: arrástralo al chat de WhatsApp para enviarlo.");
        return;
      }
      const r = await compartirArchivo(file, texto);
      // El navegador pide un toque nuevo, o este equipo no comparte archivos: se ofrece desde el diálogo.
      if (r === "requiere-toque" || r === "no-soportado") setListo(file);
    } catch (err) {
      toast.error(mensajeError(err));
    } finally {
      setCargando(false);
    }
  };

  const compartirDesdeDialogo = async () => {
    if (!listo) return;
    const r = await compartirArchivo(listo, texto);
    if (r !== "requiere-toque") setListo(null);
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        loading={cargando}
        disabled={!enLinea}
        aria-label={`Enviar por WhatsApp${codigo ? ` ${codigo}` : ""}`}
        onClick={() => enviar("compartir")}
      >
        <MessageCircle aria-hidden className="h-4 w-4" />
        <span className={etiqueta === "WhatsApp" ? "hidden sm:inline" : undefined}>{etiqueta}</span>
      </Button>
      {esEscritorio() && (
        <Button
          type="button"
          variant={variant}
          size="sm"
          disabled={!enLinea || cargando}
          title="Abre el chat del paciente en WhatsApp Web y descarga el PDF para arrastrarlo"
          aria-label={`Abrir chat de WhatsApp del paciente${codigo ? ` (${codigo})` : ""}`}
          onClick={() => enviar("chat")}
        >
          <ExternalLink aria-hidden className="h-4 w-4" />
          Chat
        </Button>
      )}
      <Dialog
        open={listo !== null}
        onClose={() => setListo(null)}
        title="PDF listo para enviar"
        description={
          listo && puedeCompartirArchivo(listo)
            ? "Toca «Compartir» y elige WhatsApp y el contacto."
            : "Descarga el PDF y adjúntalo en el chat de WhatsApp del paciente."
        }
        actions={
          <>
            <Button type="button" variant="ghost" onClick={() => setListo(null)}>
              Cerrar
            </Button>
            {listo && puedeCompartirArchivo(listo) ? (
              <Button type="button" onClick={compartirDesdeDialogo}>
                Compartir
              </Button>
            ) : (
              <>
                <Button type="button" variant="secondary" onClick={() => listo && descargarArchivo(listo)}>
                  Descargar PDF
                </Button>
                <a href={chat} target="_blank" rel="noreferrer" className={estiloBoton()}>
                  Abrir WhatsApp
                </a>
              </>
            )}
          </>
        }
      />
    </>
  );
}
