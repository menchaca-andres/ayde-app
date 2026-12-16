import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { REPOSITORIO_AUTENTICACION } from './dominio/tokens-inyeccion';
import type { RepositorioAutenticacion } from './dominio/puertos/repositorio-autenticacion';
import { App } from './app';
import { routes } from './app.routes';

function crearRepositorioAutenticacionFalso(): RepositorioAutenticacion {
  return {
    async iniciarSesion() {
      return { usuario: { id: 'u-1', correo: 'ella@ejemplo.ayde' }, error: null };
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
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        {
          provide: REPOSITORIO_AUTENTICACION,
          useValue: crearRepositorioAutenticacionFalso(),
        },
      ],
    }).compileComponents();
  });

  it('crea el componente raíz correctamente', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
