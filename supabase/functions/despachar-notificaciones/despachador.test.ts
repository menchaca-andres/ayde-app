import { describe, expect, it } from 'bun:test';
import {
  ejecutarDespachoNotificaciones,
  type EventoCalendarioReclamado,
  type MensajeReclamado,
  type RegistroAuditoriaPush,
  type RepositorioDespacho,
  type SuscripcionRegistrada,
} from '../_compartido/despachador-nucleo.ts';
import {
  construirCuerpoPublicoPush,
  type CargaNotificacionPush,
  type PasarelaPush,
  type ResultadoEnvioPush,
  type SuscripcionPush,
} from '../_compartido/pasarela-push.ts';
import { calcularSiguienteOcurrencia } from '../_compartido/recurrencia.ts';
import { validarSecretoCron } from '../_compartido/validar-secreto-cron.ts';

function crearMensajeBase(parcial: Partial<MensajeReclamado> = {}): MensajeReclamado {
  return {
    id: 'msg-1',
    relacion_id: 'rel-1',
    remitente_id: 'usr-1',
    destinatario_id: 'usr-2',
    tipo: 'instantaneo',
    titulo: 'Para ti',
    cuerpo: 'Te quiero mucho',
    ocultar_vista_previa: false,
    programado_en: '2026-12-15T12:00:00.000Z',
    recurrencia: null,
    intentos: 1,
    ...parcial,
  };
}

function crearEventoBase(
  parcial: Partial<EventoCalendarioReclamado> = {},
): EventoCalendarioReclamado {
  return {
    id: 'evt-1',
    relacion_id: 'rel-1',
    creado_por: 'usr-1',
    titulo: 'Cena Romántica',
    descripcion: 'Reserva junto a la ventana',
    todo_el_dia: false,
    fecha: null,
    inicia_en: '2026-12-20T00:00:00.000Z',
    zona_horaria: 'America/La_Paz',
    rrule: null,
    proximo_recordatorio_en: '2026-12-19T23:00:00.000Z',
    intentos_recordatorio: 1,
    ...parcial,
  };
}

function crearRepositorioBase(parcial: Partial<RepositorioDespacho> = {}): RepositorioDespacho {
  return {
    async reclamarMensajesPendientes() {
      return [];
    },
    async reclamarRecordatoriosCalendario() {
      return [];
    },
    async listarMiembrosRelacion() {
      return ['usr-1', 'usr-2'];
    },
    async listarSuscripcionesUsuario() {
      return [];
    },
    async obtenerZonaHorariaUsuario() {
      return 'UTC';
    },
    async obtenerUrlAvatarUsuario() {
      return null;
    },
    async eliminarSuscripcionPush() {},
    async registrarNotificacion() {},
    async marcarMensajeEnviado() {},
    async marcarMensajeReintentoOFallido() {},
    async marcarRecordatorioCalendarioEnviado() {},
    async marcarRecordatorioCalendarioReintentoOFallido() {},
    ...parcial,
  };
}

describe('Despachador de notificaciones Web Push', () => {
  it('valida x-cron-secret en tiempo constante', () => {
    const valida = new Request('https://local.test', {
      method: 'POST',
      headers: { 'x-cron-secret': 'secreto-super-seguro' },
    });
    const invalida = new Request('https://local.test', {
      method: 'POST',
      headers: { 'x-cron-secret': 'secreto-incorrecto!!' },
    });

    expect(validarSecretoCron(valida, 'secreto-super-seguro')).toBe(true);
    expect(validarSecretoCron(invalida, 'secreto-super-seguro')).toBe(false);
    expect(validarSecretoCron(valida, undefined)).toBe(false);
  });

  it('calcula la siguiente ocurrencia recurrente respetando la zona horaria', () => {
    const siguienteDiaria = calcularSiguienteOcurrencia(
      '2026-12-15T12:00:00.000Z',
      'FREQ=DAILY;INTERVAL=1',
      'America/La_Paz',
      new Date('2026-12-15T12:01:00.000Z'),
    );
    expect(siguienteDiaria).toBe('2026-12-16T12:00:00.000Z');

    const siguienteMensual = calcularSiguienteOcurrencia(
      '2026-01-31T13:00:00.000Z',
      'FREQ=MONTHLY;INTERVAL=1',
      'UTC',
      new Date('2026-01-31T13:05:00.000Z'),
    );
    expect(siguienteMensual).toBe('2026-02-28T13:00:00.000Z');
  });

  it('envia push, limpia suscripciones 410 expiradas y reprograma mensajes recurrentes', async () => {
    const auditoria: RegistroAuditoriaPush[] = [];
    const eliminadas: string[] = [];
    const marcadosEnviados: Array<{ id: string; siguiente: string | null }> = [];
    const cargasEnviadas: CargaNotificacionPush[] = [];

    const suscripciones: SuscripcionRegistrada[] = [
      {
        id: 'sub-expirada',
        usuario_id: 'usr-2',
        endpoint: 'https://push.test/expirada',
        p256dh: 'p256dh-1',
        auth: 'auth-1',
      },
      {
        id: 'sub-activa',
        usuario_id: 'usr-2',
        endpoint: 'https://push.test/activa',
        p256dh: 'p256dh-2',
        auth: 'auth-2',
      },
    ];

    const repositorio = crearRepositorioBase({
      async reclamarMensajesPendientes() {
        return [
          crearMensajeBase({
            tipo: 'recurrente',
            ocultar_vista_previa: true,
            recurrencia: 'FREQ=DAILY;INTERVAL=1',
          }),
        ];
      },
      async listarSuscripcionesUsuario() {
        return suscripciones;
      },
      async obtenerZonaHorariaUsuario() {
        return 'America/La_Paz';
      },
      async obtenerUrlAvatarUsuario(usuarioId) {
        return `https://signed.ayde.test/avatares/${usuarioId}-320.webp`;
      },
      async eliminarSuscripcionPush(id) {
        eliminadas.push(id);
      },
      async registrarNotificacion(entrada) {
        auditoria.push(entrada);
      },
      async marcarMensajeEnviado(id, siguiente) {
        marcadosEnviados.push({ id, siguiente });
      },
      async marcarMensajeReintentoOFallido() {
        throw new Error('No deberia fallar en este caso');
      },
    });

    const pasarela: PasarelaPush = {
      async enviarNotificacionPush(
        suscripcion: SuscripcionPush,
        carga: CargaNotificacionPush,
      ): Promise<ResultadoEnvioPush> {
        cargasEnviadas.push(carga);
        if (suscripcion.endpoint.includes('expirada')) {
          return {
            enviado: false,
            codigoHttp: 410,
            suscripcionExpirada: true,
            detalleError: 'Gone',
          };
        }
        return { enviado: true, codigoHttp: 201, suscripcionExpirada: false };
      },
    };

    const resumen = await ejecutarDespachoNotificaciones(
      repositorio,
      pasarela,
      new Date('2026-12-15T12:01:00.000Z'),
    );

    expect(resumen).toEqual({
      procesados: 1,
      enviados: 1,
      reintentosOFallidos: 0,
      suscripcionesEliminadas: 1,
      eventosProcesados: 0,
      eventosEnviados: 0,
    });
    expect(eliminadas).toEqual(['sub-expirada']);
    expect(auditoria).toHaveLength(2);
    expect(cargasEnviadas[0]?.ocultarVistaPrevia).toBe(true);
    expect(cargasEnviadas[0]?.iconoUrl).toBe('https://signed.ayde.test/avatares/usr-1-320.webp');
    expect(marcadosEnviados).toEqual([
      { id: 'msg-1', siguiente: '2026-12-16T12:00:00.000Z' },
    ]);
  });

  it('reintenta con backoff ante errores 503 transitorios', async () => {
    const reintentos: Array<{ id: string; intentos: number; proximo: string }> = [];

    const repositorio = crearRepositorioBase({
      async reclamarMensajesPendientes() {
        return [crearMensajeBase({ intentos: 2 })];
      },
      async listarSuscripcionesUsuario() {
        return [
          {
            id: 'sub-1',
            usuario_id: 'usr-2',
            endpoint: 'https://push.test/ok',
            p256dh: 'p256dh',
            auth: 'auth',
          },
        ];
      },
      async marcarMensajeEnviado() {
        throw new Error('No debe marcarse enviado si fallo con 503');
      },
      async marcarMensajeReintentoOFallido(id, intentos, _max, proximo) {
        reintentos.push({ id, intentos, proximo });
      },
    });

    const pasarela: PasarelaPush = {
      async enviarNotificacionPush() {
        return {
          enviado: false,
          codigoHttp: 503,
          suscripcionExpirada: false,
          detalleError: 'Service Unavailable',
        };
      },
    };

    const resumen = await ejecutarDespachoNotificaciones(
      repositorio,
      pasarela,
      new Date('2026-12-15T12:00:00.000Z'),
    );

    expect(resumen.reintentosOFallidos).toBe(1);
    expect(reintentos).toEqual([
      { id: 'msg-1', intentos: 2, proximo: '2026-12-15T12:02:00.000Z' },
    ]);
  });

  it('despacha recordatorios recurrentes de calendario a ambos miembros y avanza proximo_recordatorio_en', async () => {
    const auditoria: RegistroAuditoriaPush[] = [];
    const cargas: CargaNotificacionPush[] = [];
    const eventosMarcados: Array<{ id: string; proximo: string | null }> = [];

    const repositorio = crearRepositorioBase({
      async reclamarRecordatoriosCalendario() {
        return [
          crearEventoBase({
            id: 'evt-recurrente',
            titulo: 'Noche de cine',
            rrule: 'FREQ=WEEKLY;INTERVAL=2',
            zona_horaria: 'America/La_Paz',
            proximo_recordatorio_en: '2026-12-20T00:30:00.000Z',
          }),
        ];
      },
      async listarMiembrosRelacion() {
        return ['usr-1', 'usr-2'];
      },
      async obtenerUrlAvatarUsuario(usuarioId) {
        return `https://signed.ayde.test/avatares/${usuarioId}-320.webp`;
      },
      async listarSuscripcionesUsuario(usuarioId) {
        return [
          {
            id: `sub-${usuarioId}`,
            usuario_id: usuarioId,
            endpoint: `https://push.test/${usuarioId}`,
            p256dh: 'p256dh',
            auth: 'auth',
          },
        ];
      },
      async registrarNotificacion(entrada) {
        auditoria.push(entrada);
      },
      async marcarRecordatorioCalendarioEnviado(id, proximo) {
        eventosMarcados.push({ id, proximo });
      },
    });

    const pasarela: PasarelaPush = {
      async enviarNotificacionPush(_sub, carga) {
        cargas.push(carga);
        return { enviado: true, codigoHttp: 201, suscripcionExpirada: false };
      },
    };

    const resumen = await ejecutarDespachoNotificaciones(
      repositorio,
      pasarela,
      new Date('2026-12-20T00:31:00.000Z'),
    );

    expect(resumen.eventosProcesados).toBe(1);
    expect(resumen.eventosEnviados).toBe(1);
    expect(cargas).toHaveLength(2);
    expect(cargas[0]?.url).toBe('/calendario?evento=evt-recurrente');
    expect(cargas[0]?.iconoUrl).toBe('https://signed.ayde.test/avatares/usr-1-320.webp');
    expect(auditoria.every((a) => a.tipo === 'calendario' && a.estado === 'enviado')).toBe(true);
    expect(eventosMarcados).toEqual([
      { id: 'evt-recurrente', proximo: '2027-01-03T00:30:00.000Z' },
    ]);
  });

  it('oculta el contenido real en pantalla de bloqueo cuando ocultarVistaPrevia es true e incluye la foto de perfil si existe', () => {
    const privado = construirCuerpoPublicoPush({
      titulo: 'Secreto',
      cuerpo: 'Te espero en el parque a las 7',
      url: '/mensajes?abrir=msg-9',
      ocultarVistaPrevia: true,
      iconoUrl: 'https://signed.ayde.test/avatares/ella-320.webp',
      imagenUrl: 'https://signed.ayde.test/dibujos/dibujo-640.webp',
    });
    const visible = construirCuerpoPublicoPush({
      titulo: 'Buenos días',
      cuerpo: 'Que tengas un día hermoso',
      url: '/mensajes?abrir=msg-10',
      ocultarVistaPrevia: false,
      iconoUrl: null,
      imagenUrl: 'https://signed.ayde.test/dibujos/dibujo-640.webp',
    });

    expect(privado['titulo']).toBe('AYDE');
    expect(privado['cuerpo']).toBe('Tienes un mensajito nuevo en AYDE.');
    expect(privado['url']).toBe('/mensajes?abrir=msg-9');
    expect(privado['icono']).toBe('https://signed.ayde.test/avatares/ella-320.webp');
    expect(privado['imagen']).toBeNull();
    expect(visible['titulo']).toBe('Buenos días');
    expect(visible['cuerpo']).toBe('Que tengas un día hermoso');
    expect(visible['icono']).toBe('/iconos/icono-192.png');
    expect(visible['imagen']).toBe('https://signed.ayde.test/dibujos/dibujo-640.webp');
  });
});
