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
  template: `
    <div class="escenario-fondo" aria-hidden="true">
      @if (debeUsarWebgl()) {
        <canvas #lienzo class="lienzo-webgl"></canvas>
      } @else {
        <div class="cielo-css"></div>
      }
    </div>
  `,
  styles: `
    .escenario-fondo {
      position: fixed;
      inset: 0;
      z-index: 0;
      pointer-events: none;
      overflow: hidden;
    }

    .lienzo-webgl {
      display: block;
      width: 100%;
      height: 100%;
    }

    /* Respaldo romántico puro en CSS para calidad baja o prefers-reduced-motion */
    .cielo-css {
      width: 100%;
      height: 100%;
      background:
        radial-gradient(2px 2px at 18% 22%, rgba(255, 246, 232, 0.7), transparent),
        radial-gradient(2px 2px at 74% 16%, rgba(185, 162, 255, 0.75), transparent),
        radial-gradient(3px 3px at 84% 48%, rgba(255, 143, 184, 0.55), transparent),
        radial-gradient(2px 2px at 32% 68%, rgba(110, 168, 255, 0.65), transparent),
        radial-gradient(2px 2px at 62% 78%, rgba(255, 246, 232, 0.6), transparent),
        radial-gradient(circle at 25% 15%, rgba(110, 168, 255, 0.16), transparent 55%),
        radial-gradient(circle at 80% 85%, rgba(255, 143, 184, 0.12), transparent 50%);
    }
  `,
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
