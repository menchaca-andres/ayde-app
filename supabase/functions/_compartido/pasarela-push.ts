/**
 * Puerto interno para el envío de notificaciones Web Push en Deno.
 * Permite aislar la librería elegida (`npm:@block65/webcrypto-web-push`) de la lógica de negocio.
 */
export interface SuscripcionPush {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export interface CargaNotificacionPush {
  readonly titulo: string;
  readonly cuerpo: string;
  readonly url: string;
  readonly ocultarVistaPrevia: boolean;
  readonly iconoUrl?: string | null;
  readonly imagenUrl?: string | null;
}

export interface ResultadoEnvioPush {
  readonly enviado: boolean;
  readonly codigoHttp: number;
  readonly suscripcionExpirada: boolean;
  readonly detalleError?: string;
}

export interface PasarelaPush {
  enviarNotificacionPush(
    suscripcion: SuscripcionPush,
    carga: CargaNotificacionPush,
  ): Promise<ResultadoEnvioPush>;
}

const TEXTO_PRIVADO_PANTALLA_BLOQUEO = 'Tienes un mensajito nuevo en AYDE.';

export function construirCuerpoPublicoPush(carga: CargaNotificacionPush): Record<string, unknown> {
  return {
    titulo: carga.ocultarVistaPrevia ? 'AYDE' : carga.titulo,
    cuerpo: carga.ocultarVistaPrevia ? TEXTO_PRIVADO_PANTALLA_BLOQUEO : carga.cuerpo,
    url: carga.url,
    icono: carga.iconoUrl || '/iconos/icono-192.png',
    imagen: carga.ocultarVistaPrevia ? null : (carga.imagenUrl ?? null),
    ocultarVistaPrevia: carga.ocultarVistaPrevia,
  };
}
