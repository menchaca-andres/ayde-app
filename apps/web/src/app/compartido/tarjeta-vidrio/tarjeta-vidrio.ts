import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ServicioTema } from '../../temas/servicio-tema';

@Component({
  selector: 'ayde-tarjeta-vidrio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tarjeta-vidrio.html',
  styleUrl: './tarjeta-vidrio.scss',
})
export class TarjetaVidrio {
  private readonly servicioTema = inject(ServicioTema);
  protected readonly usarDesenfoque = computed(
    () => this.servicioTema.calidadGrafica() === 'alta',
  );
}
