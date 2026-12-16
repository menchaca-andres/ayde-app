import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Mensaje } from '../../dominio/entidades/mensaje';
import type { RepositorioAutenticacion } from '../../dominio/puertos/repositorio-autenticacion';
import type { RepositorioMensajes } from '../../dominio/puertos/repositorio-mensajes';
import type { RepositorioNotificaciones } from '../../dominio/puertos/repositorio-notificaciones';
import {
  REPOSITORIO_AUTENTICACION,
  REPOSITORIO_MENSAJES,
  REPOSITORIO_NOTIFICACIONES,
} from '../../dominio/tokens-inyeccion';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioMensajes } from '../../nucleo/servicio-mensajes';
import { PaginaMensajes } from './pagina-mensajes';

const MENSAJE_PRUEBA: Mensaje = {
  id: 'msg-1',
  relacionId: '11111111-1111-4111-8111-111111111111',
  remitenteId: 'usr-el',
  destinatarioId: 'usr-ella',
  tipo: 'instantaneo',
  titulo: 'Buenos días',
  cuerpo: 'Que tengas un día hermoso.',
  ocultarVistaPrevia: false,
  programadoEn: '2026-12-15T10:00:00Z',
  recurrencia: null,
  estado: 'enviado',
  intentos: 1,
  enviadoEn: '2026-12-15T10:00:01Z',
  leidoEn: null,
  creadoEn: '2026-12-15T10:00:00Z',
};

describe('PaginaMensajes', () => {
  it('muestra la bandeja de recibidos y abre la carta al tocar un mensajito', async () => {
    const repoAuth: RepositorioAutenticacion = {
      async iniciarSesion({ correo }) {
        return { usuario: { id: 'usr-ella', correo }, error: null };
      },
      async cerrarSesion() {},
      async obtenerUsuarioActual() {
        return { id: 'usr-ella', correo: 'ella@ejemplo.ayde' };
      },
      suscribirCambiosSesion() {
        return () => undefined;
      },
    };

    const repoMensajes: RepositorioMensajes = {
      async listarMensajes() {
        return [MENSAJE_PRUEBA];
      },
      async programarMensaje() {
        return MENSAJE_PRUEBA;
      },
      async marcarLeido() {
        return { ...MENSAJE_PRUEBA, estado: 'leido', leidoEn: '2026-12-15T10:05:00Z' };
      },
      async eliminarMensaje() {},
      suscribirCambios() {
        return () => undefined;
      },
    };

    const repoPush: RepositorioNotificaciones = {
      async guardarSuscripcion() {},
      async eliminarSuscripcionPorEndpoint() {},
      async tieneSuscripcionActiva() {
        return false;
      },
    };

    TestBed.configureTestingModule({
      imports: [PaginaMensajes],
      providers: [
        provideRouter([]),
        { provide: REPOSITORIO_AUTENTICACION, useValue: repoAuth },
        { provide: REPOSITORIO_MENSAJES, useValue: repoMensajes },
        { provide: REPOSITORIO_NOTIFICACIONES, useValue: repoPush },
      ],
    });

    const auth = TestBed.inject(ServicioAutenticacion);
    await auth.iniciarSesion({ correo: 'ella@ejemplo.ayde', contrasena: 'clave-local-123' });

    const fixture = TestBed.createComponent(PaginaMensajes);
    const servicio = TestBed.inject(ServicioMensajes);
    await servicio.cargar();
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.textContent).toContain('Buenos días');
    expect(raiz.textContent).toContain('Nuevo');

    const botonItem = raiz.querySelector<HTMLButtonElement>('.item-mensaje');
    botonItem?.click();
    fixture.detectChanges();

    const carta = raiz.querySelector('.carta-abierta');
    expect(carta?.textContent).toContain('Que tengas un día hermoso.');
  });
});
