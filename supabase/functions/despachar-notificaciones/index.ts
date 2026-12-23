import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  ejecutarDespachoNotificaciones,
  type EventoCalendarioReclamado,
  type MensajeReclamado,
  type RegistroAuditoriaPush,
  type RepositorioDespacho,
  type SuscripcionRegistrada,
} from '../_compartido/despachador-nucleo.ts';
import { crearPasarelaWebCrypto } from '../_compartido/pasarela-webcrypto.ts';
import { validarSecretoCron } from '../_compartido/validar-secreto-cron.ts';

function crearRepositorioSupabase(cliente: SupabaseClient): RepositorioDespacho {
  return {
    async reclamarMensajesPendientes(limite: number, maxIntentos: number): Promise<readonly MensajeReclamado[]> {
      const { data, error } = await cliente.rpc('reclamar_mensajes_pendientes', {
        p_limite: limite,
        p_max_intentos: maxIntentos,
      });
      if (error) {
        throw new Error(`No se pudieron reclamar mensajes pendientes: ${error.message}`);
      }
      return (data ?? []) as MensajeReclamado[];
    },

    async reclamarRecordatoriosCalendario(
      limite: number,
      maxIntentos: number,
    ): Promise<readonly EventoCalendarioReclamado[]> {
      const { data, error } = await cliente.rpc('reclamar_recordatorios_calendario', {
        p_limite: limite,
        p_max_intentos: maxIntentos,
      });
      if (error) {
        throw new Error(`No se pudieron reclamar recordatorios de calendario: ${error.message}`);
      }
      return (data ?? []) as EventoCalendarioReclamado[];
    },

    async listarMiembrosRelacion(relacionId: string): Promise<readonly string[]> {
      const { data, error } = await cliente
        .from('perfiles')
        .select('id')
        .eq('relacion_id', relacionId);

      if (error) {
        throw new Error(`No se pudieron listar los miembros de la relación: ${error.message}`);
      }
      return (data ?? []).map((fila: { id: string }) => fila.id);
    },

    async listarSuscripcionesUsuario(usuarioId: string): Promise<readonly SuscripcionRegistrada[]> {
      const { data, error } = await cliente
        .from('suscripciones_push')
        .select('id, usuario_id, endpoint, p256dh, auth')
        .eq('usuario_id', usuarioId);

      if (error) {
        throw new Error(`No se pudieron leer suscripciones push: ${error.message}`);
      }
      return (data ?? []) as SuscripcionRegistrada[];
    },

    async obtenerZonaHorariaUsuario(usuarioId: string): Promise<string> {
      const { data } = await cliente
        .from('perfiles')
        .select('zona_horaria')
        .eq('id', usuarioId)
        .maybeSingle();

      return typeof data?.zona_horaria === 'string' && data.zona_horaria.trim()
        ? data.zona_horaria
        : 'UTC';
    },

    async obtenerUrlAvatarUsuario(usuarioId: string): Promise<string | null> {
      try {
        const { data: perfil } = await cliente
          .from('perfiles')
          .select('avatar_recurso_id')
          .eq('id', usuarioId)
          .maybeSingle();

        const recursoId = perfil?.avatar_recurso_id;
        if (typeof recursoId !== 'string' || !recursoId) {
          return null;
        }

        const { data: recurso } = await cliente
          .from('recursos_multimedia')
          .select('ruta_almacenamiento, variantes')
          .eq('id', recursoId)
          .maybeSingle();

        if (!recurso) {
          return null;
        }

        const variantes = Array.isArray(recurso.variantes)
          ? (recurso.variantes as Array<{ ancho?: number; ruta?: string }>)
          : [];
        const elegida =
          variantes.find((v) => v.ancho === 320 && typeof v.ruta === 'string') ??
          variantes.find((v) => v.ancho === 640 && typeof v.ruta === 'string');
        const ruta = elegida?.ruta ?? recurso.ruta_almacenamiento;

        if (typeof ruta !== 'string' || !ruta) {
          return null;
        }

        const { data: firmada } = await cliente.storage
          .from('medios')
          .createSignedUrl(ruta, 86400);

        return firmada?.signedUrl ?? null;
      } catch {
        return null;
      }
    },

    async obtenerUrlImagenRecurso(recursoId: string): Promise<string | null> {
      try {
        const { data: recurso } = await cliente
          .from('recursos_multimedia')
          .select('ruta_almacenamiento, variantes')
          .eq('id', recursoId)
          .maybeSingle();

        if (!recurso) {
          return null;
        }

        const variantes = Array.isArray(recurso.variantes)
          ? (recurso.variantes as Array<{ ancho?: number; ruta?: string }>)
          : [];
        const elegida =
          variantes.find((v) => v.ancho === 640 && typeof v.ruta === 'string') ??
          variantes.find((v) => v.ancho === 1280 && typeof v.ruta === 'string') ??
          variantes.find((v) => v.ancho === 320 && typeof v.ruta === 'string');
        const ruta = elegida?.ruta ?? recurso.ruta_almacenamiento;

        if (typeof ruta !== 'string' || !ruta) {
          return null;
        }

        const { data: firmada } = await cliente.storage
          .from('medios')
          .createSignedUrl(ruta, 86400);

        return firmada?.signedUrl ?? null;
      } catch {
        return null;
      }
    },

    async eliminarSuscripcionPush(suscripcionId: string): Promise<void> {
      await cliente.from('suscripciones_push').delete().eq('id', suscripcionId);
    },

    async registrarNotificacion(entrada: RegistroAuditoriaPush): Promise<void> {
      await cliente.from('registro_notificaciones').insert({
        tipo: entrada.tipo,
        objetivo_id: entrada.objetivoId,
        usuario_destino_id: entrada.usuarioDestinoId,
        suscripcion_id: entrada.suscripcionId,
        estado: entrada.estado,
        codigo_http: entrada.codigoHttp,
        error: entrada.error,
      });
    },

    async marcarMensajeEnviado(mensajeId: string, siguienteProgramadoEn: string | null): Promise<void> {
      if (siguienteProgramadoEn) {
        await cliente
          .from('mensajes')
          .update({
            estado: 'programado',
            programado_en: siguienteProgramadoEn,
            enviado_en: new Date().toISOString(),
            intentos: 0,
          })
          .eq('id', mensajeId);
        return;
      }

      await cliente
        .from('mensajes')
        .update({
          estado: 'enviado',
          enviado_en: new Date().toISOString(),
        })
        .eq('id', mensajeId);
    },

    async marcarMensajeReintentoOFallido(
      mensajeId: string,
      intentos: number,
      maxIntentos: number,
      proximoIntentoEn: string,
    ): Promise<void> {
      const agotado = intentos >= maxIntentos;
      await cliente
        .from('mensajes')
        .update(
          agotado
            ? { estado: 'fallido' }
            : { estado: 'programado', programado_en: proximoIntentoEn },
        )
        .eq('id', mensajeId);
    },

    async marcarRecordatorioCalendarioEnviado(
      eventoId: string,
      proximoRecordatorioEn: string | null,
    ): Promise<void> {
      if (proximoRecordatorioEn) {
        await cliente
          .from('eventos_calendario')
          .update({
            estado_recordatorio: 'pendiente',
            proximo_recordatorio_en: proximoRecordatorioEn,
            intentos_recordatorio: 0,
          })
          .eq('id', eventoId);
        return;
      }

      await cliente
        .from('eventos_calendario')
        .update({
          estado_recordatorio: 'enviado',
        })
        .eq('id', eventoId);
    },

    async marcarRecordatorioCalendarioReintentoOFallido(
      eventoId: string,
      intentos: number,
      maxIntentos: number,
      proximoIntentoEn: string,
    ): Promise<void> {
      const agotado = intentos >= maxIntentos;
      await cliente
        .from('eventos_calendario')
        .update(
          agotado
            ? { estado_recordatorio: 'fallido' }
            : { estado_recordatorio: 'pendiente', proximo_recordatorio_en: proximoIntentoEn },
        )
        .eq('id', eventoId);
    },
  };
}

function respuestaJson(cuerpo: Record<string, unknown>, estado: number): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (peticion: Request): Promise<Response> => {
  if (peticion.method !== 'POST') {
    return respuestaJson({ error: 'Método no permitido.' }, 405);
  }

  const secretoEsperado = Deno.env.get('CRON_SECRET');
  if (!validarSecretoCron(peticion, secretoEsperado)) {
    return respuestaJson({ error: 'No autorizado.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const vapidAsunto = Deno.env.get('VAPID_ASUNTO');
  const vapidPublica = Deno.env.get('VAPID_CLAVE_PUBLICA');
  const vapidPrivada = Deno.env.get('VAPID_CLAVE_PRIVADA');

  if (!supabaseUrl || !serviceRoleKey || !vapidAsunto || !vapidPublica || !vapidPrivada) {
    return respuestaJson(
      { error: 'Faltan variables de entorno obligatorias para despachar notificaciones.' },
      500,
    );
  }

  try {
    const cliente = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const repositorio = crearRepositorioSupabase(cliente);
    const pasarelaPush = crearPasarelaWebCrypto({
      asunto: vapidAsunto,
      clavePublica: vapidPublica,
      clavePrivada: vapidPrivada,
    });

    const resumen = await ejecutarDespachoNotificaciones(repositorio, pasarelaPush);
    return respuestaJson({ ok: true, ...resumen }, 200);
  } catch (error) {
    return respuestaJson(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Error inesperado al despachar notificaciones.',
      },
      500,
    );
  }
});
