import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconoSf, type NombreIconoSf } from '../icono-sf/icono-sf';

@Component({
  selector: 'ayde-boton-dudu',
  imports: [IconoSf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './boton-dudu.html',
  styleUrl: './boton-dudu.scss',
})
export class BotonDudu {
  readonly etiqueta = input.required<string>();
  readonly icono = input<NombreIconoSf>('corazon');
  readonly tipo = input<'button' | 'submit'>('button');
  readonly deshabilitado = input<boolean>(false);
  readonly pulsado = output<void>();
}
