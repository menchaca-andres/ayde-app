import { describe, expect, it } from 'bun:test';
import { esquemaCredencialesAcceso, esquemaRelacion } from './esquemas';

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
});
