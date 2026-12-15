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
import type { IdentificadorEscena } from '../registro';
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
  private promesaMotor: Promise<MotorWebgl | null> | null = null;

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
    escenaId: IdentificadorEscena,
  ): Promise<void> {
    if (typeof WebGL2RenderingContext === 'undefined') {
      this.webglFallido.set(true);
      return;
    }

    const motor = await this.obtenerOCrearMotor(lienzo, calidad);
    if (!motor) {
      return;
    }

    const calidadActual = this.servicioTema.calidadGrafica();
    const escenaActual = this.servicioEscenario.escenaActiva();
    if (calidadActual === 'baja' || !escenaActual) {
      this.liberarMotor();
      return;
    }

    await motor.cambiarCalidad(calidadActual);
    await motor.activarEscena(escenaActual ?? escenaId);
  }

  private obtenerOCrearMotor(
    lienzo: HTMLCanvasElement,
    calidad: 'alta' | 'media',
  ): Promise<MotorWebgl | null> {
    if (this.motor) {
      return Promise.resolve(this.motor);
    }
    if (!this.promesaMotor) {
      this.promesaMotor = import('./motor-webgl')
        .then(({ MotorWebgl }) => {
          this.motor = new MotorWebgl(lienzo, calidad);
          return this.motor;
        })
        .catch(() => {
          this.webglFallido.set(true);
          return null;
        })
        .finally(() => {
          this.promesaMotor = null;
        });
    }
    return this.promesaMotor;
  }

  private liberarMotor(): void {
    this.motor?.liberar();
    this.motor = null;
    this.promesaMotor = null;
  }
}
