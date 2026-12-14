import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ServicioTema } from '../../temas/servicio-tema';

@Component({
  selector: 'ayde-tarjeta-vidrio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="tarjeta" [class.tarjeta--con-blur]="usarDesenfoque()">
      <ng-content />
    </section>
  `,
  styles: `
    .tarjeta {
      background: var(--superficie-vidrio-ligera);
      border: 1px solid var(--borde-vidrio);
      border-radius: var(--radio-lg);
      padding: 1.5rem;
      box-shadow: 0 18px 40px rgba(6, 10, 32, 0.32);
    }

    .tarjeta--con-blur {
      background: var(--superficie-vidrio);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }
  `,
})
export class TarjetaVidrio {
  private readonly servicioTema = inject(ServicioTema);
  protected readonly usarDesenfoque = computed(
    () => this.servicioTema.calidadGrafica() === 'alta',
  );
}
