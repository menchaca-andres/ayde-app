import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ServicioTema } from '../../temas/servicio-tema';
import type { MotorWebgl } from './motor-webgl';
import { ServicioEscenario } from './servicio-escenario';

@Component({
  selector: 'ayde-lienzo-escenario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lienzo-escenario.html',
  styleUrl: './lienzo-escenario.scss',
})
export class LienzoEscenario {
  private readonly servicioTema = inject(ServicioTema);
  private readonly servicioEscenario = inject(ServicioEscenario);
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly referenciaLienzo = viewChild<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly webglFallido = signal(false);

  private motor: MotorWebgl | null = null;
  private cargandoMotor = false;

  protected readonly debeUsarWebgl = computed(
    () =>
      !this.webglFallido() &&
      this.servicioTema.calidadGrafica() !== 'baja' &&
      this.servicioEscenario.escenaActiva() !== null,
  );

  constructor() {
    effect(() => {
      const calidad = this.servicioTema.calidadGrafica();
      const escenaId = this.servicioEscenario.escenaActiva();
      const elementoLienzo = this.referenciaLienzo()?.nativeElement;

      if (calidad === 'baja' || !escenaId || this.webglFallido()) {
        this.liberarMotor();
        return;
      }

      if (!elementoLienzo) {
        return;
      }

      void this.sincronizarMotor(elementoLienzo, calidad, escenaId);
    });

    effect(() => {
      const toque = this.servicioEscenario.ultimoToque();
      if (toque && this.motor) {
        this.motor.emitirToque(toque.xNormalizado, toque.yNormalizado);
      }
    });

    this.referenciaDestruccion.onDestroy(() => this.liberarMotor());
  }

  private async sincronizarMotor(
    lienzo: HTMLCanvasElement,
    calidad: 'alta' | 'media',
    escenaId: 'bienvenida-ayde' | 'cielo-nocturno',
  ): Promise<void> {
    if (typeof WebGL2RenderingContext === 'undefined') {
      this.webglFallido.set(true);
      return;
    }

    if (!this.motor && !this.cargandoMotor) {
      this.cargandoMotor = true;
      try {
        const { MotorWebgl } = await import('./motor-webgl');
        this.motor = new MotorWebgl(lienzo, calidad);
      } catch {
        this.webglFallido.set(true);
        return;
      } finally {
        this.cargandoMotor = false;
      }
    }

    if (!this.motor) {
      return;
    }

    await this.motor.cambiarCalidad(calidad);
    await this.motor.activarEscena(escenaId);
  }

  private liberarMotor(): void {
    this.motor?.liberar();
    this.motor = null;
  }
}
