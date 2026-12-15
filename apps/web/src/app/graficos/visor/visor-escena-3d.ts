import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ServicioTema } from '../../temas/servicio-tema';
import type { MotorWebgl } from '../motor/motor-webgl';
import { esIdentificadorEscenaValido, type IdentificadorEscena } from '../registro';

const NOMBRES_ESCENA: Record<IdentificadorEscena, string> = {
  'cielo-nocturno': 'Cielo nocturno y luciérnagas',
  'bienvenida-ayde': 'Bienvenida AYDE',
  faroles: 'Faroles flotantes',
  tulipanes: 'Campo de tulipanes',
};

@Component({
  selector: 'ayde-visor-escena-3d',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './visor-escena-3d.html',
  styleUrl: './visor-escena-3d.scss',
})
export class VisorEscena3d {
  readonly escenaId = input.required<string>();

  private readonly servicioTema = inject(ServicioTema);
  private readonly referenciaDestruccion = inject(DestroyRef);
  private readonly lienzoRef = viewChild<ElementRef<HTMLCanvasElement>>('lienzo');

  private readonly webglFallido = signal(false);
  private motor: MotorWebgl | null = null;
  private promesaMotor: Promise<MotorWebgl | null> | null = null;

  protected readonly idValido = computed<IdentificadorEscena>(() => {
    const crudo = this.escenaId();
    return esIdentificadorEscenaValido(crudo) ? crudo : 'cielo-nocturno';
  });

  protected readonly etiquetaEscena = computed(() => NOMBRES_ESCENA[this.idValido()]);

  protected readonly usarWebgl = computed(
    () => !this.webglFallido() && this.servicioTema.calidadGrafica() !== 'baja',
  );

  constructor() {
    effect(() => {
      const calidad = this.servicioTema.calidadGrafica();
      const id = this.idValido();
      const lienzo = this.lienzoRef()?.nativeElement;

      if (calidad === 'baja' || this.webglFallido()) {
        this.liberarMotor();
        return;
      }

      if (!lienzo) {
        return;
      }

      void this.sincronizar(lienzo, calidad, id);
    });

    this.referenciaDestruccion.onDestroy(() => this.liberarMotor());
  }

  protected alTocar(evento: PointerEvent): void {
    const objetivo = evento.currentTarget as HTMLElement | null;
    if (!objetivo || !this.motor) {
      return;
    }
    const rect = objetivo.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const x = (evento.clientX - rect.left) / rect.width;
    const y = (evento.clientY - rect.top) / rect.height;
    this.motor.emitirToque(x, y);
  }

  private async sincronizar(
    lienzo: HTMLCanvasElement,
    calidad: 'alta' | 'media',
    id: IdentificadorEscena,
  ): Promise<void> {
    if (typeof WebGL2RenderingContext === 'undefined') {
      this.webglFallido.set(true);
      return;
    }

    const motor = await this.obtenerMotor(lienzo, calidad);
    if (!motor) {
      return;
    }
    const calidadVigente = this.servicioTema.calidadGrafica();
    if (calidadVigente === 'baja') {
      this.liberarMotor();
      return;
    }

    await motor.cambiarCalidad(calidadVigente);
    await motor.activarEscena(this.idValido() ?? id);
  }

  private obtenerMotor(
    lienzo: HTMLCanvasElement,
    calidad: 'alta' | 'media',
  ): Promise<MotorWebgl | null> {
    if (this.motor) {
      return Promise.resolve(this.motor);
    }
    if (!this.promesaMotor) {
      this.promesaMotor = import('../motor/motor-webgl')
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
