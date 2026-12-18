/**
 * Enlace `wa.me` con un texto prellenado. Solo dígitos; sin prefijo de país no se
 * puede armar un enlace confiable, así que en ese caso se omite el número y
 * WhatsApp deja elegir el contacto.
 */
export function enlaceWhatsApp(telefono: string, texto: string): string {
  return `https://wa.me/${numeroWhatsApp(telefono)}?text=${encodeURIComponent(texto)}`;
}

function numeroWhatsApp(telefono: string): string {
  const digitos = telefono.replace(/\D/g, "");
  if (digitos.startsWith("593")) return digitos;
  if (digitos.startsWith("09") && digitos.length === 10) return `593${digitos.slice(1)}`;
  return "";
}

/** ¿Es un computador (no celular/tableta)? Ahí el chat se abre directo en WhatsApp Web. */
export function esEscritorio(): boolean {
  return typeof navigator !== "undefined" && !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

/**
 * Chat directo con el paciente. En computador va a WhatsApp Web sin la pantalla intermedia de `wa.me`;
 * en celular usa `wa.me`, que abre la app. Sin número válido solo se abre WhatsApp con el texto.
 */
export function enlaceChatDirecto(telefono: string, texto: string): string {
  const numero = numeroWhatsApp(telefono);
  if (esEscritorio() && numero) return `https://web.whatsapp.com/send?phone=${numero}&text=${encodeURIComponent(texto)}`;
  return enlaceWhatsApp(telefono, texto);
}
