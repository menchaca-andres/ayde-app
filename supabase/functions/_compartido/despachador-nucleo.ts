import type { PasarelaPush, SuscripcionPush } from './pasarela-push.ts';
import { calcularSiguienteOcurrencia } from './recurrencia.ts';

export interface MensajeReclamado {
  readonly id: string;
  readonly relacion_id: string;
  readonly remitente_id: string;
  readonly destinatario_id: string;
  readonly tipo: 'instantaneo' | 'programado' | 'recurrente' | 'buzon';
  readonly titulo: string | null;
  readonly cuerpo: string;
  readonly ocultar_vista_previa: boolean;
  readonly programado_en: string;
  readonly recurrencia: string | null;
  readonly intentos: number;
}

export interface SuscripcionRegistrada extends SuscripcionPush {
  readonly id: string;
  readonly usuario_id: string;
}

export interface RegistroAuditoriaPush {
  readonly tipo: 'mensaje' | 'hito' | 'calendario';
  readonly objetivoId: string;
  readonly usuarioDestinoId: string;
  readonly suscripcionId: string | null;
  readonly estado: 'enviado' | 'fallido' | 'sin_suscripciones';
  readonly codigoHttp: number | null;
  readonly error: string | null;
}

export interface RepositorioDespacho {
  reclamarMensajesPendientes(limite: number, maxIntentos: number): Promise<readonly MensajeReclamado[]>;
  listarSuscripcionesUsuario(usuarioId: string): Promise<readonly SuscripcionRegistrada[]>;
  obtenerZonaHorariaUsuario(usuarioId: string): Promise<string>;
  eliminarSuscripcionPush(suscripcionId: string): Promise<void>;
  registrarNotificacion(entrada: RegistroAuditoriaPush): Promise<void>;
  marcarMensajeEnviado(mensajeId: string, siguienteProgramadoEn: string | null): Promise<void>;
  marcarMensajeReintentoOFallido(
    mensajeId: string,
    intentos: number,
    maxIntentos: number,
    proximoIntentoEn: string,
  ): Promise<void>;
}

export interface ResumenDespacho {
  readonly procesados: number;
  readonly enviados: number;
  readonly reintentosOFallidos: number;
  readonly suscripcionesEliminadas: number;
}

export const LIMITE_LOTE_DESPACHO = 20;
export const MAX_INTENTOS_DESPACHO = 5;

function calcularBackoffIso(intentos: number, ahora: Date): string {
  const minutos = Math.min(16, Math.pow(2, Math.max(0, intentos - 1)));
  return new Date(ahora.getTime() + minutos * 60_000).toISOString();
}

export async function ejecutarDespachoNotificaciones(
  repositorio: RepositorioDespacho,
  pasarelaPush: PasarelaPush,
  ahora: Date = new Date(),
): Promise<ResumenDespacho> {
  const mensajes = await repositorio.reclamarMensajesPendientes(
    LIMITE_LOTE_DESPACHO,
    MAX_INTENTOS_DESPACHO,
  );

  let enviados = 0;
  let reintentosOFallidos = 0;
  let suscripcionesEliminadas = 0;

  for (const mensaje of mensajes) {
    const suscripciones = await repositorio.listarSuscripcionesUsuario(mensaje.destinatario_id);

    const siguienteOcurrencia =
      mensaje.tipo === 'recurrente' && mensaje.recurrencia
        ? calcularSiguienteOcurrencia(
            mensaje.programado_en,
            mensaje.recurrencia,
            await repositorio.obtenerZonaHorariaUsuario(mensaje.destinatario_id),
            ahora,
          )
        : null;

    if (suscripciones.length === 0) {
      await repositorio.registrarNotificacion({
        tipo: 'mensaje',
        objetivoId: mensaje.id,
        usuarioDestinoId: mensaje.destinatario_id,
        suscripcionId: null,
        estado: 'sin_suscripciones',
        codigoHttp: null,
        error: null,
      });
      await repositorio.marcarMensajeEnviado(mensaje.id, siguienteOcurrencia);
      enviados += 1;
      continue;
    }

    let alMenosUnoEnviado = false;
    let huboErrorTransitorio = false;

    for (const suscripcion of suscripciones) {
      const resultado = await pasarelaPush.enviarNotificacionPush(suscripcion, {
        titulo: mensaje.titulo ?? 'Nuevo mensajito',
        cuerpo: mensaje.cuerpo,
        url: `/mensajes?abrir=${mensaje.id}`,
        ocultarVistaPrevia: mensaje.ocultar_vista_previa,
      });

      await repositorio.registrarNotificacion({
        tipo: 'mensaje',
        objetivoId: mensaje.id,
        usuarioDestinoId: mensaje.destinatario_id,
        suscripcionId: suscripcion.id,
        estado: resultado.enviado ? 'enviado' : 'fallido',
        codigoHttp: resultado.codigoHttp || null,
        error: resultado.detalleError ?? null,
      });

      if (resultado.enviado) {
        alMenosUnoEnviado = true;
      } else if (resultado.suscripcionExpirada) {
        await repositorio.eliminarSuscripcionPush(suscripcion.id);
        suscripcionesEliminadas += 1;
      } else {
        huboErrorTransitorio = true;
      }
    }

    if (alMenosUnoEnviado || !huboErrorTransitorio) {
      await repositorio.marcarMensajeEnviado(mensaje.id, siguienteOcurrencia);
      enviados += 1;
    } else {
      await repositorio.marcarMensajeReintentoOFallido(
        mensaje.id,
        mensaje.intentos,
        MAX_INTENTOS_DESPACHO,
        calcularBackoffIso(mensaje.intentos, ahora),
      );
      reintentosOFallidos += 1;
    }
  }

  return {
    procesados: mensajes.length,
    enviados,
    reintentosOFallidos,
    suscripcionesEliminadas,
  };
}
