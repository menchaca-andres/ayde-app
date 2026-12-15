import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { EventoCalendario } from '../dominio/entidades/evento-calendario';
import type { RepositorioCalendario } from '../dominio/puertos/repositorio-calendario';
import { REPOSITORIO_CALENDARIO } from '../dominio/tokens-inyeccion';
import { ServicioAutenticacion } from './servicio-autenticacion';
import { ServicioCalendario } from './servicio-calendario';
import { ServicioContadorHitos } from './servicio-contador-hitos';

function crearEventoMock(parcial: Partial<EventoCalendario> = {}): EventoCalendario {
  return {
    id: 'evt-real-1',
    relacionId: 'rel-1',
    creadoPor: 'usr-1',
    titulo: 'Cena Romántica',
    descripcion: 'Con velas',
    todoElDia: false,
    fecha: null,
    iniciaEn: '2026-12-20T00:00:00.000Z',
    terminaEn: '2026-12-20T02:00:00.000Z',
    zonaHoraria: 'America/La_Paz',
    rrule: null,
    minutosRecordatorio: 30,
    proximoRecordatorioEn: '2026-12-19T23:30:00.000Z',
    estadoRecordatorio: 'pendiente',
    categoria: 'cita',
    creadoEn: '2026-12-15T12:00:00.000Z',
    actualizadoEn: '2026-12-15T12:00:00.000Z',
    ...parcial,
  };
}

describe('ServicioCalendario', () => {
  it('aplica Optimistic UI al crear un evento y revierte si falla el servidor', async () => {
    const repoMock: RepositorioCalendario = {
      listarEventos: vi.fn().mockResolvedValue([]),
      crearEvento: vi.fn().mockResolvedValue(crearEventoMock()),
      actualizarEvento: vi.fn(),
      eliminarEvento: vi.fn().mockRejectedValue(new Error('Error de red')),
      suscribirCambios: vi.fn().mockReturnValue(() => undefined),
    };

    TestBed.configureTestingModule({
      providers: [
        ServicioCalendario,
        { provide: REPOSITORIO_CALENDARIO, useValue: repoMock },
        {
          provide: ServicioAutenticacion,
          useValue: { usuarioActual: signal({ id: 'usr-1', correo: 'el@ejemplo.ayde' }) },
        },
        {
          provide: ServicioContadorHitos,
          useValue: { resumen: signal({ relacionId: 'rel-1' }) },
        },
      ],
    });

    const servicio = TestBed.inject(ServicioCalendario);

    const creado = await servicio.crearEvento({
      titulo: 'Cena Romántica',
      descripcion: 'Con velas',
      todoElDia: false,
      iniciaEn: '2026-12-20T00:00:00.000Z',
      terminaEn: '2026-12-20T02:00:00.000Z',
      zonaHoraria: 'America/La_Paz',
      minutosRecordatorio: 30,
      categoria: 'cita',
    });

    expect(creado?.id).toBe('evt-real-1');
    expect(servicio.eventos()).toHaveLength(1);

    const eliminado = await servicio.eliminarEvento('evt-real-1');
    expect(eliminado).toBe(false);
    expect(servicio.eventos()).toHaveLength(1);
    expect(servicio.error()).toContain('No pudimos eliminar');
  });
});
