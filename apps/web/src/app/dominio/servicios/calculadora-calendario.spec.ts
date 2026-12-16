import { describe, expect, it } from 'vitest';
import type { EventoCalendario } from '../entidades/evento-calendario';
import {
  calcularProximoRecordatorioUtc,
  construirCuadriculaMes,
  construirSemanaCalendario,
  expandirEventosEnRango,
} from './calculadora-calendario';

function crearEventoPrueba(parcial: Partial<EventoCalendario> = {}): EventoCalendario {
  return {
    id: 'evt-1',
    relacionId: 'rel-1',
    creadoPor: 'usr-1',
    titulo: 'Aniversario',
    descripcion: 'Celebración juntos',
    todoElDia: true,
    fecha: '2025-02-14',
    iniciaEn: null,
    terminaEn: null,
    zonaHoraria: 'America/La_Paz',
    rrule: 'FREQ=YEARLY;INTERVAL=1',
    minutosRecordatorio: 60,
    proximoRecordatorioEn: null,
    estadoRecordatorio: 'pendiente',
    categoria: 'aniversario',
    creadoEn: '2025-02-14T00:00:00Z',
    actualizadoEn: '2025-02-14T00:00:00Z',
    ...parcial,
  };
}

describe('calculadora-calendario', () => {
  it('expande eventos anuales de día completo sin desplazamiento por zona horaria', () => {
    const aniversario = crearEventoPrueba();
    const ocurrencias = expandirEventosEnRango(
      [aniversario],
      '2027-02-01',
      '2027-02-28',
      'America/La_Paz',
    );

    expect(ocurrencias).toHaveLength(1);
    expect(ocurrencias[0]?.fechaIso).toBe('2027-02-14');
    expect(ocurrencias[0]?.esRecurrente).toBe(true);
  });

  it('ajusta fin de mes al expandir recurrencias mensuales (31 ene -> 28 feb)', () => {
    const mensual = crearEventoPrueba({
      id: 'evt-mensual',
      titulo: 'Mesiversario',
      fecha: '2026-01-31',
      rrule: 'FREQ=MONTHLY;INTERVAL=1',
    });

    const ocurrencias = expandirEventosEnRango([mensual], '2026-01-01', '2026-03-31', 'UTC');
    expect(ocurrencias.map((o) => o.fechaIso)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
    ]);
  });

  it('calcula proximo_recordatorio_en en UTC avanzando ocurrencias pasadas', () => {
    const proximo = calcularProximoRecordatorioUtc({
      todoElDia: false,
      fecha: null,
      iniciaEn: '2026-12-01T00:00:00.000Z', // 20:00 America/La_Paz del 30 nov
      zonaHoraria: 'America/La_Paz',
      minutosRecordatorio: 30,
      rrule: 'FREQ=WEEKLY;INTERVAL=1',
      ahora: new Date('2026-12-10T00:00:00.000Z'),
    });

    expect(proximo).toBe('2026-12-14T23:30:00.000Z');
  });

  it('construye la cuadrícula mensual de 42 días y la semana de 7 días', () => {
    const cena = crearEventoPrueba({
      id: 'evt-cena',
      titulo: 'Cena Romántica',
      todoElDia: false,
      fecha: null,
      iniciaEn: '2026-12-20T00:00:00.000Z', // 19 dic 20:00 America/La_Paz
      rrule: null,
    });
    const ocurrencias = expandirEventosEnRango(
      [cena],
      '2026-11-30',
      '2027-01-10',
      'America/La_Paz',
    );
    const celdas = construirCuadriculaMes(2026, 11, '2026-12-15', ocurrencias);
    expect(celdas).toHaveLength(42);
    expect(celdas.find((c) => c.fechaIso === '2026-12-19')?.ocurrencias).toHaveLength(1);

    const semana = construirSemanaCalendario('2026-12-19', '2026-12-15', ocurrencias);
    expect(semana).toHaveLength(7);
    expect(semana[0]?.nombreCorto).toBe('Lun');
    expect(semana.find((d) => d.fechaIso === '2026-12-19')?.ocurrencias).toHaveLength(1);
  });
});
