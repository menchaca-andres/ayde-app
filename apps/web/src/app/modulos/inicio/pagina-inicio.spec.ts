import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ResumenContador } from '../../dominio/entidades/resumen-contador';
import type { RepositorioAutenticacion } from '../../dominio/puertos/repositorio-autenticacion';
import type { RepositorioCalendario } from '../../dominio/puertos/repositorio-calendario';
import type { RepositorioCuentos } from '../../dominio/puertos/repositorio-cuentos';
import type { RepositorioHitos } from '../../dominio/puertos/repositorio-hitos';
import type { RepositorioMensajes } from '../../dominio/puertos/repositorio-mensajes';
import type { RepositorioMultimedia } from '../../dominio/puertos/repositorio-multimedia';
import type { RepositorioNotificaciones } from '../../dominio/puertos/repositorio-notificaciones';
import type { RepositorioRelacion } from '../../dominio/puertos/repositorio-relacion';
import {
  REPOSITORIO_AUTENTICACION,
  REPOSITORIO_CALENDARIO,
  REPOSITORIO_CUENTOS,
  REPOSITORIO_HITOS,
  REPOSITORIO_MENSAJES,
  REPOSITORIO_MULTIMEDIA,
  REPOSITORIO_NOTIFICACIONES,
  REPOSITORIO_RELACION,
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
  it('muestra el dashboard Bento con el contador, rango de fechas y tarjeta postal de Mensajitos', async () => {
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
      async cerrarSesion() {},
      async obtenerUsuarioActual() {
        return { id: 'usuario-1', correo: 'ella@ejemplo.ayde' };
      },
      suscribirCambiosSesion() {
        return () => undefined;
      },
    };

    const repositorioMensajesFalso: RepositorioMensajes = {
      async listarMensajes() {
        return [];
      },
      async programarMensaje() {
        throw new Error('No usado');
      },
      async marcarLeido() {
        throw new Error('No usado');
      },
      async eliminarMensaje() {},
      suscribirCambios() {
        return () => undefined;
      },
    };

    const repositorioPushFalso: RepositorioNotificaciones = {
      async guardarSuscripcion() {},
      async eliminarSuscripcionPorEndpoint() {},
      async tieneSuscripcionActiva() {
        return false;
      },
    };

    const repositorioCuentosFalso: RepositorioCuentos = {
      async listarCuentos() {
        return [];
      },
      async listarCapitulos() {
        return [];
      },
      async crearCuento() {
        throw new Error('No usado');
      },
      async actualizarPortada() {},
      async guardarCapitulo() {
        throw new Error('No usado');
      },
      async publicarCuento() {
        throw new Error('No usado');
      },
      suscribirCambios() {
        return () => undefined;
      },
    };

    const repositorioMultimediaFalso: RepositorioMultimedia = {
      async subirImagenConVariantes() {
        throw new Error('No usado');
      },
      async obtenerRecurso() {
        return null;
      },
      async descargarBlobOfflineSeguro() {
        return null;
      },
    };

    const repositorioCalendarioFalso: RepositorioCalendario = {
      async listarEventos() {
        return [];
      },
      async crearEvento() {
        throw new Error('No usado');
      },
      async actualizarEvento() {
        throw new Error('No usado');
      },
      async eliminarEvento() {},
      suscribirCambios() {
        return () => undefined;
      },
    };

    const repositorioRelacionFalso: RepositorioRelacion = {
      async obtenerPerfilActual() {
        return null;
      },
      async listarPerfilesRelacion() {
        return [];
      },
      async obtenerRelacionActual() {
        return null;
      },
      async actualizarPerfilPropio() {
        throw new Error('No usado');
      },
      async actualizarRelacion() {
        throw new Error('No usado');
      },
      suscribirCambios() {
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      imports: [PaginaInicio],
      providers: [
        provideRouter([]),
        { provide: REPOSITORIO_HITOS, useValue: repositorioHitosFalso },
        { provide: REPOSITORIO_AUTENTICACION, useValue: repositorioAuthFalso },
        { provide: REPOSITORIO_MENSAJES, useValue: repositorioMensajesFalso },
        { provide: REPOSITORIO_NOTIFICACIONES, useValue: repositorioPushFalso },
        { provide: REPOSITORIO_CUENTOS, useValue: repositorioCuentosFalso },
        { provide: REPOSITORIO_MULTIMEDIA, useValue: repositorioMultimediaFalso },
        { provide: REPOSITORIO_CALENDARIO, useValue: repositorioCalendarioFalso },
        { provide: REPOSITORIO_RELACION, useValue: repositorioRelacionFalso },
      ],
    });

    const fixture = TestBed.createComponent(PaginaInicio);
    const servicio = TestBed.inject(ServicioContadorHitos);
    await servicio.cargar('America/La_Paz');
    fixture.detectChanges();

    const elemento = fixture.nativeElement as HTMLElement;
    const texto = elemento.textContent ?? '';
    const rango = elemento.querySelector('.rango-fechas')?.textContent?.trim() ?? '';

    expect(rango).toContain('14 feb 2025');
    expect(rango).toContain('15 dic 2026');
    expect(texto).toContain('670');
    expect(texto).toContain('Contador de Días');
    expect(texto).toContain('Mensajitos');
    expect(elemento.querySelector('.tarjeta-postal')).not.toBeNull();

    const botones = Array.from(elemento.querySelectorAll('button'));
    botones.find((b) => b.textContent?.trim() === 'Arcade')?.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['tema']).toBe('arcade');

    botones.find((b) => b.textContent?.trim() === 'Tulipanes')?.click();
    fixture.detectChanges();
    expect(texto).toContain('Escena 3D');
  });
});
