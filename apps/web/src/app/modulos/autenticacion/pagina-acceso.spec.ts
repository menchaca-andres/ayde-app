import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { RepositorioAutenticacion } from '../../dominio/puertos/repositorio-autenticacion';
import { REPOSITORIO_AUTENTICACION } from '../../dominio/tokens-inyeccion';
import { PaginaAcceso } from './pagina-acceso';

describe('PaginaAcceso', () => {
  it('alterna la visibilidad de la contraseña al pulsar el botón del ojo', () => {
    const repositorioFalso: RepositorioAutenticacion = {
      async iniciarSesion() {
        return { usuario: null, error: null };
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
      imports: [PaginaAcceso],
      providers: [
        provideRouter([]),
        { provide: REPOSITORIO_AUTENTICACION, useValue: repositorioFalso },
      ],
    });

    const fixture = TestBed.createComponent(PaginaAcceso);
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    const campo = raiz.querySelector<HTMLInputElement>('#contrasena');
    const botonOjo = raiz.querySelector<HTMLButtonElement>('.boton-ojo');

    expect(campo?.type).toBe('password');
    expect(botonOjo?.getAttribute('aria-label')).toBe('Mostrar contraseña');

    botonOjo?.click();
    fixture.detectChanges();

    expect(campo?.type).toBe('text');
    expect(botonOjo?.getAttribute('aria-label')).toBe('Ocultar contraseña');
  });
});
