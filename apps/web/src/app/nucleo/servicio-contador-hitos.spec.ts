import { TestBed } from '@angular/core/testing';
import type { Hito } from '../dominio/entidades/hito';
import type { ResumenContador } from '../dominio/entidades/resumen-contador';
import type { RepositorioHitos } from '../dominio/puertos/repositorio-hitos';
import { REPOSITORIO_HITOS } from '../dominio/tokens-inyeccion';
import { limpiarAlmacenLocal } from './almacen-local';
import { ServicioContadorHitos } from './servicio-contador-hitos';

const RESUMEN_PRUEBA: ResumenContador = {
  relacionId: '11111111-1111-4111-8111-111111111111',
  fechaInicio: '2025-02-14',
  fechaActualLocal: '2025-07-01',
  zonaHoraria: 'America/La_Paz',
  modoConteo: 'dia_1',
  diasTotales: 138,
  anios: 0,
  meses: 4,
  diasRestantes: 17,
  proximoHitoDias: 200,
  proximoHitoTitulo: '200 días juntos',
  porcentajeProgreso: 69,
};

describe('ServicioContadorHitos', () => {
  beforeEach(() => {
    limpiarAlmacenLocal();
  });

  it('aplica Optimistic UI al crear un hito y reemplaza el temporal al confirmar', async () => {
    const repositorioFalso: RepositorioHitos = {
      async obtenerResumenContador() {
        return RESUMEN_PRUEBA;
      },
      async listarHitos() {
        return [];
      },
      async crearHitoPersonalizado(relacionId, entrada): Promise<Hito> {
        return {
          id: 'hito-real-1',
          relacionId,
          tipo: 'personalizado',
          titulo: entrada.titulo,
          descripcion: entrada.descripcion ?? null,
          umbralDias: entrada.umbralDias ?? null,
          fechaObjetivo: entrada.fechaObjetivo ?? null,
          desbloqueadoEn: null,
          icono: entrada.icono,
          temaId: 'romantico',
          creadoEn: '2026-12-14T00:00:00Z',
        };
      },
      suscribirCambios() {
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      providers: [{ provide: REPOSITORIO_HITOS, useValue: repositorioFalso }],
    });

    const servicio = TestBed.inject(ServicioContadorHitos);
    await servicio.cargar('America/La_Paz');

    const exito = await servicio.crearHitoPersonalizado({
      titulo: 'Primer atardecer juntos',
      icono: 'estrella',
    });

    expect(exito).toBe(true);
    expect(servicio.hitos().length).toBe(1);
    expect(servicio.hitos()[0]?.id).toBe('hito-real-1');
  });

  it('revierte el estado optimista si falla el guardado en el servidor', async () => {
    const repositorioConFallo: RepositorioHitos = {
      async obtenerResumenContador() {
        return RESUMEN_PRUEBA;
      },
      async listarHitos() {
        return [];
      },
      async crearHitoPersonalizado() {
        throw new Error('Error simulado');
      },
      suscribirCambios() {
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      providers: [{ provide: REPOSITORIO_HITOS, useValue: repositorioConFallo }],
    });

    const servicio = TestBed.inject(ServicioContadorHitos);
    await servicio.cargar('America/La_Paz');

    const exito = await servicio.crearHitoPersonalizado({
      titulo: 'Intento fallido',
      icono: 'estrella',
    });

    expect(exito).toBe(false);
    expect(servicio.hitos().length).toBe(0);
    expect(servicio.error()).toBeTruthy();
  });

  it('reordena automáticamente los recuerdos por fecha al editar un hito', async () => {
    const hitoA: Hito = {
      id: 'h-a',
      relacionId: RESUMEN_PRUEBA.relacionId,
      tipo: 'personalizado',
      titulo: 'Recuerdo A',
      descripcion: null,
      umbralDias: null,
      fechaObjetivo: '2025-03-10',
      desbloqueadoEn: '2025-03-10T00:00:00Z',
      icono: 'corazon',
      temaId: 'romantico',
      creadoEn: '2025-03-10T00:00:00Z',
    };
    const hitoB: Hito = {
      ...hitoA,
      id: 'h-b',
      titulo: 'Recuerdo B',
      fechaObjetivo: '2025-06-15',
      desbloqueadoEn: '2025-06-15T00:00:00Z',
      creadoEn: '2025-06-15T00:00:00Z',
    };

    const repositorio: RepositorioHitos = {
      async obtenerResumenContador() {
        return RESUMEN_PRUEBA;
      },
      async listarHitos() {
        return [hitoA, hitoB];
      },
      async crearHitoPersonalizado() {
        throw new Error('No usado');
      },
      async actualizarHito(id, entrada) {
        return {
          ...(id === 'h-b' ? hitoB : hitoA),
          titulo: entrada.titulo,
          descripcion: entrada.descripcion ?? null,
          fechaObjetivo: entrada.fechaObjetivo ?? null,
        };
      },
      suscribirCambios() {
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      providers: [{ provide: REPOSITORIO_HITOS, useValue: repositorio }],
    });

    const servicio = TestBed.inject(ServicioContadorHitos);
    await servicio.cargar('America/La_Paz');
    expect(servicio.hitos().map((h) => h.id)).toEqual(['h-a', 'h-b']);

    const ok = await servicio.actualizarHito('h-b', {
      titulo: 'Recuerdo B movido',
      fechaObjetivo: '2025-02-20',
    });

    expect(ok).toBe(true);
    expect(servicio.hitos().map((h) => h.id)).toEqual(['h-b', 'h-a']);
    expect(servicio.hitos()[0]?.titulo).toBe('Recuerdo B movido');
  });
});
