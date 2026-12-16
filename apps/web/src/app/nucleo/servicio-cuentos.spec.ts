import { TestBed } from '@angular/core/testing';
import type { CapituloCuento, Cuento, RecursoMultimedia } from '../dominio/entidades/cuento';
import type { RepositorioAutenticacion } from '../dominio/puertos/repositorio-autenticacion';
import type { RepositorioCuentos } from '../dominio/puertos/repositorio-cuentos';
import type { RepositorioHitos } from '../dominio/puertos/repositorio-hitos';
import type { RepositorioMultimedia } from '../dominio/puertos/repositorio-multimedia';
import {
  REPOSITORIO_AUTENTICACION,
  REPOSITORIO_CUENTOS,
  REPOSITORIO_HITOS,
  REPOSITORIO_MULTIMEDIA,
} from '../dominio/tokens-inyeccion';
import { ServicioAutenticacion } from './servicio-autenticacion';
import { ServicioCuentos } from './servicio-cuentos';

const CUENTO_BASE: Cuento = {
  id: 'cuento-1',
  relacionId: '11111111-1111-4111-8111-111111111111',
  autorId: 'usr-1',
  titulo: 'Nuestra Historia',
  slug: 'nuestra-historia',
  resumen: 'Tres capítulos sobre nosotros.',
  portadaRecursoId: null,
  temaId: 'romantico',
  estado: 'borrador',
  publicadoEn: null,
  creadoEn: '2026-12-15T10:00:00Z',
  actualizadoEn: '2026-12-15T10:00:00Z',
};

const CAPITULO_BASE: CapituloCuento = {
  id: 'cap-1',
  cuentoId: 'cuento-1',
  posicion: 1,
  titulo: 'Capítulo 1: El comienzo',
  bloques: [{ tipo: 'texto', markdown: 'Había una vez...' }],
  actualizadoEn: '2026-12-15T10:00:00Z',
};

describe('ServicioCuentos', () => {
  it('crea borrador, guarda capítulos y publica el cuento actualizando señales', async () => {
    const repoAuth: RepositorioAutenticacion = {
      async iniciarSesion({ correo }) {
        return { usuario: { id: 'usr-1', correo }, error: null };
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
        return [CUENTO_BASE];
      },
      async listarCapitulos() {
        return [CAPITULO_BASE];
      },
      async crearCuento(_rel, _autor, entrada) {
        return { ...CUENTO_BASE, id: 'cuento-2', titulo: entrada.titulo };
      },
      async actualizarPortada() {},
      async guardarCapitulo(cuentoId, entrada) {
        return { ...CAPITULO_BASE, cuentoId, titulo: entrada.titulo, bloques: entrada.bloques };
      },
      async publicarCuento(cuentoId) {
        return { ...CUENTO_BASE, id: cuentoId, estado: 'publicado', publicadoEn: '2026-12-15T12:00:00Z' };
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
      providers: [
        { provide: REPOSITORIO_AUTENTICACION, useValue: repoAuth },
        { provide: REPOSITORIO_HITOS, useValue: repoHitos },
        { provide: REPOSITORIO_CUENTOS, useValue: repoCuentos },
        { provide: REPOSITORIO_MULTIMEDIA, useValue: repoMultimedia },
      ],
    });

    const auth = TestBed.inject(ServicioAutenticacion);
    await auth.iniciarSesion({ correo: 'el@ejemplo.ayde', contrasena: 'clave-local-123' });

    const servicio = TestBed.inject(ServicioCuentos);
    await servicio.cargar();
    expect(servicio.borradoresPropios()).toHaveLength(1);

    await servicio.guardarCapitulo('cuento-1', {
      titulo: 'Capítulo 1: Renovado',
      posicion: 1,
      bloques: [{ tipo: 'texto', markdown: 'Texto actualizado.' }],
    });
    expect(servicio.capitulosPorCuento()['cuento-1']?.[0]?.titulo).toBe('Capítulo 1: Renovado');

    const publicado = await servicio.publicarCuento('cuento-1');
    expect(publicado?.estado).toBe('publicado');
    expect(servicio.publicados()).toHaveLength(1);
  });
});
