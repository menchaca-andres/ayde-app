import { TestBed } from '@angular/core/testing';
import type { CrearMensajeEntrada } from '@ayde/contratos';
import type { Mensaje } from '../dominio/entidades/mensaje';
import type { RepositorioAutenticacion } from '../dominio/puertos/repositorio-autenticacion';
import type { RepositorioMensajes } from '../dominio/puertos/repositorio-mensajes';
import {
  REPOSITORIO_AUTENTICACION,
  REPOSITORIO_MENSAJES,
} from '../dominio/tokens-inyeccion';
import { ServicioAutenticacion } from './servicio-autenticacion';
import { ServicioMensajes } from './servicio-mensajes';

const MENSAJE_RECIBIDO: Mensaje = {
  id: 'msg-1',
  relacionId: '11111111-1111-4111-8111-111111111111',
  remitenteId: 'usr-el',
  destinatarioId: 'usr-ella',
  tipo: 'instantaneo',
  titulo: 'Buenos días',
  cuerpo: 'Que tengas un gran día.',
  ocultarVistaPrevia: false,
  programadoEn: '2026-12-15T10:00:00Z',
  recurrencia: null,
  estado: 'enviado',
  intentos: 1,
  enviadoEn: '2026-12-15T10:00:01Z',
  leidoEn: null,
  creadoEn: '2026-12-15T10:00:00Z',
};

function crearAuthFalso(): RepositorioAutenticacion {
  return {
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
}

describe('ServicioMensajes', () => {
  it('aplica Optimistic UI al enviar y al marcar un mensajito como leído', async () => {
    const repositorioFalso: RepositorioMensajes = {
      async listarMensajes() {
        return [MENSAJE_RECIBIDO];
      },
      async programarMensaje(entrada: CrearMensajeEntrada): Promise<Mensaje> {
        return {
          ...MENSAJE_RECIBIDO,
          id: 'msg-confirmado',
          remitenteId: 'usr-ella',
          destinatarioId: 'usr-el',
          titulo: entrada.titulo ?? null,
          cuerpo: entrada.cuerpo,
          estado: 'programado',
        };
      },
      async marcarLeido(id: string): Promise<Mensaje> {
        return {
          ...MENSAJE_RECIBIDO,
          id,
          estado: 'leido',
          leidoEn: '2026-12-15T11:00:00Z',
        };
      },
      async eliminarMensaje() {},
      suscribirCambios() {
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: REPOSITORIO_AUTENTICACION, useValue: crearAuthFalso() },
        { provide: REPOSITORIO_MENSAJES, useValue: repositorioFalso },
      ],
    });

    const auth = TestBed.inject(ServicioAutenticacion);
    await auth.iniciarSesion({ correo: 'ella@ejemplo.ayde', contrasena: 'clave-local-123' });

    const servicio = TestBed.inject(ServicioMensajes);
    await servicio.cargar();

    expect(servicio.cantidadNoLeidos()).toBe(1);

    await servicio.marcarComoLeido('msg-1');
    expect(servicio.cantidadNoLeidos()).toBe(0);

    const enviado = await servicio.enviarMensaje({
      titulo: 'Hola',
      cuerpo: 'Te extraño',
      tipo: 'instantaneo',
      ocultarVistaPrevia: false,
    });
    expect(enviado?.id).toBe('msg-confirmado');
    expect(servicio.enviados()).toHaveLength(1);
  });

  it('revierte el estado optimista si falla el envío en el servidor', async () => {
    const repositorioFalso: RepositorioMensajes = {
      async listarMensajes() {
        return [];
      },
      async programarMensaje() {
        throw new Error('Sin conexión');
      },
      async marcarLeido() {
        throw new Error('No usado');
      },
      async eliminarMensaje() {},
      suscribirCambios() {
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: REPOSITORIO_AUTENTICACION, useValue: crearAuthFalso() },
        { provide: REPOSITORIO_MENSAJES, useValue: repositorioFalso },
      ],
    });

    const servicio = TestBed.inject(ServicioMensajes);
    await servicio.cargar();

    const resultado = await servicio.enviarMensaje({
      cuerpo: 'Intento fallido',
      tipo: 'instantaneo',
      ocultarVistaPrevia: false,
    });

    expect(resultado).toBeNull();
    expect(servicio.mensajes()).toHaveLength(0);
    expect(servicio.error()).toContain('No fue posible enviar');
  });
});
