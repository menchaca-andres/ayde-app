import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { RepositorioMultimedia } from '../dominio/puertos/repositorio-multimedia';
import type { RepositorioRelacion } from '../dominio/puertos/repositorio-relacion';
import { REPOSITORIO_MULTIMEDIA, REPOSITORIO_RELACION } from '../dominio/tokens-inyeccion';
import { ServicioAutenticacion } from './servicio-autenticacion';
import { ServicioContadorHitos } from './servicio-contador-hitos';
import {
  ServicioPerfilesRelacion,
  calcularResumenCumpleanos,
} from './servicio-perfiles-relacion';

describe('ServicioPerfilesRelacion', () => {
  it('calcula correctamente los días restantes y edad para el próximo cumpleaños', () => {
    const proximo = calcularResumenCumpleanos('2000-09-24', '2026-09-20');
    expect(proximo).toEqual({
      diasRestantes: 4,
      esHoy: false,
      fechaProximoIso: '2026-09-24',
      edadQueCumple: 26,
    });

    const hoy = calcularResumenCumpleanos('1999-12-15', '2026-12-15');
    expect(hoy?.esHoy).toBe(true);
    expect(hoy?.diasRestantes).toBe(0);

    const siguienteAnio = calcularResumenCumpleanos('1999-05-18', '2026-12-15');
    expect(siguienteAnio?.fechaProximoIso).toBe('2027-05-18');
  });

  it('actualiza la fecha de inicio de la relación y recarga el contador', async () => {
    const recargarContador = vi.fn().mockResolvedValue(undefined);
    const repoRelacion: RepositorioRelacion = {
      obtenerPerfilActual: vi.fn().mockResolvedValue(null),
      listarPerfilesRelacion: vi.fn().mockResolvedValue([
        {
          id: 'u-1',
          relacionId: 'rel-1',
          nombreVisible: 'Andrés',
          zonaHoraria: 'America/La_Paz',
          avatarRecursoId: null,
          fechaNacimiento: '1999-05-18',
        },
        {
          id: 'u-2',
          relacionId: 'rel-1',
          nombreVisible: 'Ayde',
          zonaHoraria: 'America/La_Paz',
          avatarRecursoId: null,
          fechaNacimiento: '2000-09-24',
        },
      ]),
      obtenerRelacionActual: vi.fn().mockResolvedValue({
        id: 'rel-1',
        fechaInicio: '2025-02-14',
        modoConteo: 'dia_1',
      }),
      actualizarPerfilPropio: vi.fn(),
      actualizarRelacion: vi.fn().mockResolvedValue({
        id: 'rel-1',
        fechaInicio: '2024-11-10',
        modoConteo: 'dia_1',
      }),
      suscribirCambios: vi.fn().mockReturnValue(() => undefined),
    };

    const repoMultimedia: RepositorioMultimedia = {
      subirImagenConVariantes: vi.fn(),
      obtenerRecurso: vi.fn().mockResolvedValue(null),
      descargarBlobOfflineSeguro: vi.fn().mockResolvedValue(null),
    };

    TestBed.configureTestingModule({
      providers: [
        ServicioPerfilesRelacion,
        { provide: REPOSITORIO_RELACION, useValue: repoRelacion },
        { provide: REPOSITORIO_MULTIMEDIA, useValue: repoMultimedia },
        {
          provide: ServicioAutenticacion,
          useValue: { usuarioActual: signal({ id: 'u-1', correo: 'el@ejemplo.ayde' }) },
        },
        {
          provide: ServicioContadorHitos,
          useValue: { cargar: recargarContador },
        },
      ],
    });

    const servicio = TestBed.inject(ServicioPerfilesRelacion);
    await servicio.cargar();
    expect(servicio.saludoPareja()).toBe('Ayde & Andrés');

    const ok = await servicio.actualizarRelacion({
      fechaInicio: '2024-11-10',
      modoConteo: 'dia_1',
    });
    expect(ok).toBe(true);
    expect(servicio.relacion()?.fechaInicio).toBe('2024-11-10');
    expect(recargarContador).toHaveBeenCalledWith(undefined, true);
  });
});
