import { TestBed } from '@angular/core/testing';
import { ServicioTema } from '../../temas/servicio-tema';
import { LienzoEscenario } from './lienzo-escenario';
import { ServicioEscenario } from './servicio-escenario';

describe('LienzoEscenario y ServicioEscenario', () => {
  it('usa respaldo CSS sin montar canvas WebGL cuando la calidad gráfica es baja', () => {
    TestBed.configureTestingModule({
      imports: [LienzoEscenario],
    });

    const tema = TestBed.inject(ServicioTema);
    tema.establecerCalidadGrafica('baja');

    const fixture = TestBed.createComponent(LienzoEscenario);
    fixture.detectChanges();

    const elemento = fixture.nativeElement as HTMLElement;
    expect(elemento.querySelector('canvas')).toBeNull();
    expect(elemento.querySelector('.cielo-css')).not.toBeNull();
  });

  it('normaliza coordenadas de toque y cambia de escena desde ServicioEscenario', () => {
    const escenario = TestBed.inject(ServicioEscenario);
    escenario.activarEscena('bienvenida-ayde');
    expect(escenario.escenaActiva()).toBe('bienvenida-ayde');

    escenario.emitirToque(1.4, -0.3);
    expect(escenario.ultimoToque()?.xNormalizado).toBe(1);
    expect(escenario.ultimoToque()?.yNormalizado).toBe(0);
  });
});
