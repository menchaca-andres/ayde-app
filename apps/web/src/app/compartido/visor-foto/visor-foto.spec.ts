import { TestBed } from '@angular/core/testing';
import { ServicioVisorFoto } from '../../nucleo/servicio-visor-foto';
import { VisorFoto } from './visor-foto';

describe('VisorFoto', () => {
  it('muestra la fotografía a pantalla completa con botón de cierre y closedby="any"', () => {
    TestBed.configureTestingModule({
      imports: [VisorFoto],
    });

    const servicio = TestBed.inject(ServicioVisorFoto);
    const fixture = TestBed.createComponent(VisorFoto);
    fixture.detectChanges();

    servicio.abrir({
      url: 'https://ejemplo.test/foto.webp',
      titulo: 'Atardecer juntos',
      subtitulo: '14 de febrero de 2025',
    });
    fixture.detectChanges();

    const dialogo = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialogo).toBeTruthy();
    expect(dialogo.getAttribute('closedby')).toBe('any');

    const img = fixture.nativeElement.querySelector('.visor-foto-imagen') as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.src).toContain('foto.webp');
    expect(fixture.nativeElement.textContent).toContain('Atardecer juntos');

    const botonCerrar = fixture.nativeElement.querySelector('.visor-foto-cerrar') as HTMLButtonElement;
    botonCerrar.click();
    fixture.detectChanges();
    expect(servicio.fotoActiva()).toBeNull();
  });
});
