import { TestBed } from '@angular/core/testing';
import type { RepositorioAutenticacion } from '../dominio/puertos/repositorio-autenticacion';
import { REPOSITORIO_AUTENTICACION } from '../dominio/tokens-inyeccion';
import { ServicioAutenticacion } from './servicio-autenticacion';

describe('ServicioAutenticacion', () => {
  it('actualiza el estado de sesión al iniciar y cerrar sesión', async () => {
    const repositorioFalso: RepositorioAutenticacion = {
      async iniciarSesion({ correo }) {
        return { usuario: { id: 'usuario-1', correo }, error: null };
      },
      async cerrarSesion() {
        return;
      },
      async obtenerUsuarioActual() {
        return null;
      },
      suscribirCambiosSesion() {
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: REPOSITORIO_AUTENTICACION,
          useValue: repositorioFalso,
        },
      ],
    });

    const servicio = TestBed.inject(ServicioAutenticacion);
    expect(servicio.estaAutenticado()).toBe(false);

    const exito = await servicio.iniciarSesion({
      correo: 'ella@ejemplo.ayde',
      contrasena: 'clave-segura-123',
    });

    expect(exito).toBe(true);
    expect(servicio.estaAutenticado()).toBe(true);
    expect(servicio.usuarioActual()?.correo).toBe('ella@ejemplo.ayde');

    await servicio.cerrarSesion();
    expect(servicio.estaAutenticado()).toBe(false);
  });
});
