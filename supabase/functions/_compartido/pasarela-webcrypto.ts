import {
  buildPushPayload,
  type PushMessage,
  type PushSubscription,
  type VapidKeys,
} from '@block65/webcrypto-web-push';
import {
  construirCuerpoPublicoPush,
  type CargaNotificacionPush,
  type PasarelaPush,
  type ResultadoEnvioPush,
  type SuscripcionPush,
} from './pasarela-push.ts';

export interface ConfiguracionVapid {
  readonly asunto: string;
  readonly clavePublica: string;
  readonly clavePrivada: string;
}

const TTL_SEGUNDOS_POR_DEFECTO = 86_400;

export function crearPasarelaWebCrypto(
  configuracion: ConfiguracionVapid,
  clienteFetch: typeof fetch = fetch,
): PasarelaPush {
  const vapid: VapidKeys = {
    subject: configuracion.asunto,
    publicKey: configuracion.clavePublica,
    privateKey: configuracion.clavePrivada,
  };

  return {
    async enviarNotificacionPush(
      suscripcion: SuscripcionPush,
      carga: CargaNotificacionPush,
    ): Promise<ResultadoEnvioPush> {
      const suscripcionLib: PushSubscription = {
        endpoint: suscripcion.endpoint,
        expirationTime: null,
        keys: {
          p256dh: suscripcion.p256dh,
          auth: suscripcion.auth,
        },
      };

      const mensajeLib: PushMessage = {
        data: JSON.stringify(construirCuerpoPublicoPush(carga)),
        options: {
          ttl: TTL_SEGUNDOS_POR_DEFECTO,
          urgency: 'high',
        },
      };

      try {
        const firmado = await buildPushPayload(mensajeLib, suscripcionLib, vapid);
        const cabeceras: Record<string, string> = {};
        for (const [clave, valor] of Object.entries(firmado.headers)) {
          if (typeof valor === 'string') {
            cabeceras[clave] = valor;
          }
        }

        const respuesta = await clienteFetch(suscripcion.endpoint, {
          method: firmado.method,
          headers: cabeceras,
          body: firmado.body as BodyInit,
        });

        const codigoHttp = respuesta.status;
        const suscripcionExpirada = codigoHttp === 404 || codigoHttp === 410;

        if (respuesta.ok) {
          return {
            enviado: true,
            codigoHttp,
            suscripcionExpirada: false,
          };
        }

        const detalle = await respuesta.text().catch(() => '');
        return {
          enviado: false,
          codigoHttp,
          suscripcionExpirada,
          detalleError: detalle.slice(0, 500) || `Error HTTP ${codigoHttp}`,
        };
      } catch (error) {
        return {
          enviado: false,
          codigoHttp: 0,
          suscripcionExpirada: false,
          detalleError: error instanceof Error ? error.message.slice(0, 500) : 'Error de red Web Push',
        };
      }
    },
  };
}
