import { calcularContadorRelacion } from './calculadora-contador';

describe('calcularContadorRelacion', () => {
  it('calcula días totales en modo dia_1 y desglose exacto por calendario', () => {
    const resultado = calcularContadorRelacion({
      relacionId: '66666666-6666-4666-8666-666666666601',
      fechaInicio: '2025-02-14',
      fechaActualLocal: '2025-07-01',
      zonaHoraria: 'America/La_Paz',
      modoConteo: 'dia_1',
      hitos: [],
    });

    expect(resultado.diasTotales).toBe(138);
    expect(resultado.anios).toBe(0);
    expect(resultado.meses).toBe(4);
    expect(resultado.diasRestantes).toBe(17);
    expect(resultado.proximoHitoDias).toBe(200);
    expect(resultado.porcentajeProgreso).toBe(69);
  });

  it('respeta modo dia_0 y maneja años bisiestos sin desfase', () => {
    const resultado = calcularContadorRelacion({
      relacionId: '66666666-6666-4666-8666-666666666601',
      fechaInicio: '2024-02-29',
      fechaActualLocal: '2025-02-28',
      zonaHoraria: 'UTC',
      modoConteo: 'dia_0',
      hitos: [],
    });

    expect(resultado.diasTotales).toBe(365);
    expect(resultado.anios).toBe(0);
    expect(resultado.meses).toBe(11);
    expect(resultado.diasRestantes).toBe(30);
  });

  it('devuelve cero si la fecha de inicio es futura', () => {
    const resultado = calcularContadorRelacion({
      relacionId: '66666666-6666-4666-8666-666666666601',
      fechaInicio: '2027-01-01',
      fechaActualLocal: '2026-12-14',
      zonaHoraria: 'UTC',
      modoConteo: 'dia_1',
      hitos: [],
    });

    expect(resultado.diasTotales).toBe(0);
    expect(resultado.porcentajeProgreso).toBe(0);
  });
});
