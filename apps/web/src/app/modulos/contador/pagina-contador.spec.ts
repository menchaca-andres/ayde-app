import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Hito } from '../../dominio/entidades/hito';
import type { ResumenContador } from '../../dominio/entidades/resumen-contador';
import type { RepositorioHitos } from '../../dominio/puertos/repositorio-hitos';
import { REPOSITORIO_HITOS } from '../../dominio/tokens-inyeccion';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { PaginaContador } from './pagina-contador';

const RESUMEN_FALSO: ResumenContador = {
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

describe('PaginaContador', () => {
  it('muestra el contador romántico clásico y lista los recuerdos guardados', async () => {
    const hitoPrueba: Hito = {
      id: 'h-1',
      relacionId: RESUMEN_FALSO.relacionId,
      tipo: 'automatico',
      titulo: '100 días juntos',
      descripcion: null,
      umbralDias: 100,
      fechaObjetivo: '2025-05-24',
      desbloqueadoEn: '2025-05-24T00:00:00Z',
      icono: 'corazon',
      temaId: 'romantico',
      creadoEn: '2025-05-24T00:00:00Z',
    };

    const repositorioFalso: RepositorioHitos = {
      async obtenerResumenContador() {
        return RESUMEN_FALSO;
      },
      async listarHitos() {
        return [hitoPrueba];
      },
      async crearHitoPersonalizado(relacionId, entrada) {
        return {
          ...hitoPrueba,
          id: 'h-2',
          relacionId,
          tipo: 'personalizado',
          titulo: entrada.titulo,
          desbloqueadoEn: null,
        };
      },
      suscribirCambios() {
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      imports: [PaginaContador],
      providers: [
        provideRouter([]),
        { provide: REPOSITORIO_HITOS, useValue: repositorioFalso },
      ],
    });

    const fixture = TestBed.createComponent(PaginaContador);
    const servicio = TestBed.inject(ServicioContadorHitos);
    await servicio.cargar('America/La_Paz');
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('138');
    expect(texto).toContain('días caminando juntos');
    expect(texto).toContain('100 días juntos');
    expect(texto).toContain('Añadir foto');
    expect(texto).not.toContain('Símbolo');
  });
});
