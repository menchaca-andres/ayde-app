import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { CapituloCuento, Cuento, RecursoMultimedia } from '../../dominio/entidades/cuento';
import type { RepositorioAutenticacion } from '../../dominio/puertos/repositorio-autenticacion';
import type { RepositorioCuentos } from '../../dominio/puertos/repositorio-cuentos';
import type { RepositorioHitos } from '../../dominio/puertos/repositorio-hitos';
import type { RepositorioMultimedia } from '../../dominio/puertos/repositorio-multimedia';
import {
  REPOSITORIO_AUTENTICACION,
  REPOSITORIO_CUENTOS,
  REPOSITORIO_HITOS,
  REPOSITORIO_MULTIMEDIA,
} from '../../dominio/tokens-inyeccion';
import { ServicioCuentos } from '../../nucleo/servicio-cuentos';
import { PaginaCuentos } from './pagina-cuentos';

const CUENTO_PRUEBA: Cuento = {
  id: 'cuento-1',
  relacionId: '11111111-1111-4111-8111-111111111111',
  autorId: 'usr-1',
  titulo: 'Nuestra Historia',
  slug: 'nuestra-historia',
  resumen: 'Resumen',
  portadaRecursoId: null,
  temaId: 'romantico',
  estado: 'publicado',
  publicadoEn: '2026-12-15T10:00:00Z',
  creadoEn: '2026-12-15T10:00:00Z',
  actualizadoEn: '2026-12-15T10:00:00Z',
};

const CAPITULO_PRUEBA: CapituloCuento = {
  id: 'cap-1',
  cuentoId: 'cuento-1',
  posicion: 1,
  titulo: 'Capítulo 1: El campo de tulipanes',
  bloques: [
    { tipo: 'texto', markdown: 'Bajo el cielo dorado de la tarde.' },
    { tipo: 'cita', texto: 'Siempre contigo.' },
  ],
  actualizadoEn: '2026-12-15T10:00:00Z',
};

describe('PaginaCuentos', () => {
  it('muestra la biblioteca y renderiza el capítulo con sus bloques y modo lectura', async () => {
    const repoAuth: RepositorioAutenticacion = {
      async iniciarSesion() {
        return { usuario: { id: 'usr-1', correo: 'el@ejemplo.ayde' }, error: null };
      },
      async cerrarSesion() {},
      async obtenerUsuarioActual() {
        return { id: 'usr-1', correo: 'el@ejemplo.ayde' };
      },
      suscribirCambiosSesion() {
        return () => undefined;
      },
    };

    const repoHitos: RepositorioHitos = {
      async obtenerResumenContador() {
        return null;
      },
      async listarHitos() {
        return [];
      },
      async crearHitoPersonalizado() {
        throw new Error('No usado');
      },
      suscribirCambios() {
        return () => undefined;
      },
    };

    const repoCuentos: RepositorioCuentos = {
      async listarCuentos() {
        return [CUENTO_PRUEBA];
      },
      async listarCapitulos() {
        return [CAPITULO_PRUEBA];
      },
      async crearCuento() {
        return CUENTO_PRUEBA;
      },
      async actualizarPortada() {},
      async guardarCapitulo() {
        return CAPITULO_PRUEBA;
      },
      async publicarCuento() {
        return CUENTO_PRUEBA;
      },
      suscribirCambios() {
        return () => undefined;
      },
    };

    const repoMultimedia: RepositorioMultimedia = {
      async subirImagenConVariantes(): Promise<RecursoMultimedia> {
        throw new Error('No usado');
      },
      async obtenerRecurso() {
        return null;
      },
      async descargarBlobOfflineSeguro() {
        return null;
      },
    };

    TestBed.configureTestingModule({
      imports: [PaginaCuentos],
      providers: [
        provideRouter([]),
        { provide: REPOSITORIO_AUTENTICACION, useValue: repoAuth },
        { provide: REPOSITORIO_HITOS, useValue: repoHitos },
        { provide: REPOSITORIO_CUENTOS, useValue: repoCuentos },
        { provide: REPOSITORIO_MULTIMEDIA, useValue: repoMultimedia },
      ],
    });

    const fixture = TestBed.createComponent(PaginaCuentos);
    const servicio = TestBed.inject(ServicioCuentos);
    await servicio.cargar();
    await servicio.cargarCapitulos('cuento-1');
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Nuestra Historia');
    expect(texto).toContain('Capítulo 1: El campo de tulipanes');
    expect(texto).toContain('Bajo el cielo dorado de la tarde.');
    expect(texto).toContain('Modo lectura');
  });
});
