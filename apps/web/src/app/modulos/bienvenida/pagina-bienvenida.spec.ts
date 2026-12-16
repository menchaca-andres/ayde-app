import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { PaginaBienvenida } from './pagina-bienvenida';

describe('PaginaBienvenida', () => {
  it('revela el significado de cada letra de AYDE y emite destello al tocarla', () => {
    TestBed.configureTestingModule({
      imports: [PaginaBienvenida],
      providers: [provideRouter([])],
    });

    const fixture = TestBed.createComponent(PaginaBienvenida);
    const escenario = TestBed.inject(ServicioEscenario);
    fixture.detectChanges();

    expect(escenario.escenaActiva()).toBe('bienvenida-ayde');

    const botones = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.boton-letra'),
    );
    expect(botones.length).toBe(4);

    botones[0]?.click();
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Alma');
    expect(escenario.ultimoToque()).not.toBeNull();
  });
});
