import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LienzoEscenario } from './graficos/motor/lienzo-escenario';
import { ServicioActualizacionPwa } from './nucleo/servicio-actualizacion-pwa';
import { ServicioTema } from './temas/servicio-tema';

@Component({
  selector: 'ayde-root',
  imports: [RouterOutlet, LienzoEscenario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly actualizacionPwa = inject(ServicioActualizacionPwa);
  protected readonly servicioTema = inject(ServicioTema);
}
