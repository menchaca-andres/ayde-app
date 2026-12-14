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
