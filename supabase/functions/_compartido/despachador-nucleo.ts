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
  readonly imagen_recurso_id?: string | null;
  readonly ocultar_vista_previa: boolean;
  readonly programado_en: string;
  readonly recurrencia: string | null;
  readonly intentos: number;
}

export interface EventoCalendarioReclamado {
  readonly id: string;
  readonly relacion_id: string;
  readonly creado_por?: string | null;
  readonly titulo: string;
  readonly descripcion: string;
  readonly todo_el_dia: boolean;
  readonly fecha: string | null;
  readonly inicia_en: string | null;
  readonly zona_horaria: string;
  readonly rrule: string | null;
  readonly proximo_recordatorio_en: string;
  readonly intentos_recordatorio: number;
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
  reclamarRecordatoriosCalendario(
    limite: number,
    maxIntentos: number,
  ): Promise<readonly EventoCalendarioReclamado[]>;
  listarMiembrosRelacion(relacionId: string): Promise<readonly string[]>;
  listarSuscripcionesUsuario(usuarioId: string): Promise<readonly SuscripcionRegistrada[]>;
  obtenerZonaHorariaUsuario(usuarioId: string): Promise<string>;
  obtenerUrlAvatarUsuario(usuarioId: string): Promise<string | null>;
  obtenerUrlImagenRecurso?(recursoId: string): Promise<string | null>;
  eliminarSuscripcionPush(suscripcionId: string): Promise<void>;
  registrarNotificacion(entrada: RegistroAuditoriaPush): Promise<void>;
  marcarMensajeEnviado(mensajeId: string, siguienteProgramadoEn: string | null): Promise<void>;
  marcarMensajeReintentoOFallido(
    mensajeId: string,
    intentos: number,
    maxIntentos: number,
    proximoIntentoEn: string,
  ): Promise<void>;
  marcarRecordatorioCalendarioEnviado(
    eventoId: string,
    proximoRecordatorioEn: string | null,
  ): Promise<void>;
  marcarRecordatorioCalendarioReintentoOFallido(
    eventoId: string,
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
  readonly eventosProcesados: number;
  readonly eventosEnviados: number;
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
    const iconoRemitente = await repositorio.obtenerUrlAvatarUsuario(mensaje.remitente_id);
    const imagenAdjunta =
      mensaje.imagen_recurso_id && repositorio.obtenerUrlImagenRecurso
        ? await repositorio.obtenerUrlImagenRecurso(mensaje.imagen_recurso_id)
        : null;

    for (const suscripcion of suscripciones) {
      const resultado = await pasarelaPush.enviarNotificacionPush(suscripcion, {
        titulo: mensaje.titulo ?? 'Nuevo mensajito',
        cuerpo: mensaje.cuerpo,
        url: `/mensajes?abrir=${mensaje.id}`,
        ocultarVistaPrevia: mensaje.ocultar_vista_previa,
        iconoUrl: iconoRemitente,
        imagenUrl: imagenAdjunta,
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

  const eventos = await repositorio.reclamarRecordatoriosCalendario(
    LIMITE_LOTE_DESPACHO,
    MAX_INTENTOS_DESPACHO,
  );

  let eventosEnviados = 0;

  for (const evento of eventos) {
    const miembros = await repositorio.listarMiembrosRelacion(evento.relacion_id);
    const siguienteRecordatorio = evento.rrule
      ? calcularSiguienteOcurrencia(
          evento.proximo_recordatorio_en,
          evento.rrule,
          evento.zona_horaria || 'UTC',
          ahora,
        )
      : null;

    let alMenosUnoEnviado = false;
    let huboErrorTransitorio = false;
    const iconoAutor = evento.creado_por
      ? await repositorio.obtenerUrlAvatarUsuario(evento.creado_por)
      : null;

    for (const usuarioId of miembros) {
      const suscripciones = await repositorio.listarSuscripcionesUsuario(usuarioId);
      if (suscripciones.length === 0) {
        await repositorio.registrarNotificacion({
          tipo: 'calendario',
          objetivoId: evento.id,
          usuarioDestinoId: usuarioId,
          suscripcionId: null,
          estado: 'sin_suscripciones',
          codigoHttp: null,
          error: null,
        });
        continue;
      }

      for (const suscripcion of suscripciones) {
        const resultado = await pasarelaPush.enviarNotificacionPush(suscripcion, {
          titulo: `Recordatorio: ${evento.titulo}`,
          cuerpo:
            evento.descripcion.trim() ||
            'Tienes una cita o fecha especial próxima en nuestro calendario.',
          url: `/calendario?evento=${evento.id}`,
          ocultarVistaPrevia: false,
          iconoUrl: iconoAutor,
        });

        await repositorio.registrarNotificacion({
          tipo: 'calendario',
          objetivoId: evento.id,
          usuarioDestinoId: usuarioId,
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
    }

    if (alMenosUnoEnviado || !huboErrorTransitorio) {
      await repositorio.marcarRecordatorioCalendarioEnviado(evento.id, siguienteRecordatorio);
      eventosEnviados += 1;
    } else {
      await repositorio.marcarRecordatorioCalendarioReintentoOFallido(
        evento.id,
        evento.intentos_recordatorio,
        MAX_INTENTOS_DESPACHO,
        calcularBackoffIso(evento.intentos_recordatorio, ahora),
      );
      reintentosOFallidos += 1;
    }
  }

  return {
    procesados: mensajes.length,
    enviados,
    reintentosOFallidos,
    suscripcionesEliminadas,
    eventosProcesados: eventos.length,
    eventosEnviados,
  };
}
