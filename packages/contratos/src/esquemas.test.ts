import { describe, expect, it } from 'bun:test';
import {
  esquemaBloqueCuento,
  esquemaCrearCuento,
  esquemaCrearHito,
  esquemaCrearMensaje,
  esquemaCredencialesAcceso,
  esquemaGuardarCapitulo,
  esquemaGuardarEventoCalendario,
  esquemaRelacion,
  esquemaResumenContadorRpc,
  esquemaSuscripcionPushEntrada,
} from './esquemas';

describe('Contratos base de AYDE', () => {
  it('valida una relación con fecha ISO pura y modo de conteo válido', () => {
    const resultado = esquemaRelacion.safeParse({
      id: '11111111-1111-4111-8111-111111111111',
      fechaInicio: '2025-02-14',
      modoConteo: 'dia_1',
      creadoEn: '2026-12-14T00:00:00Z',
    });

    expect(resultado.success).toBe(true);
  });

  it('rechaza fechas con hora en fechaInicio', () => {
    const resultado = esquemaRelacion.safeParse({
      id: '11111111-1111-4111-8111-111111111111',
      fechaInicio: '2025-02-14T10:00:00Z',
      modoConteo: 'dia_1',
      creadoEn: '2026-12-14T00:00:00Z',
    });

    expect(resultado.success).toBe(false);
  });

  it('valida credenciales de acceso correctamente', () => {
    const valido = esquemaCredencialesAcceso.safeParse({
      correo: 'ella@ejemplo.ayde',
      contrasena: 'clave-segura-123',
    });
    const invalido = esquemaCredencialesAcceso.safeParse({
      correo: 'no-es-correo',
      contrasena: '123',
    });

    expect(valido.success).toBe(true);
    expect(invalido.success).toBe(false);
  });

  it('valida la creación de un hito personalizado y el resumen del contador RPC', () => {
    const hitoValido = esquemaCrearHito.safeParse({
      titulo: 'Nuestro primer café',
      descripcion: 'Aquel día que hablamos durante horas.',
      fechaObjetivo: '2025-03-10',
    });
    expect(hitoValido.success).toBe(true);

    const resumenValido = esquemaResumenContadorRpc.safeParse({
      relacion_id: '11111111-1111-4111-8111-111111111111',
      fecha_inicio: '2025-02-14',
      fecha_actual_local: '2025-07-01',
      zona_horaria: 'America/La_Paz',
      modo_conteo: 'dia_1',
      dias_totales: 138,
      anios: 0,
      meses: 4,
      dias_restantes: 17,
      proximo_hito_dias: 200,
      proximo_hito_titulo: '200 días juntos',
      porcentaje_progreso: '69.0',
    });
    expect(resumenValido.success).toBe(true);
  });

  it('valida la creación de mensajitos instantáneos, programados y recurrentes', () => {
    const instantaneo = esquemaCrearMensaje.safeParse({
      titulo: 'Buenos días',
      cuerpo: 'Que tengas un día precioso.',
      tipo: 'instantaneo',
      ocultarVistaPrevia: true,
    });
    expect(instantaneo.success).toBe(true);

    const programadoSinFecha = esquemaCrearMensaje.safeParse({
      cuerpo: 'Mensaje futuro',
      tipo: 'programado',
    });
    expect(programadoSinFecha.success).toBe(false);

    const recurrenteValido = esquemaCrearMensaje.safeParse({
      cuerpo: 'Recordatorio semanal',
      tipo: 'recurrente',
      programadoEn: '2026-12-20T14:00:00Z',
      recurrencia: 'FREQ=WEEKLY;INTERVAL=1',
    });
    expect(recurrenteValido.success).toBe(true);
  });

  it('valida los datos de una suscripción Web Push', () => {
    const valida = esquemaSuscripcionPushEntrada.safeParse({
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
      p256dh: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U',
      auth: 'tBHItJI5svbpez7KI4CCXg',
      agenteUsuario: 'Safari iOS',
    });
    expect(valida.success).toBe(true);
  });

  it('valida cuentos y bloques heterogéneos de capítulos', () => {
    const cuento = esquemaCrearCuento.safeParse({
      titulo: 'El campo de tulipanes',
      resumen: 'Una tarde dorada juntos.',
      temaId: 'romantico',
    });
    expect(cuento.success).toBe(true);

    const capitulo = esquemaGuardarCapitulo.safeParse({
      titulo: 'Capítulo 1: El comienzo',
      posicion: 1,
      bloques: [
        { tipo: 'texto', markdown: 'Había una vez...' },
        { tipo: 'cita', texto: 'Siempre contigo.' },
        { tipo: 'efecto', nombre: 'petalos' },
        { tipo: 'separador' },
      ],
    });
    expect(capitulo.success).toBe(true);

    const bloqueInvalido = esquemaBloqueCuento.safeParse({
      tipo: 'imagen',
      recursoId: 'no-es-uuid',
    });
    expect(bloqueInvalido.success).toBe(false);
  });

  it('valida eventos de calendario de día completo y con hora en zona IANA', () => {
    const todoElDia = esquemaGuardarEventoCalendario.safeParse({
      titulo: 'Nuestro aniversario',
      todoElDia: true,
      fecha: '2027-02-14',
      zonaHoraria: 'America/La_Paz',
      rrule: 'FREQ=YEARLY;INTERVAL=1',
      categoria: 'aniversario',
    });
    expect(todoElDia.success).toBe(true);

    const sinFecha = esquemaGuardarEventoCalendario.safeParse({
      titulo: 'Inválido',
      todoElDia: true,
    });
    expect(sinFecha.success).toBe(false);

    const rangoInvertido = esquemaGuardarEventoCalendario.safeParse({
      titulo: 'Cena invertida',
      todoElDia: false,
      iniciaEn: '2026-12-20T22:00:00Z',
      terminaEn: '2026-12-20T20:00:00Z',
    });
    expect(rangoInvertido.success).toBe(false);
  });
});
