import { describe, expect, it } from 'bun:test';
import {
  esquemaCrearHito,
  esquemaCredencialesAcceso,
  esquemaRelacion,
  esquemaResumenContadorRpc,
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
});
