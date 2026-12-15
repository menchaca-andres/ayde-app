import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ResumenContador } from '../../dominio/entidades/resumen-contador';
import type { RepositorioAutenticacion } from '../../dominio/puertos/repositorio-autenticacion';
import type { RepositorioHitos } from '../../dominio/puertos/repositorio-hitos';
import {
  REPOSITORIO_AUTENTICACION,
  REPOSITORIO_HITOS,
} from '../../dominio/tokens-inyeccion';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { PaginaInicio } from './pagina-inicio';

const RESUMEN_FALSO: ResumenContador = {
  relacionId: '11111111-1111-4111-8111-111111111111',
  fechaInicio: '2025-02-14',
  fechaActualLocal: '2026-12-15',
  zonaHoraria: 'America/La_Paz',
  modoConteo: 'dia_1',
  diasTotales: 670,
  anios: 1,
  meses: 10,
  diasRestantes: 1,
  proximoHitoDias: 700,
  proximoHitoTitulo: '700 días juntos',
  porcentajeProgreso: 70,
};

describe('PaginaInicio', () => {
  it('muestra la portada con el rango de fechas y el contador de días', async () => {
    const repositorioHitosFalso: RepositorioHitos = {
      async obtenerResumenContador() {
        return RESUMEN_FALSO;
      },
      async listarHitos() {
        return [];
      },
      async crearHitoPersonalizado() {
        throw new Error('No usado en esta prueba');
      },
      suscribirCambios() {
        return () => undefined;
      },
    };

    const repositorioAuthFalso: RepositorioAutenticacion = {
      async iniciarSesion() {
        return { usuario: null, error: null };
      },
      async cerrarSesion() {
        return;
      },
      async obtenerUsuarioActual() {
        return { id: 'usuario-1', correo: 'ella@ejemplo.ayde' };
      },
      suscribirCambiosSesion() {
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      imports: [PaginaInicio],
      providers: [
        provideRouter([]),
        { provide: REPOSITORIO_HITOS, useValue: repositorioHitosFalso },
        { provide: REPOSITORIO_AUTENTICACION, useValue: repositorioAuthFalso },
      ],
    });

    const fixture = TestBed.createComponent(PaginaInicio);
    const servicio = TestBed.inject(ServicioContadorHitos);
    await servicio.cargar('America/La_Paz');
    fixture.detectChanges();

    const elemento = fixture.nativeElement as HTMLElement;
    const imagen = elemento.querySelector<HTMLImageElement>('.imagen-portada');
    const rango = elemento.querySelector('.rango-fechas')?.textContent?.trim() ?? '';
    const contador = elemento.querySelector('.contador-portada')?.textContent ?? '';

    expect(imagen?.getAttribute('src')).toBe('/imagenes/portada-contador.jpg');
    expect(rango).toContain('14 feb 2025');
    expect(rango).toContain('15 dic 2026');
    expect(contador).toContain('670');
    expect(contador).toContain('días');
  });
});
